// 2026-12-05 추가 - 옷 조합 미리보기와 내 모습으로 입어보기 화면을 제공합니다.
"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { generateTryOn } from "@/api/bodyPhotoApi";
import { getClothes } from "@/api/clothesApi";
import { AlertBox, Button, ConfirmModal, EmptyState, Loading, PhotoUpload } from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY, STORAGE_STATUS } from "@/constants";


const PREVIEW_CATEGORIES = [
  CLOTHES_CATEGORY.OUTER,
  CLOTHES_CATEGORY.TOP,
  CLOTHES_CATEGORY.ACCESSORY,
  CLOTHES_CATEGORY.BOTTOM,
  CLOTHES_CATEGORY.SHOES,
];
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

// 기본 이미지이거나 로딩에 실패하면 사진 영역을 표시하지 않습니다.
function PreviewPhoto({ imageUrl }) {
  const photoUrl = imageUrl === "/images/login-outfit.png" ? null : imageUrl;
  const [failed, setFailed] = useState(false);

  if (!photoUrl || failed) return null;

  return (
    <Image
      src={photoUrl}
      alt=""
      width={480}
      height={480}

      sizes="(min-width: 1024px) 225px, (min-width: 640px) 33vw, 50vw"
      onError={() => setFailed(true)}
      className="block h-auto w-full"
    />
  );
}

function PreviewItem({ category, name, imageUrl, className = "" }) {
  const { label, listLabel } = CLOTHES_CATEGORIES[category];

  return (
    <li className={`flex min-w-0 flex-col overflow-hidden rounded-xl bg-photo text-center ${className}`}>
      <PreviewPhoto imageUrl={imageUrl} />
      <div className="flex flex-wrap items-baseline justify-center gap-x-2 bg-bg-2 px-2 py-2">
        <span className="text-xs text-sub">{listLabel ?? label}</span>
        <span className="text-sm font-medium text-ink">{name}</span>
      </div>
    </li>
  );
}

