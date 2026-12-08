"use client";

import { useId, useState } from "react";

// 한 줄 글자 입력. 라벨은 위, 도움말(hint)과 오류(error)는 아래에 둔다.
// revealable이면 비밀번호 칸 오른쪽에 보이기/숨기기 버튼을 둔다(type="password"일 때).
// onClear를 넘기면 글자가 있을 때 오른쪽에 지우기(X) 버튼을 둔다. 브라우저마다 다른 검색칸 X 대신 쓴다.
export default function Input({ label, hint, error, id, className, revealable = false, onClear, type, ...props }) {
  const generatedId = useId();
  const [revealed, setRevealed] = useState(false);
  const canReveal = revealable && type === "password";
  const canClear = Boolean(onClear) && !canReveal && Boolean(props.value) && !props.disabled;
  const inputId = id ?? generatedId;
  const messageId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col">
      {label ? (
        <label htmlFor={inputId} className="mb-1.5 text-[13px] font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative flex">
        <input
          id={inputId}
          type={canReveal && revealed ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className={`box-border h-10 w-full rounded-[10px] border bg-white px-3 text-sm text-ink outline-none ${
            error ? "border-error" : "border-border focus:border-brand"
          } ${canReveal || canClear ? "pr-11!" : ""} ${className ?? ""}`}
          {...props}
        />
        {canReveal ? (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? "비밀번호 숨기기" : "비밀번호 보이기"}
            aria-pressed={revealed}
            aria-controls={inputId}
            className="absolute top-1/2 right-1 flex h-8 w-[34px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-sub hover:bg-bg-2"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {revealed ? (
                <>
                  <path d="M3 3l18 18" />
                  <path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6A17.3 17.3 0 0 0 2 12s3.5 7 10 7a10.7 10.7 0 0 0 5.4-1.4" />
                  <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                </>
              ) : (
                <>
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        ) : null}
        {canClear ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="입력 지우기"
            aria-controls={inputId}
            className="absolute top-1/2 right-1 flex h-8 w-[34px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-sub hover:bg-bg-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-sub">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
