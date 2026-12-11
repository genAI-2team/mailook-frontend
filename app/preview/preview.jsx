// 2026-12-05 추가 - 옷 조합 미리보기와 내 모습으로 입어보기 화면을 제공합니다.
// 2026-12-07 프로토타입(Preview, PreviewMe) 기준으로 배치를 맞춤.
"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { generateTryOn } from "@/api/bodyPhotoApi";
import api from "@/api/client";
import { getClothes, getClothesDetail } from "@/api/clothesApi";
import { AlertBox, BackLink, Button, CheckItem, ConfirmModal, EmptyState, Loading, PhotoUpload, StepTitle } from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY, STORAGE_STATUS } from "@/constants";

const PREVIEW_CATEGORIES = [
  CLOTHES_CATEGORY.OUTER,
  CLOTHES_CATEGORY.TOP,
  CLOTHES_CATEGORY.ACCESSORY,
  CLOTHES_CATEGORY.BOTTOM,
  CLOTHES_CATEGORY.SHOES,
];
// [2026-12-10] 추천 조합으로 들어올 때 보여 주는 순서. 위에서 아래로(아우터 → 신발), 액세서리는 끝.
// 맨 앞 옷이 큰 칸을 차지하므로 아우터가 먼저 오게 한다. 같은 분류끼리는 받은 순서를 지킨다.
const OUTFIT_ORDER = [
  CLOTHES_CATEGORY.OUTER,
  CLOTHES_CATEGORY.TOP,
  CLOTHES_CATEGORY.ONE_PIECE,
  CLOTHES_CATEGORY.BOTTOM,
  CLOTHES_CATEGORY.SOCKS,
  CLOTHES_CATEGORY.SHOES,
  CLOTHES_CATEGORY.ACCESSORY,
];
const DEFAULT_PHOTO = "/images/login-outfit.png";

function outfitRank(item) {
  const index = OUTFIT_ORDER.indexOf(item.category);
  return index < 0 ? OUTFIT_ORDER.length : index;
}
// 착용 이미지 API가 받는 옷 수 상한(BodyPhotoService). 백엔드 상한을 바꾸면 같이 바꾼다.
const MAX_TRY_ON_ITEMS = 10;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

// 예시 사진은 Unsplash 라이선스 사진이다.
const PHOTO_TIPS = [
  { title: "머리부터 발끝까지", detail: "정면, 서 있는 자세", image: "/images/photo-tip-fullbody.jpg" },
  { title: "몸에 붙는 옷", detail: "두꺼운 외투는 벗고", image: "/images/photo-tip-fitted.jpg" },
  { title: "밝고 단순한 배경", detail: "혼자 나온 사진", image: "/images/photo-tip-background.jpg" },
];

const PERSON_ICON = (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-10">
    <circle cx="12" cy="5" r="2.5" />
    <path d="M8 22v-7l-2-1 2-6h8l2 6-2 1v7" />
  </svg>
);

function categoryLabel(category) {
  const { label, listLabel } = CLOTHES_CATEGORIES[category];
  return listLabel ?? label;
}

function hasRealPhoto(item) {
  return Boolean(item.imageUrl) && item.imageUrl !== DEFAULT_PHOTO;
}

// 칸 높이를 채우도록 사진을 깐다. 기본 이미지이거나 로딩에 실패하면 회색 칸만 남는다.
function PreviewPhoto({ imageUrl }) {
  const photoUrl = imageUrl === DEFAULT_PHOTO ? null : imageUrl;
  const [failed, setFailed] = useState(false);

  if (!photoUrl || failed) return null;

  return (
    <Image
      src={photoUrl}
      alt=""
      fill
      sizes="(min-width: 1024px) 240px, (min-width: 640px) 33vw, 50vw"
      onError={() => setFailed(true)}
      className="object-cover"
    />
  );
}

