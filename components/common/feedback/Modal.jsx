"use client";

import { useEffect, useEffectEvent, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

// 모달의 빈 틀. 바깥을 누르거나 Esc를 누르면 onClose로 닫힌다.
// 아래 오른쪽 버튼은 footer로 넣는다. 내용만 children이다.
// wide면 두 칸(목록 + 지도처럼) 내용을 담도록 넓게 연다. titleAside는 제목 오른쪽 끝의 짧은 안내다.
export default function Modal({ open, title, titleAside, onClose, children, footer, embedded = false, wide = false }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const hydrated = useHydrated();
  const closeOnEscape = useEffectEvent(() => onClose?.());

  useEffect(() => {
    if (!open || embedded || !hydrated) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") closeOnEscape();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, embedded, hydrated]);

  if (!open || (!embedded && !hydrated)) return null;

  const dialog = (
    <div
      className={
        embedded
          ? "absolute inset-0 flex items-center justify-center bg-[rgba(26,28,31,0.45)] p-4"
          : "fixed inset-0 z-50 flex items-center justify-center bg-[rgba(26,28,31,0.45)] p-4"
      }
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`w-full ${wide ? "max-w-190" : "max-w-110"} rounded-[18px] bg-white p-7 outline-none`}
        onClick={(event) => event.stopPropagation()}
      >
        {title ? (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id={titleId} className="text-lg font-bold text-ink">
              {title}
            </h2>
            {titleAside ? <span className="text-xs text-sub">{titleAside}</span> : null}
          </div>
        ) : null}
        <div className={title ? "mt-4 text-sm text-ink-2" : "text-sm text-ink-2"}>{children}</div>
        {footer ? <div className="mt-6 flex justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );

  if (embedded) return dialog;
  return createPortal(dialog, document.body);
}
