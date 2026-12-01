"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getClothes } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, Button, Chip, EmptyState, Loading, Pagination, StatusBadge, WarmthBar } from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY, DEFAULT_STORAGE_STATUS, STORAGE_STATUS_LABELS } from "@/constants";
import { cloToLevel } from "@/utils/warmth";

const { OUTER, TOP, BOTTOM, SHOES, ACCESSORY, CARRY_ITEM } = CLOTHES_CATEGORY;
const CATEGORIES = [OUTER, TOP, BOTTOM, SHOES, ACCESSORY, CARRY_ITEM];
const PAGE_SIZE = 10;

function readLocalPhoto(userId, photoKey) {
  if (userId == null || !photoKey) return null;
  try {
    const value = localStorage.getItem(`mailook:closet-photo:${userId}:${photoKey}`);
    return value?.startsWith("data:image/jpeg;base64,") ? value : null;
  } catch {
    return null;
  }
}

function getCategoryLabel(category) {
  const entry = CLOTHES_CATEGORIES[category];
  return entry?.listLabel ?? entry?.label ?? category;
}

// 사진, 이름, 보관 위치를 한 카드에 표시한다.
function ClothesCard({ item, isMenuOpen, onMenuChange }) {
  const isStored = item.storageStatus && item.storageStatus !== DEFAULT_STORAGE_STATUS;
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

  return (
    <li className="min-w-0">
      <article>
        <Link
          href={`/closet/${item.clothesId}`}
          aria-label={`${item.name} 수정하기`}
          className="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-xl bg-photo text-xs text-sub focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              unoptimized={Boolean(item.localPhoto)}
              fill
              sizes="(min-width: 1024px) 225px, (min-width: 640px) 33vw, 50vw"
              className="object-cover"
            />
          ) : "사진"}
          {isStored && (
            <StatusBadge>{STORAGE_STATUS_LABELS[item.storageStatus]}</StatusBadge>
          )}
        </Link>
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
                  href={`/closet/${item.clothesId}`}
                  variant="text"
                  size="sm"
                  className="w-full justify-start! rounded-none! px-3! text-ink! hover:bg-bg-1"
                  onClick={() => onMenuChange(null)}
                >
                  수정
                </Button>
                <Button disabled size="sm" className="w-full justify-start! rounded-none! px-3!">
                  {isStored ? `${STORAGE_STATUS_LABELS[DEFAULT_STORAGE_STATUS]}으로 바꾸기` : `${STORAGE_STATUS_LABELS.STORED}으로 바꾸기`}
                </Button>
                <Button disabled variant="danger" size="sm" className="w-full justify-start! rounded-none! px-3!">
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
      </article>
    </li>
  );
}

// 로그인 상태를 확인한 뒤 옷 목록을 보여준다.
export default function Page() {
  const { user, isRestoring, authError } = useAuth();

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col px-5 pt-8 pb-4 sm:px-10">
      {isRestoring ? (
        <Loading variant="text" message="로그인 확인 중…" />
      ) : user ? (
        <ClosetList key={user.userId} userId={user.userId} />
      ) : authError ? (
        <AlertBox message="로그인 상태를 확인하면 옷장을 볼 수 있어요." />
      ) : (
        <EmptyState title="로그인하면 내 옷장을 볼 수 있어요" actionLabel="로그인" actionHref="/login" />
      )}
    </main>
  );
}

function ClosetList({ userId }) {
  // null은 조회 중, clothes가 있으면 성공, error가 있으면 실패다.
  const [listResult, setListResult] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [category, setCategory] = useState(null);
  const [page, setPage] = useState(1);
  const [openMenuClothesId, setOpenMenuClothesId] = useState(null);
  const clothes = listResult?.clothes ?? [];
  const totalPages = Math.ceil(clothes.length / PAGE_SIZE);
  // 전체 목록에서 현재 페이지에 보여 줄 10장을 고른다.
  const firstCardIndex = (page - 1) * PAGE_SIZE;
  const visibleClothes = clothes.slice(firstCardIndex, firstCardIndex + PAGE_SIZE);

  // 카테고리가 바뀌거나 다시 시도 버튼을 누르면 목록을 새로 요청한다.
  useEffect(() => {
    const controller = new AbortController();
    async function loadCloset() {
      try {
        const items = await getClothes({ category, signal: controller.signal });
        if (controller.signal.aborted) return;
        setListResult({
          clothes: items.map((item) => {
            const localPhoto = readLocalPhoto(userId, item.photoKey);
            return { ...item, imageUrl: localPhoto || item.imageUrl, localPhoto: Boolean(localPhoto) };
          }),
        });
      } catch {
        if (!controller.signal.aborted) setListResult({ error: true });
      }
    }
    void loadCloset();
    return () => controller.abort();
  }, [retryCount, category, userId]);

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

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight">내 옷장</h1>
          {listResult?.clothes && (
            <p className="mt-1 text-sm text-sub">
              등록한 옷 {clothes.length}벌
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href="/wear/history" variant="secondary">착용 기록</Button>
          <Button href="/closet/storage" variant="secondary">보관 위치 관리</Button>
          <Button href="/closet/new">＋ 옷 추가</Button>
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
        {clothes.length > 0 && (
          <ul className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
            {visibleClothes.map((item) => (
              <ClothesCard
                key={item.clothesId}
                item={item}
                isMenuOpen={openMenuClothesId === item.clothesId}
                onMenuChange={setOpenMenuClothesId}
              />
            ))}
          </ul>
        )}
        {listResult?.clothes && clothes.length === 0 && (
          <EmptyState title={category ? "이 카테고리에 등록한 옷이 없어요" : "등록한 옷이 없어요"} />
        )}
      </div>

      {clothes.length > 0 && (
        <div className="mt-auto flex justify-center pt-14">
          <Pagination page={page} totalPages={totalPages} onChange={(nextPage) => {
            setOpenMenuClothesId(null);
            setPage(nextPage);
          }} />
        </div>
      )}
    </>
  );
}