// 격자 칸을 꽉 채우는 카드. 사진 비율과 상관없이 칸 높이가 같다.
function PreviewItem({ category, name, imageUrl, className = "", style }) {
  return (
    <li style={style} className={`flex h-full min-w-0 flex-col overflow-hidden rounded-xl bg-photo text-center ${className}`}>
      <div className="relative min-h-0 flex-1">
        <PreviewPhoto imageUrl={imageUrl} />
      </div>
      {/* 분류와 이름을 늘 한 줄로 둔다. 이름이 길면 말줄임으로 자른다. */}
      <div className="flex shrink-0 items-baseline justify-center gap-x-2 bg-bg-2 px-2.5 py-2">
        <span className="shrink-0 text-xs text-sub">{categoryLabel(category)}</span>
        <span title={name} className="min-w-0 truncate text-sm font-medium text-ink">{name}</span>
      </div>
    </li>
  );
}

// 오른쪽 위 회색 안내 상자
function InfoBox({ title, children }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-[14px] bg-bg-2 p-4">
      {title ? <span className="text-sm font-bold text-ink">{title}</span> : null}
      <p className="text-[13px] leading-[1.6] text-ink-2">{children}</p>
    </div>
  );
}

// [2026-12-10] 착장 보드. 분류마다 자리를 정해 옷 수와 상관없이 칸이 흐트러지지 않게 한다.
// 왼쪽 열 아우터(세로 전체), 가운데 열 상의(위)·하의 또는 원피스(아래), 오른쪽 좁은 열 액세서리·양말·신발.
// 세로는 12칸으로 나눠 1·2·3·4·6벌 모두 고르게 나뉜다. 상의가 두 벌(레이어링)이면 상의 자리를 받은 순서대로 위아래로 나눈다.
// 없는 분류의 열·자리는 지우고 남은 칸이 늘어난다.
const BOARD_ROWS = 12;
const SIDE_CATEGORIES = [CLOTHES_CATEGORY.ACCESSORY, CLOTHES_CATEGORY.SOCKS, CLOTHES_CATEGORY.SHOES];

// 칸 [start, end) 를 count개로 고르게 나눈다. 12의 약수가 아니면 마지막 칸이 남는 줄을 가져간다.
function splitRows(start, end, count) {
  const size = Math.floor((end - start) / count);
  return Array.from({ length: count }, (_, index) => [start + index * size, index === count - 1 ? end : start + (index + 1) * size]);
}

function boardLayout(items) {
  const outers = items.filter((item) => item.category === CLOTHES_CATEGORY.OUTER);
  const tops = items.filter((item) => item.category === CLOTHES_CATEGORY.TOP);
  const lowers = items.filter((item) => item.category === CLOTHES_CATEGORY.ONE_PIECE || item.category === CLOTHES_CATEGORY.BOTTOM);
  const sides = items.filter((item) => !outers.includes(item) && !tops.includes(item) && !lowers.includes(item))
    .sort((a, b) => {
      const rank = (item) => (SIDE_CATEGORIES.indexOf(item.category) + SIDE_CATEGORIES.length + 1) % (SIDE_CATEGORIES.length + 1);
      return rank(a) - rank(b);
    });

  const columns = [];
  const placed = [];
  const addColumn = (width, group) => {
    if (!group.length) return;
    columns.push(width);
    return columns.length;
  };
  const outerColumn = addColumn("1.3fr", outers);
  const middleColumn = addColumn("1fr", [...tops, ...lowers]);
  const sideColumn = addColumn("0.75fr", sides);

  const place = (group, column, start, end) => splitRows(start, end, group.length).forEach(([from, to], index) => {
    placed.push({ item: group[index], style: { gridColumn: column, gridRow: `${from + 1} / ${to + 1}` } });
  });
  if (outerColumn) place(outers, outerColumn, 0, BOARD_ROWS);
  if (middleColumn) {
    if (tops.length && lowers.length) {
      place(tops, middleColumn, 0, BOARD_ROWS / 2);
      place(lowers, middleColumn, BOARD_ROWS / 2, BOARD_ROWS);
    } else {
      place(tops.length ? tops : lowers, middleColumn, 0, BOARD_ROWS);
    }
  }
  if (sideColumn) place(sides, sideColumn, 0, BOARD_ROWS);
  return { columns: columns.join(" "), placed };
}

