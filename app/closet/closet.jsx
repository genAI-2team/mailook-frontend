"use client";

import { getClosetErrorMessage } from "./getClosetErrorMessage";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState } from "react";
import { getClothes, updateClothesStorage } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, Button, Chip, EmptyState, Loading, Pagination, StatusBadge, WarmthBar } from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY, STORAGE_STATUS, STORAGE_STATUS_LABELS } from "@/constants";
import { cloToLevel } from "@/utils/warmth";
import DeleteClothesDialog from "./DeleteClothesDialog";
import { loadClothesThumbnail } from "./loadClothesThumbnail";

const { CARRY_ITEM } = CLOTHES_CATEGORY;
const CATEGORIES = Object.keys(CLOTHES_CATEGORIES);
const PAGE_SIZE = 10;

function getCategoryLabel(category) {
  const entry = CLOTHES_CATEGORIES[category];
  return entry?.listLabel ?? entry?.label ?? category;
}

function ClothesThumbnail({ photo, name }) {
  const photoUrl = use(photo);
  const [visible, setVisible] = useState(false);

  if (!photoUrl) return null;

  return (
    <Image
      src={photoUrl}
      alt={name}
      unoptimized={photoUrl.startsWith("blob:")}
      fill
      sizes="(min-width: 1024px) 225px, (min-width: 640px) 33vw, 50vw"
      onLoad={() => setVisible(true)}
      onError={() => setVisible(false)}
      className={visible ? "object-cover" : "invisible object-cover"}
    />
  );
}

// 사진, 이름, 보관 위치를 한 카드에 표시한다.
function ClothesCard({ item, isMenuOpen, onMenuChange, onStorageStatusChange, onDelete }) {
  const router = useRouter();
  const isStored = item.storageStatus === STORAGE_STATUS.STORED;
  const [savingStatus, setSavingStatus] = useState(false);
  const [storageError, setStorageError] = useState("");
  const showsWarmth = item.clo != null && item.category !== CARRY_ITEM;
  const menuRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = `clothes-actions-${item.clothesId}`;

  useEffect(() => {
    if (!isMenuOpen) return;

    function closeOnOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) onMenuChange(null);
    }

    function closeOnEscape(event) {
      if (event.key !== "Escape") return;
      onMenuChange(null);
      buttonRef.current?.focus();
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen, onMenuChange]);

  function openClothesDetail() {
    onMenuChange(null);
    router.push(`/closet/${item.clothesId}`);
  }

  async function toggleStorageStatus() {
    if (savingStatus) return;
    const storageStatus = isStored ? STORAGE_STATUS.AVAILABLE : STORAGE_STATUS.STORED;
    setSavingStatus(true);
    setStorageError("");
    try {
      const updated = await updateClothesStorage(item.clothesId, { storageStatus });
      onStorageStatusChange(item.clothesId, updated.storageStatus);
      onMenuChange((openId) => openId === item.clothesId ? null : openId);
    } catch (error) {
      setStorageError(getClosetErrorMessage(error, "보관 상태를 바꾸지 못했어요."));
    } finally {
      setSavingStatus(false);
    }
  }

  return (
    <li className="min-w-0">
      <article>
        <Button
          variant="text"
          onClick={openClothesDetail}
          aria-label={`${item.name} 수정하기`}
          className="relative grid! aspect-[5/4] h-auto! w-full place-items-center overflow-hidden rounded-xl! p-0!"
        >
          <Suspense fallback={null}>
            <ClothesThumbnail photo={item.thumbnail} name={item.name} />
          </Suspense>
          {isStored && (
            <StatusBadge>{STORAGE_STATUS_LABELS[item.storageStatus]}</StatusBadge>
          )}
        </Button>
        <div className="mt-2 flex items-center justify-between gap-2">
          <h2 className="min-w-0 font-bold leading-5">{item.name}</h2>
          <div ref={menuRef} className="relative shrink-0">
            <Button
              ref={buttonRef}
              variant="text"
              size="sm"
              aria-label={`${item.name} 더보기`}
              aria-expanded={isMenuOpen}
              aria-controls={isMenuOpen ? menuId : undefined}
              onClick={() => onMenuChange(isMenuOpen ? null : item.clothesId)}
              className="w-8 px-0! text-sub!"
            >
              <span aria-hidden="true">···</span>
            </Button>
            {isMenuOpen && (
              <div
                id={menuId}
                role="group"
                aria-label={`${item.name} 관리`}
                className="absolute top-full right-0 z-20 mt-1 w-44 max-w-[calc(100vw-2.5rem)] divide-y divide-line overflow-hidden rounded-lg border border-border bg-white shadow-lg"
              >
                <Button
                  variant="text"
                  size="sm"
                  className="w-full justify-start! rounded-none! px-3! text-ink! hover:bg-bg-1"
                  onClick={openClothesDetail}
                >
                  수정
                </Button>
                <Button variant="text" disabled={savingStatus} size="sm"
                  className="w-full justify-start! rounded-none! px-3! text-ink! hover:bg-bg-1"
                  onClick={toggleStorageStatus}>
                  {savingStatus ? "변경 중…" : isStored ? "꺼내기" : `${STORAGE_STATUS_LABELS[STORAGE_STATUS.STORED]}으로 바꾸기`}
                </Button>
                <Button disabled={savingStatus} variant="danger" size="sm"
                  className="w-full justify-start! rounded-none! px-3!" onClick={() => onDelete(item)}>
                  삭제
                </Button>
              </div>
            )}
          </div>
        </div>
        <div className="mt-0.5 flex flex-col items-start gap-1 text-xs text-sub">
          <p>{getCategoryLabel(item.category)}</p>
          {showsWarmth && <WarmthBar level={cloToLevel(item.clo)} />}
          <p className="flex items-center gap-1">
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" className="size-3 shrink-0">
              <path d="M12.5 6.5c0 3.2-4.5 7-4.5 7s-4.5-3.8-4.5-7a4.5 4.5 0 1 1 9 0Z" />
              <circle cx="8" cy="6.5" r="1.4" />
            </svg>
            <span className="sr-only">보관 위치 </span>
            {item.storageLocationName ?? "지정 없음"}
          </p>
        </div>
        {storageError && <AlertBox message={storageError} />}
      </article>
    </li>
  );
}

