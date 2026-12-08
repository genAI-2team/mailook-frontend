"use client";

// 페이지 번호는 10개씩 묶어 보여준다(1~10, 11~20 …). 중간을 …로 줄이지 않는다.
const BLOCK_SIZE = 10;

function pageItems(current, total) {
  const start = Math.floor((current - 1) / BLOCK_SIZE) * BLOCK_SIZE + 1;
  const end = Math.min(total, start + BLOCK_SIZE - 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

const controlClass =
  "box-border inline-flex size-10 cursor-pointer items-center justify-center rounded-[10px] text-sm disabled:cursor-default disabled:opacity-40";

// 목록 페이지 번호. 현재 페이지는 브랜드 색으로 채워진다.
export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages < 1) return null;

  const items = pageItems(page, totalPages);

  return (
    <nav aria-label="페이지" className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-label="이전 페이지"
        disabled={page <= 1}
        onClick={() => onChange?.(page - 1)}
        className={`${controlClass} border border-border bg-white text-ink hover:border-brand hover:text-brand`}
      >
        ‹
      </button>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          aria-label={`${item}페이지`}
          aria-current={item === page ? "page" : undefined}
          onClick={() => onChange?.(item)}
          className={`${controlClass} ${
            item === page
              ? "bg-brand font-bold text-white"
              : "border border-border bg-white text-ink hover:border-brand hover:text-brand"
          }`}
        >
          {item}
        </button>
      ))}
      <button
        type="button"
        aria-label="다음 페이지"
        disabled={page >= totalPages}
        onClick={() => onChange?.(page + 1)}
        className={`${controlClass} border border-border bg-white text-ink hover:border-brand hover:text-brand`}
      >
        ›
      </button>
    </nav>
  );
}