// 조합 미리보기. 왼쪽은 착장 보드, 오른쪽은 추천 이유(있을 때)와 행동 버튼이다.
function FlatPreview({ items, actions, reason }) {
  const { columns, placed } = boardLayout(items);
  return (
    <>
      <div className="min-w-0 flex-[2_1_520px]">
        <ul aria-label="옷 조합"
          className="grid h-90 gap-2 rounded-2xl border border-line p-3 sm:h-115 sm:gap-3"
          style={{ gridTemplateColumns: columns, gridTemplateRows: `repeat(${BOARD_ROWS}, minmax(0, 1fr))` }}>
          {placed.map(({ item, style }) => (
            <PreviewItem key={item.clothesId} {...item} style={style} />
          ))}
        </ul>
      </div>
      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
        {reason ? (
          <InfoBox title="추천 이유">{reason}</InfoBox>
        ) : (
          <InfoBox>
            옷장에 등록한 사진으로 조합을 한 화면에 모아 보여줘요.
            <br />
            색이나 분위기가 어울리는지 빠르게 확인할 수 있어요.
          </InfoBox>
        )}
        {actions}
      </aside>
    </>
  );
}

// [2026-12-10] 지금 화면에 떠 있는 착용 이미지와 같은 사진·같은 조합이면 다시 만들지 않는다(생성 비용·시간 절약).
// 결과는 화면을 떠나거나 사진을 바꾸면 비워지므로, 막는 기준도 화면에 떠 있는 결과 하나뿐이다(따로 저장하지 않는다).
// [2026-12-11] 착용 이미지 만드는 동안 제목을 단계별로 바꾼다. 실제 진행 신호가 아니라 실측 평균(약 12.3초, 12/10)에 맞춘 시간이다.
// 순서는 실제 처리 순서(사진·옷 확인 → 생성 → 결과)와 같고, 마지막 문구는 결과가 올 때까지 유지한다.
const TRY_ON_STEPS = [
  { at: 0, title: "사진과 고른 옷을 확인하고 있어요" },
  { at: 2000, title: "내 사진에 옷을 입혀 보고 있어요" },
  { at: 10000, title: "이미지를 다듬고 있어요" },
];
function tryOnKey(file, clothesIds) {
  return `${file.name}:${file.size}:${file.lastModified}|${[...clothesIds].sort((a, b) => a - b).join(",")}`;
}

