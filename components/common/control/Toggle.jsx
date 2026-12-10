"use client";

import { useId } from "react";
import s from "./Toggle.module.css";

// 한 가지를 켜고 끄는 스위치. 오늘 몸 상태처럼 예/아니요인 설정에 쓴다.
export default function Toggle({ checked = false, onChange, label, description, disabled = false }) {
  const id = useId();
  return (
    <div>
    <div className={s.row}>
      <label id={`${id}-label`} htmlFor={id} className={s.label}>{label}</label>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-description` : undefined}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={s.button}
    >
      <span
        aria-hidden="true"
        className={s.track}
      >
        <span
          className={s.thumb}
        />
      </span>
    </button>
    </div>
    {description ? <p id={`${id}-description`} className={s.description}>{description}</p> : null}
    </div>
  );
}
