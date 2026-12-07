"use client";

import { getClosetErrorMessage } from "./getClosetErrorMessage";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getClothes, updateClothesStorage } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, Button, Chip, EmptyState, Loading, Pagination, StatusBadge, WarmthBar } from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY, STORAGE_STATUS, STORAGE_STATUS_LABELS } from "@/constants";
import { cloToLevel, isPartialWarmth, winterItemLabel } from "@/utils/warmth";
import DeleteClothesDialog from "./DeleteClothesDialog";

const { CARRY_ITEM } = CLOTHES_CATEGORY;
const CATEGORIES = Object.keys(CLOTHES_CATEGORIES);
const PAGE_SIZE = 10;

// 카테고리와 페이지는 주소(?category=&page=)에 둔다.
// 메뉴의 '내 옷장'(/closet)으로 다시 들어오면 값이 없으니 전체 1쪽부터 보여 준다.
function readListQuery(searchParams) {
  const category = searchParams.get("category");
  const page = Number.parseInt(searchParams.get("page") ?? "", 10);
  return {
    category: CATEGORIES.includes(category) ? category : null,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

function listHref(category, page) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/closet?${query}` : "/closet";
}

const HANGER_ICON = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 7.5a1.75 1.75 0 1 1 1.75-1.75c0 .9-.6 1.3-1.2 1.7-.35.25-.55.55-.55.95V9" />
    <path d="M12 9 3.6 15.3a1 1 0 0 0 .6 1.8h15.6a1 1 0 0 0 .6-1.8L12 9Z" />
  </svg>
);

const PLUS_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

function getCategoryLabel(category) {
  const entry = CLOTHES_CATEGORIES[category];
  return entry?.listLabel ?? entry?.label ?? category;
}

// 사진은 백엔드가 준 R2 공개 주소(imageUrl)를 그대로 쓴다. 사진이 없으면 빈 칸이다.
function ClothesThumbnail({ imageUrl, name }) {
  if (!imageUrl) return null;
  return (
    <Image
      src={imageUrl}
      alt={name}
      fill
      sizes="(min-width: 1024px) 225px, (min-width: 640px) 33vw, 50vw"
      className="object-cover"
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

  // 카드 어디를 눌러도 수정으로 간다. 더보기(…) 메뉴와 그 안의 버튼, 사진 버튼은 각자 처리한다.
  // 키보드는 사진 버튼으로 같은 동작을 할 수 있다.
  function openFromCard(event) {
    if (event.target.closest("button, a") || menuRef.current?.contains(event.target)) return;
    openClothesDetail();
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
      <article onClick={openFromCard} className="cursor-pointer">
        <Button
          variant="text"
          onClick={openClothesDetail}
          aria-label={`${item.name} 수정하기`}
          className="relative grid! aspect-5/4 h-auto! w-full place-items-center overflow-hidden rounded-xl! p-0!"
        >
          <ClothesThumbnail imageUrl={item.imageUrl} name={item.name} />
          {isStored && (
            <StatusBadge>{STORAGE_STATUS_LABELS[item.storageStatus]}</StatusBadge>
          )}
        </Button>
        <div className="mt-2 flex items-center justify-between gap-2">
          <h2 className="min-w-0 font-bold leading-5 tracking-tight">{item.name}</h2>
          <div ref={menuRef} className="relative shrink-0">
            <Button
              ref={buttonRef}
              variant="text"
              size="sm"
              aria-label={`${item.name} 더보기`}
              aria-expanded={isMenuOpen}
              aria-controls={isMenuOpen ? menuId : undefined}
              onClick={() => onMenuChange(isMenuOpen ? null : item.clothesId)}
              className="-my-2.5 size-9 rounded-lg! px-0! text-sub! hover:bg-bg-2"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="19" cy="12" r="1.8" />
              </svg>
            </Button>
            {isMenuOpen && (
              <div
                id={menuId}
                role="group"
                aria-label={`${item.name} 관리`}
                className="absolute top-full right-0 z-20 mt-1 w-50 max-w-[calc(100vw-2.5rem)] divide-y overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_rgba(26,28,31,0.12)]"
              >
                <Button
                  variant="text"
                  size="sm"
                  className="h-10! w-full justify-start! rounded-none! px-3.5! text-sm! font-normal! text-ink! hover:bg-bg-1"
                  onClick={openClothesDetail}
                >
                  수정
                </Button>
                <Button variant="text" disabled={savingStatus} size="sm"
                  className="h-10! w-full justify-start! rounded-none! px-3.5! text-sm! font-normal! text-ink! hover:bg-bg-1"
                  onClick={toggleStorageStatus}>
                  {savingStatus ? "변경 중…" : isStored ? "꺼내기" : `${STORAGE_STATUS_LABELS[STORAGE_STATUS.STORED]}으로 바꾸기`}
                </Button>
                <Button disabled={savingStatus} variant="danger" size="sm"
                  className="h-10! w-full justify-start! rounded-none! px-3.5! text-sm!" onClick={() => onDelete(item)}>
                  삭제
                </Button>
              </div>
            )}
          </div>
        </div>
        <div className="mt-0.5 flex flex-col items-start gap-1 text-xs text-sub">
          <p>{getCategoryLabel(item.category)}</p>
          {/* 따뜻함 줄은 모든 카드에서 같은 높이로 둔다(값이 없으면 빈 줄). */}
          <div className="flex h-5 items-center">
            {showsWarmth && !isPartialWarmth(item.category) && <WarmthBar level={cloToLevel(item.clo)} />}
            {isPartialWarmth(item.category) && item.winterItem != null && (
              <span className="inline-flex h-5 items-center gap-1 rounded-[5px] bg-bg-2 px-1.5 text-ink">
                {item.winterItem && (
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                    strokeLinecap="round" strokeLinejoin="round" className="size-3 shrink-0 text-sub">
                    {/* 눈 결정: 가지 달린 축 하나를 60°씩 돌려 세 번 그린다. */}
                    {[0, 60, -60].map((angle) => (
                      <path key={angle} transform={`rotate(${angle} 12 12)`}
                        d="M12 2.5v19M9.8 4.3 12 6.5l2.2-2.2M9.8 19.7l2.2-2.2 2.2 2.2" />
                    ))}
                  </svg>
                )}
                {winterItemLabel(item.winterItem)}
              </span>
            )}
          </div>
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
  const searchParams = useSearchParams();
  const { category, page } = readListQuery(searchParams);
  const { user, isRestoring, authError } = useAuth();
  let content;

  if (isRestoring) {
    content = <Loading variant="text" message="로그인 확인 중…" />;
  } else if (user) {
    content = <ClosetList key={`${user.userId}:${category ?? "ALL"}:${page}`} category={category} page={page} />;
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
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col px-5 pt-8 pb-12 sm:px-10">
      {content}
    </main>
  );
}

function ClosetList({ category, page }) {
  const router = useRouter();
  // null은 조회 중, clothes가 있으면 성공, error가 있으면 실패다.
  const [listResult, setListResult] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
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

    async function loadCloset() {
      try {
        const response = await getClothes({ category, page, size: PAGE_SIZE, signal: controller.signal });
        if (controller.signal.aborted) return;
        // 2026-12-04 변경 후: 페이지 응답의 items와 서버가 제공한 사진 주소를 사용한다.
        const items = Array.isArray(response?.items) ? response.items : [];
        setListResult({ total: response?.total ?? 0, clothes: items });
      } catch {
        if (!controller.signal.aborted) setListResult({ error: true });
      }
    }
    void loadCloset();
    return () => {
      controller.abort();
    };
  }, [retryCount, category, page]);

  // 주소가 바뀌면 ClosetPage가 key로 목록을 새로 만든다. 그래서 여기서는 주소만 바꾼다.
  function selectCategory(nextCategory) {
    if (nextCategory === category) return;
    router.push(listHref(nextCategory, 1), { scroll: false });
  }

  function retryLoadingClothes() {
    setListResult(null);
    setRetryCount((previous) => previous + 1);
  }

  function changePage(nextPage) {
    if (nextPage === page) return;
    router.push(listHref(category, nextPage));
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
          <Button onClick={() => router.push("/closet/new")} className="gap-0.5 pr-4! pl-3!">{PLUS_ICON}옷 추가</Button>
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
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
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
          <EmptyState
            icon={HANGER_ICON}
            title={category ? `${getCategoryLabel(category)}에 등록한 옷이 없어요` : "아직 등록한 옷이 없어요"}
            description={category
              ? "다른 카테고리를 보거나 새 옷을 등록해 보세요."
              : "사진 한 장을 올리면 AI가 종류와 따뜻한 정도를 채워 줘요."}
            actionLabel="옷 추가"
            actionHref="/closet/new"
          />
        )}
      </div>

      {hasClothes && (
        <div className="mt-auto flex justify-center pt-10">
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
