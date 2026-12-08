"use client";

import Link from "next/link";

const SIZES = {
  md: "h-10 px-5 text-sm",
  sm: "h-[30px] px-[18px] text-[13px]",
};

const VARIANTS = {
  primary: "border border-transparent bg-brand font-bold text-white",
  outline: "border border-brand bg-white font-bold text-brand",
  secondary: "border border-border bg-white font-normal text-ink hover:border-brand hover:text-brand",
  text: "border border-transparent bg-transparent px-2 font-bold text-brand",
  danger: "border border-transparent bg-transparent px-2 font-bold text-error",
};

// 화면 공통 버튼. 한 화면의 primary는 하나만 둔다.
// href가 있으면 링크, 없으면 button. size sm은 30px 보조 버튼.
// 굵기는 프로토타입을 따른다. 회색 테두리(secondary)만 보통 굵기, 나머지는 굵게.
// 비활성은 회색 바탕, 회색 글씨, 테두리 없음이다. 글자 버튼(text, danger)은 바탕 없이 글씨만 회색이다.
export default function Button({
  variant = "primary",
  size = "md",
  href,
  onClick,
  disabled = false,
  className,
  type = "button",
  children,
  ...rest
}) {
  const textOnly = variant === "text" || variant === "danger";
  const disabledClass = textOnly
    ? "cursor-default border border-transparent bg-transparent px-2 font-bold text-[#9AA0A8]"
    : "cursor-default border-0 bg-line font-normal text-[#9AA0A8]";
  const classes = `inline-flex box-border items-center justify-center rounded-[10px] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${SIZES[size]} ${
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
