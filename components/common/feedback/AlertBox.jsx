"use client";

import Button from "../control/Button";
import { periodLines } from "./text";

// 화면 전체에 걸친 실패 안내. 아이콘, 제목·설명, 다시 시도 버튼이 한 줄이다.
// 폭이 좁으면 버튼만 아래로 내려간다.
export default function AlertBox({ title, message, actionLabel, onAction }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-4 rounded-2xl border border-warn-border bg-warn-bg px-6 py-5"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-warn">
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
      <div className="min-w-48 flex-1">
        {title ? <p className="text-[15px] font-bold text-ink">{title}</p> : null}
        {message ? <p className="text-[13px] text-sub">{periodLines(message)}</p> : null}
      </div>
      {actionLabel ? (
        <Button variant="secondary" onClick={onAction} className="shrink-0">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