// 로그인 상태를 확인한 뒤 옷 목록을 보여준다.
export default function ClosetPage() {
  const router = useRouter();
  const { user, isRestoring, authError } = useAuth();
  let content;

  if (isRestoring) {
    content = <Loading variant="text" message="로그인 확인 중…" />;
  } else if (user) {
    content = <ClosetList key={user.userId} />;
  } else if (authError) {
    content = <AlertBox message="로그인 상태를 확인하면 옷장을 볼 수 있어요." />;
  } else {
    content = (
      <div className="flex flex-col items-center bg-bg-1 pb-12">
        <EmptyState title="로그인하면 내 옷장을 볼 수 있어요" />
        <Button onClick={() => router.push("/login")}>로그인</Button>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col px-5 pt-8 pb-4 sm:px-10">
      {content}
    </main>
  );
}

function ClosetList() {
  const router = useRouter();
  // null은 조회 중, clothes가 있으면 성공, error가 있으면 실패다.
  const [listResult, setListResult] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [category, setCategory] = useState(null);
  const [page, setPage] = useState(1);
  const [openMenuClothesId, setOpenMenuClothesId] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const clothes = listResult?.clothes ?? [];
  const total = listResult?.total ?? 0;
  const hasLoaded = Array.isArray(listResult?.clothes);
  const hasClothes = clothes.length > 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  // 카테고리가 바뀌거나 다시 시도 버튼을 누르면 목록을 새로 요청한다.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const objectUrls = new Set();

    async function loadCloset() {
      try {
        const response = await getClothes({ category, page, size: PAGE_SIZE, signal: controller.signal });
        if (controller.signal.aborted) return;
        // 2026-12-04 변경 후: 페이지 응답의 items와 서버가 제공한 사진 주소를 사용한다.
        const items = Array.isArray(response?.items) ? response.items : [];
        setListResult({
          total: response?.total ?? 0,
          clothes: items.map((item) => ({
            ...item,
            thumbnail: loadClothesThumbnail(item.imageUrl, signal, objectUrls),
          })),
        });
      } catch {
        if (!controller.signal.aborted) setListResult({ error: true });
      }
    }
    void loadCloset();
    return () => {
      controller.abort();
      for (const objectUrl of objectUrls) URL.revokeObjectURL(objectUrl);
    };
  }, [retryCount, category, page]);

  function selectCategory(nextCategory) {
    if (nextCategory === category) return;
    setCategory(nextCategory);
    setListResult(null);
    setPage(1);
    setOpenMenuClothesId(null);
  }

  function retryLoadingClothes() {
    setListResult(null);
    setRetryCount((previous) => previous + 1);
  }

  function changePage(nextPage) {
    if (nextPage === page) return;
    setOpenMenuClothesId(null);
    setListResult(null);
    setPage(nextPage);
  }

  function changeStorageStatus(clothesId, storageStatus) {
    setListResult((previous) => previous?.clothes ? {
      ...previous,
      clothes: previous.clothes.map((item) => item.clothesId === clothesId ? { ...item, storageStatus } : item),
    } : previous);
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight">내 옷장</h1>
          {hasLoaded && (
            <p className="mt-1 text-sm text-sub">
              등록한 옷 {total}벌
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => router.push("/wear/history")} variant="secondary">착용 기록</Button>
          <Button onClick={() => router.push("/closet/storage")} variant="secondary">보관 위치 관리</Button>
          <Button onClick={() => router.push("/closet/new")}>＋ 옷 추가</Button>
        </div>
      </div>

      <div role="group" aria-label="옷 카테고리" className="mt-8 flex flex-wrap gap-2">
        <Chip selected={category === null} onClick={() => selectCategory(null)}>전체</Chip>
        {CATEGORIES.map((value) => (
          <Chip key={value} selected={category === value} onClick={() => selectCategory(value)}>
            {getCategoryLabel(value)}
          </Chip>
        ))}
      </div>

      <div className="mt-6">
        {!listResult && <Loading message="옷 목록을 불러오는 중…" />}
        {listResult?.error && (
          <AlertBox
            title="옷 목록을 불러오지 못했어요."
            actionLabel="다시 시도"
            onAction={retryLoadingClothes}
          />
        )}
        {hasClothes && (
          <ul className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
            {clothes.map((item) => (
              <ClothesCard
                key={item.clothesId}
                item={item}
                isMenuOpen={openMenuClothesId === item.clothesId}
                onMenuChange={setOpenMenuClothesId}
                onStorageStatusChange={changeStorageStatus}
                onDelete={(selected) => {
                  setOpenMenuClothesId(null);
                  setDeletingItem(selected);
                }}
              />
            ))}
          </ul>
        )}
        {hasLoaded && !hasClothes && (
          <EmptyState title={category ? "이 카테고리에 등록한 옷이 없어요" : "등록한 옷이 없어요"} />
        )}
      </div>

      {hasClothes && (
        <div className="mt-auto flex justify-center pt-14">
          <Pagination page={page} totalPages={Math.max(totalPages, 1)} onChange={changePage} />
        </div>
      )}
      {deletingItem && (
        <DeleteClothesDialog
          clothesId={deletingItem.clothesId}
          name={deletingItem.name}
          onCancel={() => setDeletingItem(null)}
          onDeleted={() => {
            setDeletingItem(null);
            retryLoadingClothes();
          }}
        />
      )}
    </>
  );
}

// 2026-12-04 변경 전
//
// [-12 +11,0]
// import { getDisplayPhotoUrl, readLocalPhoto } from "@/utils/closetPhoto";
//
// [-93 +92]
//               unoptimized={item.localPhoto || photoUrl.startsWith("blob:")}
//
// [-173 +172]
//     content = <ClosetList key={user.userId} userId={user.userId} />;
//
// [-192 +191]
// function ClosetList({ userId }) {
//
// [-217,4 +217]
//           clothes: items.map((item) => {
//             const localPhoto = readLocalPhoto(userId, item.imageUrl);
//             return { ...item, imageUrl: localPhoto || getDisplayPhotoUrl(item.imageUrl), localPhoto: Boolean(localPhoto) };
//           }),
//
// [-228 +225]
//   }, [retryCount, category, page, userId]);
// 2026-12-04 변경 전 끝
