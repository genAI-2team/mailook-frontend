import Link from "next/link";

// 화면 맨 위 '‹ 상위 화면' 링크. 화살표가 본문 왼쪽 끝에 붙고, 크기와 간격은 모든 화면에서 같다.
export default function BackLink({ href, children }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-8 items-center gap-1.5 self-start text-sm text-sub hover:text-ink"
    >
      <svg width="5" height="10" viewBox="8 5 8 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      {children}
    </Link>
  );
}
