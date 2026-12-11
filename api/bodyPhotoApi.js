// 2026-12-05 추가 - 전신 사진과 옷 ID를 전송하고 AI 착용 이미지 응답을 읽습니다.
import api from "./client";

const path = "/closet/body-photo";

// JSON으로 보낼 수 있도록 Data URL에서 Base64 데이터만 꺼냅니다.
function encodePhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(",") + 1));
    reader.onerror = () => reject(new Error("전신 사진을 읽지 못했어요."));
    reader.readAsDataURL(file);
  });
}

// [2026-12-10] 보내기 전에 전신 사진을 줄인다. 저장하지 않는 사진이라 서버에서 다시 줄이지 않는다.
// 긴 변이 MAX_PHOTO_SIDE보다 크면 그 길이로 맞춰 JPEG(품질 0.9)로 다시 만든다. 작으면 원본 그대로 보낸다.
// 휴대폰 사진(4000px급, 수 MB)이 브라우저 → 백엔드 → 이미지 생성 API로 그대로 옮겨지던 시간을 줄인다.
const MAX_PHOTO_SIDE = 1536;
const RESIZED_QUALITY = 0.9;

async function shrinkPhoto(file) {
  let bitmap;
  try {
    // 휴대폰 사진의 회전 정보(EXIF)를 반영해 읽는다.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const longSide = Math.max(bitmap.width, bitmap.height);
    if (longSide <= MAX_PHOTO_SIDE) return file;
    const scale = MAX_PHOTO_SIDE / longSide;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", RESIZED_QUALITY));
    return blob ?? file;
  } finally {
    bitmap.close();
  }
}

export async function generateTryOn(file, clothesIds, signal, onPartial) {
  const image = await encodePhoto(await shrinkPhoto(file));
  signal.throwIfAborted();
  // Next.js API 경로로 요청해 응답을 줄 단위로 받습니다.
  const stream = await api.post(path, { image, clothesIds }, {
    baseURL: "",
    adapter: "fetch",
    responseType: "stream",
    signal,
  });
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw new Error("착용 이미지 생성을 완료하지 못했어요.");
      // 한 줄이 여러 청크로 나뉠 수 있어 마지막 조각은 다음 읽기까지 보관합니다.
      const lines = (pending + value).split("\n");
      pending = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === "partial") onPartial?.(event.index);
        if (event.type === "completed" && event.image) {
          const bytes = Uint8Array.from(atob(event.image), (character) => character.charCodeAt(0));
          return new Blob([bytes], { type: "image/png" });
        }
        // [2026-12-11] 사람이 아닌 전신 사진, 옷이 아닌 옷 사진처럼 이유가 있으면 서버 문장을 그대로 보여 준다.
        if (event.type === "error") throw new Error(event.message || "착용 이미지를 만들지 못했어요. 다시 시도해 주세요.");
      }
    }
  // 성공하거나 중단되면 스트림 리더를 정리합니다.
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
