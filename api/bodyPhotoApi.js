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

export async function generateTryOn(file, clothesIds, signal, onPartial) {
  const image = await encodePhoto(file);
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
        if (event.type === "error") throw new Error("착용 이미지를 만들지 못했어요. 다시 시도해 주세요.");
      }
    }
  // 성공하거나 중단되면 스트림 리더를 정리합니다.
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
