"use client";

import Link from "next/link";

// 높이와 글자 크기. 좌우 여백은 PADDINGS에서 한 번만 정한다(겹치면 어느 쪽이 이길지 알 수 없어 !가 필요해진다).
// list는 목록 줄 안의 버튼: 누르기 쉬운 40px 높이에 작은 글자.
const SIZES = {
  md: "h-10 text-sm",
  sm: "h-[30px] text-[13px]",
  list: "h-10 text-[13px]",
};

// 좌우 여백. pad를 생략하면 크기별 기본값, tight는 좁게, none은 여백 없이 내용 끝선에 맞춘다.
const PADDINGS = {
  md: "px-5",
  sm: "px-[18px]",
  list: "px-3",
  tight: "px-3",
  none: "px-0",
};

const VARIANTS = {
  primary: "border border-transparent bg-brand font-bold text-white",
  outline: "border border-brand bg-white font-bold text-brand",
  secondary: "border border-border bg-white font-normal text-ink hover:border-brand hover:text-brand",
  text: "border border-transparent bg-transparent font-bold text-brand",
  danger: "border border-transparent bg-transparent font-bold text-error",
  // 눈에 덜 띄는 회색 글자 버튼(빼기처럼 보조 동작)
  muted: "border border-transparent bg-transparent font-normal text-sub",
};

// 화면 공통 버튼. 한 화면의 primary는 하나만 둔다.
// href가 있으면 링크, 없으면 button. size sm은 30px 보조 버튼.
// 굵기는 프로토타입을 따른다. 회색 테두리(secondary)와 muted만 보통 굵기, 나머지는 굵게.
// 비활성은 회색 바탕, 회색 글씨, 테두리 없음이다. 글자 버튼(text, danger, muted)은 바탕 없이 글씨만 회색이다.
// 여백·종류를 바꾸려고 className에 !를 붙이지 말고 pad, variant를 쓴다.
export default function Button({
  variant = "primary",
  size = "md",
  pad,
  href,
  onClick,
  disabled = false,
  className,
  type = "button",
  children,
  ...rest
}) {
  const textOnly = variant === "text" || variant === "danger" || variant === "muted";
  const disabledClass = textOnly
    ? "cursor-default border border-transparent bg-transparent font-bold text-[#9AA0A8]"
    : "cursor-default border-0 bg-line font-normal text-[#9AA0A8]";
  const classes = `inline-flex box-border items-center justify-center rounded-[10px] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${SIZES[size]} ${PADDINGS[pad ?? size]} ${
    disabled ? disabledClass : `cursor-pointer ${VARIANTS[variant]}`
  } ${className ?? ""}`;

  if (href && !disabled) {
    return (
      <Link href={href} onClick={onClick} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={classes} {...rest}>
      {children}
    </button>
  );
}
