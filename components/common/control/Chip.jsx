"use client";

// 상황·카테고리·태그를 고르는 둥근 버튼. children이 글씨다.
// 켜지면 브랜드 색으로 채워지고, showCheck면 글씨 앞에 체크를 붙인다.
// ✓ 문자는 Pretendard에 없어 시스템 글꼴로 대신 그려져 모양이 달라지므로 SVG로 그린다.
export default function Chip({ children, selected = false, showCheck = false, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex h-9 cursor-pointer items-center rounded-full border px-4 text-sm ${
        selected
          ? "border-brand bg-brand font-bold text-white"
          : "border-border bg-white font-normal text-ink hover:border-brand hover:text-brand"
      }`}
    >
      <span className="inline-flex items-center gap-1">
        {selected && showCheck ? (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12.5l5 5L20 6.5" />
          </svg>
        ) : null}
        {children}
      </span>
    </button>
  );
}