// 전신 사진과 생성 결과를 이 화면의 상태로 관리합니다.
function PersonalPreview({ items }) {
  const [photo, setPhoto] = useState(null);
  const photoUrl = photo?.url;
  const [renderUrl, setRenderUrl] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [showGenerationProgress, setShowGenerationProgress] = useState(false);
  const generationRequest = useRef(null);

  // 화면을 떠나면 진행 중인 요청과 전신 사진·결과 상태를 정리합니다.
  useLayoutEffect(() => {
    function clearPersonalPreview() {
      generationRequest.current?.abort();
      generationRequest.current = null;
      setPhoto(null);
      setRenderUrl(null);
      setPhotoError("");
      setDeleteOpen(false);
      setShowGenerationProgress(false);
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
    if (generationRequest.current || !photo || items.length === 0) return;
    const controller = new AbortController();
    generationRequest.current = controller;
    const { signal } = controller;
    let nextUrl;
    setPhotoError("");
    setShowGenerationProgress(true);
    try {
      const image = await generateTryOn(photo.file, items.map(({ clothesId }) => clothesId), signal);
      if (signal.aborted) return;
      if (!image) throw new Error("완성된 착용 이미지를 불러오지 못했어요.");

      // 이미지가 화면에서 열리는지 확인한 뒤 미리보기를 교체합니다.
      nextUrl = URL.createObjectURL(image);
      const decoded = new window.Image();
      decoded.src = nextUrl;
      await decoded.decode();
      if (signal.aborted) return;
      setRenderUrl(nextUrl);
      nextUrl = undefined;
    } catch (error) {
      if (!signal.aborted) setPhotoError(error.message || "착용 이미지를 만들지 못했어요.");
    } finally {
      if (nextUrl) URL.revokeObjectURL(nextUrl);
      // 이전 요청의 정리 과정에서 새 요청의 진행 상태를 지우지 않도록 확인합니다.
      if (generationRequest.current === controller) {
        generationRequest.current = null;
        if (!signal.aborted) setShowGenerationProgress(false);
      }
    }
  }

  function cancelGeneration() {
    generationRequest.current?.abort();
    generationRequest.current = null;
    setShowGenerationProgress(false);
  }

  // 새 사진의 형식과 크기를 확인하고 이전 생성 결과를 비웁니다.
  function selectPhoto(file) {
    if (deleteOpen) return;
    if (!PHOTO_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_BYTES) {
      setPhotoError("10MB 이하의 JPG, PNG, GIF 사진을 선택해 주세요.");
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

  if (showGenerationProgress) {
    return (
      <section aria-label="착용 이미지 생성 진행 화면" className="mt-6 grid min-h-[360px] place-items-center rounded-2xl bg-bg-2 px-5 py-10 text-center sm:min-h-[476px]">
        <div className="flex w-full max-w-[220px] flex-col items-center gap-3">
          <div role="status" className="flex items-center gap-3">
            <span aria-hidden="true" className="size-6 shrink-0 rounded-full border-2 border-line border-t-brand motion-safe:animate-spin" />
            <Loading variant="text" title="착용 이미지를 만들고 있어요" />
          </div>
          <Button variant="secondary" className="font-normal!" onClick={cancelGeneration}>취소</Button>
        </div>
      </section>
    );
  }

  return (
    <div className="mt-6 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <section aria-label="전신 사진 등록" className="flex flex-col gap-3">
        <PhotoUpload
          title="전신 사진 올리기"
          height="clamp(240px, 38vw, 440px)"
          previewUrl={renderUrl || photoUrl}
          onSelect={selectPhoto}
          changeLabel="사진 바꾸기"
          icon={(
            <svg aria-hidden="true" viewBox="0 0 32 48" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className="h-12 w-8">
              <circle cx="16" cy="8" r="6" />
              <path d="M7 46V30l-5-2 5-14h18l5 14-5 2v16" />
            </svg>
          )}
        />
        {renderUrl && <p className="text-xs text-sub">AI로 생성한 착용 이미지예요.</p>}
        {photoError && <AlertBox message={photoError} />}
      </section>

      <section aria-labelledby="try-on-items" className="flex min-w-0 flex-col gap-3">
        <h2 id="try-on-items" className="text-sm font-bold">입힐 옷</h2>
        {items.length > 0 && (
          <ul className="grid grid-cols-2 items-start gap-2">
            {items.map((item) => (
              <PreviewItem key={item.clothesId} {...item} />
            ))}
          </ul>
        )}
        <p className="text-xs leading-relaxed text-sub">
          신발은 사진에 따라 안 보일 수 있어요. 실제 핏과 색이 다를 수 있어요.
        </p>

        <div className="mt-auto flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!photoUrl || items.length === 0}
            onClick={startGeneration}>
            {renderUrl ? "다시 만들기" : "미리보기 생성"}
          </Button>
          <Button variant="danger" disabled={!photoUrl} onClick={() => setDeleteOpen(true)}>사진 지우기</Button>
        </div>
      </section>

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
    </div>
  );
}

export default function PreviewPage() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [showPersonal, setShowPersonal] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;


    async function loadPreview() {
      try {
        const items = [];
        // 옷장에 보관 중인 옷을 카테고리마다 최대 한 벌 가져옵니다.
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
    return () => {
      controller.abort();

    };
  }, [attempt]);

  function retryLoading() {
    setResult(null);
    setAttempt((previous) => previous + 1);
  }

  return (
    <main className="mx-auto w-full max-w-300 flex-1 px-3 pt-8 pb-12 sm:px-5">
      <Button href="/" variant="text" size="sm" className="px-1! font-normal! text-sub!">
        <span aria-hidden="true" className="mr-2 text-lg leading-none">‹</span>
        오늘의 옷차림
      </Button>

      <div className="mt-1 grid gap-6 lg:grid-cols-[minmax(0,1.78fr)_minmax(0,1fr)] lg:gap-16">
        <section aria-labelledby="preview-title">
          <h1 id="preview-title" className="border-b border-line pb-6 text-[28px] font-bold leading-10 text-ink">
            핏 확인하기
          </h1>

          {!result && <Loading message="옷장에 등록한 옷을 불러오는 중이에요." />}
          {result?.error && (
            <AlertBox title="옷장에 등록한 옷을 불러오지 못했어요." actionLabel="다시 시도" onAction={retryLoading} />
          )}
          {result?.items?.length === 0 && (
            <EmptyState title="미리 볼 수 있는 옷이 없어요." />
          )}
          {/* 착용 이미지에는 신발과 기본 이미지를 제외한 실제 옷 사진을 사용합니다. */}
          {showPersonal && (
            <PersonalPreview items={(result?.items ?? []).filter(({ category, imageUrl }) => category !== CLOTHES_CATEGORY.SHOES && imageUrl && imageUrl !== "/images/login-outfit.png")} />
          )}
          {!showPersonal && result?.items?.length > 0 && (
            <ul aria-label="옷 조합" className="mt-6 grid grid-cols-2 items-start gap-3 sm:grid-cols-3">
              {result.items.map((item) => (
                <PreviewItem
                  key={item.clothesId}
                  {...item}
                  className={item.category === CLOTHES_CATEGORY.OUTER ? "col-span-2 sm:col-span-1 sm:row-span-2" : ""}
                />
              ))}
            </ul>
          )}
        </section>

        <section aria-label="미리보기 옵션" className="flex min-w-0 flex-col gap-4">
          <div role="group" aria-label="미리보기 방식" className="grid grid-cols-2 rounded-xl bg-bg-2 p-1 lg:-mt-1 lg:ml-8">
            <Button variant="text" aria-pressed={!showPersonal} onClick={() => setShowPersonal(false)}
              className={showPersonal ? "px-2! font-normal! text-sub!" : "bg-white! px-2! text-ink! shadow-sm"}>
              조합 미리보기
            </Button>
            <Button variant="text" aria-pressed={showPersonal} onClick={() => setShowPersonal(true)}
              className={showPersonal ? "bg-white! px-2! text-ink! shadow-sm" : "px-2! font-normal! text-sub!"}>
              내 모습으로 (베타)
            </Button>
          </div>

          <p className="mt-2 rounded-2xl bg-bg-2 p-4 text-[13px] leading-[1.6] text-ink-2">
            {showPersonal ? (
              <>
                <strong className="mb-1 block text-sm text-ink">베타 기능</strong>
                미리보기 생성을 누르면 전신 사진과 옷 사진을 OpenAI에 보내 착용 이미지를 만들어요. 전신 사진과 결과는 이 화면에서만 보여요.
              </>
            ) : (
              <>
                옷장에 등록한 사진으로 조합을 한 화면에 모아 보여줘요.
                <br className="hidden xl:block" />
                {" "}색이나 분위기가 어울리는지 빠르게 확인할 수 있어요.
              </>
            )}
          </p>

          <Button href="/">이걸로 입을게요</Button>
          <Button variant="secondary" className="font-normal!">다른 조합 보기</Button>
        </section>
      </div>
    </main>
  );
}
