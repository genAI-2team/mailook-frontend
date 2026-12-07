"use client";

import { useRef } from "react";
import Button from "../control/Button";

const CAMERA_ICON = (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

// 사진을 올리거나 바꾸는 칸. 눌러서 고르거나, 파일을 끌어다 놓는다.
// previewUrl이 있으면 점선 없이 사진 칸으로 두고, 12px 아래에 같은 폭의 바꾸기 버튼을 둔다.
// portrait면 화면 크기와 상관없이 3:4 세로 칸이다. 전신 사진처럼 세로 사진을 받을 때 쓴다.
export default function PhotoUpload({
  title,
  description = "파일을 끌어다 놓거나 클릭해서 선택하세요",
  icon = CAMERA_ICON,
  height,
  portrait = false,
  previewUrl,
  onSelect,
  changeLabel = "다른 사진으로 바꾸기",
}) {
  const inputRef = useRef(null);

  function openPicker() {
    inputRef.current?.click();
  }

  function takeFile(file) {
    if (file) onSelect?.(file);
  }

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => {
          takeFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        aria-label={title}
        onClick={openPicker}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          takeFile(event.dataTransfer.files?.[0]);
        }}
        style={{ "--photo-height": typeof height === "number" ? `${height}px` : height }}
        className={`relative flex w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[14px] ${
          portrait ? "aspect-3/4" : "aspect-4/3 md:aspect-auto md:h-(--photo-height)"
        } ${
          previewUrl ? "bg-photo" : "gap-2.5 border-2 border-dashed border-[#C7CBD1] bg-bg-1 px-4"
        }`}
      >
        {previewUrl ? (
          // 올린 파일은 blob 주소라 next/image로 못 그린다.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <>
            <span className="flex size-9 items-center justify-center text-sub">{icon}</span>
            {title ? <span className="text-[15px] font-bold text-ink">{title}</span> : null}
            {description ? <span className="text-xs text-sub">{description}</span> : null}
          </>
        )}
      </button>
      {previewUrl ? (
        <Button variant="secondary" onClick={openPicker} className="w-full">
          {changeLabel}
        </Button>
      ) : null}
    </div>
  );
}