// 내 모습으로(베타). 사진 올리기 → 만드는 중 → 결과 세 단계다.
function PersonalPreview({ items, actions }) {
  // 조합에서 사진이 있는 옷을 입힌다. 착용 이미지 API 상한(MAX_TRY_ON_ITEMS)까지만 보낸다.
  const selectedItems = items.filter(hasRealPhoto).slice(0, MAX_TRY_ON_ITEMS);

  const [photo, setPhoto] = useState(null);
  const photoUrl = photo?.url;
  const [renderUrl, setRenderUrl] = useState(null);
  const [consent, setConsent] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const generationRequest = useRef(null);
  const changePhotoInput = useRef(null);
  // 화면에 떠 있는 결과(renderUrl)를 만든 사진·조합의 키
  const [renderedKey, setRenderedKey] = useState(null);

  // [2026-12-10] '다른 조합 보기'로 조합이 바뀌어도 올린 사진과 이전 결과는 그대로 둔다.
  // 결과 위에 '이전 조합' 표시를 붙이고, '다시 만들기'로 같은 사진에 새 조합을 바로 입힌다(사진을 다시 올리지 않음).
  const currentKey = photo ? tryOnKey(photo.file, selectedItems.map(({ clothesId }) => clothesId)) : null;
  const staleResult = Boolean(renderUrl) && renderedKey !== currentKey;
  const itemsKey = selectedItems.map(({ clothesId }) => clothesId).join(",");
  const [shownItemsKey, setShownItemsKey] = useState(itemsKey);
  if (shownItemsKey !== itemsKey) {
    // 이전 조합에서 띄운 안내(이미 만들었어요 등)는 새 조합에 맞지 않아 지운다.
    setShownItemsKey(itemsKey);
    setPhotoError("");
  }

  // 화면을 떠나면 진행 중인 요청과 전신 사진·결과 상태를 정리합니다.
  useLayoutEffect(() => {
    function clearPersonalPreview() {
      generationRequest.current?.abort();
      generationRequest.current = null;
      setPhoto(null);
      setRenderUrl(null);
      setPhotoError("");
      setDeleteOpen(false);
      setGenerating(false);
    }

    window.addEventListener("pagehide", clearPersonalPreview);
    return () => {
      window.removeEventListener("pagehide", clearPersonalPreview);
      clearPersonalPreview();
    };
  }, []);

  // 사진이나 결과가 교체되거나 화면이 닫힐 때 브라우저의 임시 URL을 해제합니다.
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  useEffect(() => () => {
    if (renderUrl) URL.revokeObjectURL(renderUrl);
  }, [renderUrl]);

  // 진행 중인 요청이 있으면 중복 생성을 막고, 취소할 수 있도록 요청을 보관합니다.
  async function startGeneration() {
    if (generationRequest.current || !photo || !consent || selectedItems.length === 0) return;
    const doneKey = tryOnKey(photo.file, selectedItems.map(({ clothesId }) => clothesId));
    if (renderUrl && renderedKey === doneKey) {
      setPhotoError("이 사진과 조합으로는 이미 만들었어요. 다른 조합이나 사진으로 시도해 주세요.");
      return;
    }
    const controller = new AbortController();
    generationRequest.current = controller;
    const { signal } = controller;
    let nextUrl;
    setPhotoError("");
    setGenerating(true);
    try {
      const image = await generateTryOn(photo.file, selectedItems.map(({ clothesId }) => clothesId), signal);
      if (signal.aborted) return;
      if (!image) throw new Error("완성된 착용 이미지를 불러오지 못했어요.");

      // 이미지가 화면에서 열리는지 확인한 뒤 결과를 교체합니다.
      nextUrl = URL.createObjectURL(image);
      const decoded = new window.Image();
      decoded.src = nextUrl;
      await decoded.decode();
      if (signal.aborted) return;
      setRenderUrl(nextUrl);
      nextUrl = undefined;
      setRenderedKey(doneKey);
    } catch (error) {
      if (!signal.aborted) setPhotoError(error.message || "착용 이미지를 만들지 못했어요.");
    } finally {
      if (nextUrl) URL.revokeObjectURL(nextUrl);
      // 이전 요청의 정리 과정에서 새 요청의 진행 상태를 지우지 않도록 확인합니다.
      if (generationRequest.current === controller) {
        generationRequest.current = null;
        if (!signal.aborted) setGenerating(false);
      }
    }
  }

  function cancelGeneration() {
    generationRequest.current?.abort();
    generationRequest.current = null;
    setGenerating(false);
  }

  // 새 사진의 형식과 크기를 확인하고 이전 결과를 비웁니다.
  function selectPhoto(file) {
    if (!file || deleteOpen) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoError("지원하지 않는 사진 형식이에요. JPG, PNG, GIF, WEBP 파일만 올릴 수 있어요.");
      return;
    }
    if (file.size === 0) {
      setPhotoError("빈 파일이에요. 다른 사진을 골라 주세요.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("사진이 너무 커요. 10MB 이하의 사진을 올려 주세요.");
      return;
    }
    setPhotoError("");
    setPhoto({ file, url: URL.createObjectURL(file) });
    setRenderUrl(null);
  }

  function confirmDelete() {
    setPhoto(null);
    setRenderUrl(null);
    setPhotoError("");
    setDeleteOpen(false);
  }

  const done = Boolean(renderUrl) && !generating;
  const canGenerate = Boolean(photo) && consent && selectedItems.length > 0;

  let content;
  if (generating) {
    content = (
      <section aria-label="착용 이미지 만드는 중" aria-live="polite"
        className="flex min-h-119 flex-col items-center justify-center gap-3.5 rounded-2xl bg-bg-2 px-5 text-center">
        {/* 생성 API는 진행률을 주지 않아서, 사진 분석 중 화면과 같은 스피너를 쓴다. */}
        <span aria-hidden="true" className="size-7 rounded-full border-[3px] border-line border-t-brand motion-safe:animate-spin" />
        <div className="flex flex-col gap-1">
          <StepTitle steps={TRY_ON_STEPS} className="text-base font-bold text-ink" />
          <p className="text-[13px] leading-relaxed text-sub">
            10~20초 정도 걸려요. 잠시만 기다려 주세요.
          </p>
        </div>
        <Button variant="secondary" onClick={cancelGeneration}>취소</Button>
      </section>
    );
  } else if (done) {
    content = (
      <section aria-label="내 모습으로 본 조합" className="flex flex-col gap-5 border-t border-line pt-6 sm:flex-row">
        {/* 오른쪽 목록 높이만큼 늘어나도 사진이 칸을 꽉 채우게 절대 위치로 깐다. */}
        <div className="relative min-h-110 shrink-0 overflow-hidden rounded-xl bg-photo sm:w-80">
          <span className="absolute top-3.5 left-3.5 z-10 rounded-md bg-white px-2 py-0.5 text-xs font-bold text-ink-2">{staleResult ? "이전 조합 · AI 생성 이미지" : "AI 생성 이미지"}</span>
          {/* 생성 결과는 blob 주소라 next/image로 그리지 않는다. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={renderUrl} alt="AI로 만든 착용 이미지" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <p className="text-base font-bold">오늘 조합</p>
          <ul className="grid grid-cols-2 auto-rows-35 gap-2">
            {selectedItems.map((item) => <PreviewItem key={item.clothesId} {...item} />)}
          </ul>
          <p className="mt-1 text-xs leading-relaxed text-sub">
            신발은 사진에 따라 안 보일 수 있어요.
            <br />
            실제 핏·색과 다를 수 있어요.
          </p>
          {photoError && <AlertBox message={photoError} />}
          <div className="mt-auto flex flex-wrap gap-2">
            {/* 같은 사진·조합은 다시 만들지 않으므로, 조합이 바뀌었을 때만 버튼을 둔다. */}
            {staleResult && <Button onClick={startGeneration}>새 조합으로 만들기</Button>}
            <Button variant="secondary" onClick={() => changePhotoInput.current?.click()}>사진 바꾸기</Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>사진 지우기</Button>
          </div>
          <input ref={changePhotoInput} type="file" accept={PHOTO_TYPES.join(",")} className="hidden"
            onChange={(event) => {
              selectPhoto(event.target.files?.[0]);
              event.target.value = "";
            }} />
        </div>
      </section>
    );
  } else {
    content = (
      <section aria-label="전신 사진 등록" className="flex flex-col gap-5 border-t border-line pt-6">
        {/* 전신 사진은 세로라 업로드 칸도 3:4 세로로 두고, 예시는 옆에 세로 목록으로 둔다. */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="w-full sm:w-96 sm:shrink-0">
            <PhotoUpload
              title="전신 사진 올리기"
              portrait
              previewUrl={photoUrl}
              onSelect={selectPhoto}
              changeLabel="사진 바꾸기"
              icon={PERSON_ICON}
            />
          </div>
          {/* 사진을 올린 뒤에도 예시는 계속 보여 준다. */}
          <div className="flex min-w-0 flex-col gap-2.5 sm:w-60 sm:shrink-0">
            <p className="text-[13px] font-bold">이런 사진이 잘 나와요</p>
            <ul className="flex flex-col gap-2">
              {PHOTO_TIPS.map((tip) => (
                <li key={tip.title} className="flex items-center gap-3 overflow-hidden rounded-[10px] bg-bg-1 p-2">
                  <div className="relative aspect-3/4 w-24 shrink-0 overflow-hidden rounded-md bg-bg-2">
                    {/* 사진의 가운데 80%만 보이게 1.25배로 키운다. */}
                    <Image src={tip.image} alt="" fill sizes="192px" className="scale-125 object-cover" />
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[13px] font-bold text-ink">{tip.title}</span>
                    <span className="text-xs text-sub">{tip.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {photoError && <AlertBox message={photoError} />}
        <p className="text-xs leading-relaxed text-sub">
          오늘 조합의 옷을 입혀요. 신발은 사진에 따라 안 보일 수 있어요.
        </p>
      </section>
    );
  }

  return (
    <>
      <div className="min-w-0 flex-[2_1_520px]">{content}</div>
      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
        <InfoBox title="베타 기능">
          등록한 전신 사진에 오늘 조합을 입힌 이미지를 만들어요.
          <br />
          실제 핏·색과 다를 수 있어요.
        </InfoBox>
        {done ? actions : !generating ? (
          <>
            {/* 가입 화면의 위치 정보 동의와 같은 CheckItem을 쓴다. */}
            <CheckItem checked={consent} onChange={setConsent}
              required title="전신 사진 이용에 동의합니다."
              description="착용 이미지를 만들 때만 OpenAI에 보내고, 결과는 이 화면에서만 보여요." />
            <Button disabled={!canGenerate} onClick={startGeneration}>착용 이미지 만들기</Button>
          </>
        ) : null}
      </aside>

      <ConfirmModal
        open={deleteOpen}
        title="전신 사진을 지울까요?"
        message={(
          <>
            이 화면의 전신 사진과 착용 이미지가 지워져요.
            <br />
            다시 쓰려면 사진을 새로 올려야 해요.
          </>
        )}
        confirmLabel="지우기"
        danger
        onCancel={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
      />
    </>
  );
}

export default function PreviewPage() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [showPersonal, setShowPersonal] = useState(false);
  // 홈에서 아직 입기 전 추천으로 들어왔을 때만 있다. 있으면 '다른 조합 보기'가 그 추천을 regenerate한다.
  const [recommendationId, setRecommendationId] = useState(null);
  const [regenerating, setRegenerating] = useState(false);
  const [regenerateError, setRegenerateError] = useState("");
  const [reason, setReason] = useState("");

  // [2026-12-10] 홈의 '다른 조합 보기'와 같은 경로(/home/recommendation → regenerate)로 다른 조합을 받아 바로 보여 준다.
  async function regenerate() {
    if (!recommendationId || regenerating) return;
    setRegenerating(true);
    setRegenerateError("");
    try {
      const data = await api.post("/home/recommendation", { recommendationId: Number(recommendationId) },
        { baseURL: "", timeout: 180000 });
      const wear = (data?.items ?? []).filter((item) => item.role === "WEAR");
      const params = new URLSearchParams();
      params.append("recommendationId", data.recommendationId);
      wear.forEach((item) => params.append("clothesId", item.clothesId));
      window.history.replaceState(null, "", `/preview?${params}`);
      setRecommendationId(String(data.recommendationId));
      setResult({ items: [...wear].sort((a, b) => outfitRank(a) - outfitRank(b)) });
      setReason(data.reason || "");
    } catch (error) {
      setRegenerateError(error.response?.data?.message || "다른 조합을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setRegenerating(false);
    }
  }

  const actions = recommendationId ? (
    <div className="flex flex-col gap-2">
      <Button href="/">이걸로 입을게요</Button>
      <Button variant="secondary" disabled={regenerating} onClick={regenerate}>{regenerating ? "추천 중…" : "다른 조합 보기"}</Button>
      {regenerateError ? <p role="alert" className="text-[13px] text-error">{regenerateError}</p> : null}
    </div>
  ) : null;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadPreview() {
      try {
        // [2026-12-10] 홈 추천 조합에서 들어오면 주소의 clothesId(바꾸기 반영된 입는 옷, ?clothesId=1&clothesId=2) 순서대로 보여 준다.
        // useSearchParams는 Suspense 경계가 필요해서, 화면이 뜬 뒤 주소를 직접 읽는다.
        const query = new URLSearchParams(window.location.search);
        const clothesIds = query.getAll("clothesId").filter((id) => /^[1-9]\d{0,18}$/.test(id));
        const queryRecommendationId = query.get("recommendationId");
        if (/^[1-9]\d{0,18}$/.test(queryRecommendationId || "")) {
          setRecommendationId(queryRecommendationId);
          // 추천 이유는 오늘 추천에서 가져온다. 다른 추천이거나 못 가져오면 기본 안내를 둔다.
          api.get("/home/recommendation", { baseURL: "", signal })
            .then((today) => {
              if (!signal.aborted && String(today?.recommendationId) === queryRecommendationId) setReason(today.reason || "");
            })
            .catch(() => {});
        }
        if (clothesIds.length) {
          const details = await Promise.all(clothesIds.map((id) => getClothesDetail(id, signal)));
          const sorted = details.filter(Boolean).sort((a, b) => outfitRank(a) - outfitRank(b));
          if (!signal.aborted) setResult({ items: sorted });
          return;
        }
        const items = [];
        // 주소에 옷이 없으면(메뉴로 바로 들어온 경우) 옷장에 꺼내 둔 옷을 카테고리마다 최대 한 벌 가져옵니다.
        for (const category of PREVIEW_CATEGORIES) {
          const page = await getClothes({ category, storageStatus: STORAGE_STATUS.AVAILABLE, page: 1, size: 1, signal });
          items.push(...(page.items ?? []));
        }
        if (!signal.aborted) setResult({ items });
      } catch {
        if (!signal.aborted) {
          controller.abort();
          setResult({ error: true });
        }
      }
    }

    void loadPreview();
    return () => controller.abort();
  }, [attempt]);

  function retryLoading() {
    setResult(null);
    setAttempt((previous) => previous + 1);
  }

  const tabClass = (on) => (on
    ? "min-h-10 rounded-[9px] bg-white text-sm font-bold text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
    : "min-h-10 rounded-[9px] bg-transparent text-sm text-sub");

  let body;
  if (!result) {
    body = <Loading message="옷장에 등록한 옷을 불러오는 중이에요." />;
  } else if (result.error) {
    body = <AlertBox title="옷장에 등록한 옷을 불러오지 못했어요." actionLabel="다시 시도" onAction={retryLoading} />;
  } else if (result.items.length === 0) {
    body = <EmptyState title="미리 볼 수 있는 옷이 없어요." />;
  } else {
    body = (
      <div className="flex flex-wrap items-start gap-x-16 gap-y-8">
        {/* 탭을 바꿔도 만든 착용 이미지가 남도록 두 화면을 모두 그려 두고 숨기기만 한다. */}
        <div className={showPersonal ? "hidden" : "contents"}>
          <FlatPreview items={result.items} actions={actions} reason={reason} />
        </div>
        <div className={showPersonal ? "contents" : "hidden"}>
          <PersonalPreview items={result.items} actions={actions} />
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-5 pt-8 pb-12 sm:px-10">
      {/* 아래 본문과 같은 2:1 비율이라 탭 너비가 오른쪽 열과 맞는다. */}
      <header className="flex flex-wrap items-end gap-x-16 gap-y-4">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-2">
          <BackLink href="/">오늘의 옷차림</BackLink>
          <h1 className="text-[28px] font-bold text-ink">핏 확인하기</h1>
          <p className="text-sm leading-relaxed text-sub">
            {showPersonal
              ? "전신 사진을 올리면 오늘 조합을 입힌 이미지를 만들어요."
              : "옷장에 등록한 사진으로 오늘 조합을 한눈에 봐요."}
          </p>
        </div>
        <div role="group" aria-label="보기 방식" className="grid min-w-0 flex-[1_1_300px] grid-cols-2 gap-1 rounded-xl bg-bg-2 p-1">
          <button type="button" aria-pressed={!showPersonal} onClick={() => setShowPersonal(false)}
            className={`cursor-pointer ${tabClass(!showPersonal)}`}>
            조합 미리보기
          </button>
          <button type="button" aria-pressed={showPersonal} onClick={() => setShowPersonal(true)}
            className={`cursor-pointer ${tabClass(showPersonal)}`}>
            내 모습으로 (베타)
          </button>
        </div>
      </header>
      {body}
    </main>
  );
}
