"use client";

import { useId } from "react";

// 한 가지를 켜고 끄는 스위치. 오늘 몸 상태처럼 예/아니요인 설정에 쓴다.
// 라벨은 왼쪽, 스위치는 오른쪽 끝이다. description은 줄 아래에 설명으로, disabled면 누를 수 없다.
export default function Toggle({ checked = false, onChange, label, description, disabled = false }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        {label ? (
          <label id={`${id}-label`} htmlFor={id} className="text-left text-sm font-medium text-ink">{label}</label>
        ) : null}
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={label ? `${id}-label` : undefined}
          aria-describedby={description ? `${id}-description` : undefined}
          disabled={disabled}
          onClick={() => onChange?.(!checked)}
          className="block h-7 w-12 shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-default"
        >
          <span
            aria-hidden="true"
            className={`relative block h-7 w-12 rounded-full motion-safe:transition-colors motion-safe:duration-200 ${disabled ? "bg-line" : checked ? "bg-brand" : "bg-[#C7CBD1]"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out ${checked ? "translate-x-5" : ""}`}
            />
          </span>
        </button>
      </div>
      {description ? <p id={`${id}-description`} className="mt-2 text-xs leading-normal text-sub">{description}</p> : null}
    </div>
  );
}
