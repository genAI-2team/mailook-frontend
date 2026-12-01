"use client";
import { useRef, useState } from "react";
import { toTimeValue } from "./place-form.mjs";
import styles from "./places.module.css";

export default function PlaceTimeInput({ id, label, name, value, onChange, error }) {
  const initialHour = Number(value.split(":")[0] || 0);
  const [period, setPeriod] = useState(value ? (initialHour >= 12 ? "PM" : "AM") : "");
  const [hour, setHour] = useState(value ? String(initialHour % 12 || 12).padStart(2, "0") : "");
  const [minute, setMinute] = useState(value.split(":")[1] || "");
  const [openPart, setOpenPart] = useState(null);
  const nativeTime = useRef(null);

  function commit(nextPeriod, nextHour, nextMinute) {
    onChange(toTimeValue(nextPeriod, nextHour, nextMinute));
  }

  function changePart(part, text) {
    if (!/^\d{0,2}$/.test(text)) return;
    if (part === "hour") { setHour(text); commit(period, text, minute); }
    else { setMinute(text); commit(period, hour, text); }
  }

  function openPicker() {
    if (nativeTime.current?.showPicker) {
      try { nativeTime.current.showPicker(); return; } catch { /* 지원되지 않으면 기본 입력에 포커스한다. */ }
    }
    nativeTime.current?.focus();
    nativeTime.current?.click();
  }

  function partInput(part, text, max, caption) {
    function choose(number) {
      changePart(part, String(number).padStart(2, "0"));
      setOpenPart(null);
    }
    return <div className={styles.timePart}>
      <input id={id + "-" + part} aria-label={label + " " + caption} type="text" inputMode="numeric" autoComplete="off" maxLength={2}
        role="combobox" aria-expanded={openPart === part} aria-controls={id + "-" + part + "-options"} aria-autocomplete="list" aria-invalid={!!error}
        placeholder={caption} value={text} onFocus={event => { event.target.select(); setOpenPart(part); }}
        onClick={() => setOpenPart(part)} onChange={event => changePart(part, event.target.value)}
        onBlur={() => { setOpenPart(null); if (/^\d{1,2}$/.test(text)) { if (part === "hour") setHour(text.padStart(2, "0")); else setMinute(text.padStart(2, "0")); } }}
        onKeyDown={event => {
          if (event.key === "Escape" || event.key === "Enter") { if (openPart === part) event.preventDefault(); setOpenPart(null); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const min = part === "hour" ? 1 : 0;
            const range = max - min + 1;
            const next = (Number(text) - min + (event.key === "ArrowDown" ? 1 : -1) + range) % range + min;
            changePart(part, String(next).padStart(2, "0")); setOpenPart(part);
          }
        }} />
      {openPart === part && <div id={id + "-" + part + "-options"} role="listbox" aria-label={label + " " + caption + " 선택"} className={styles.timeOptions}>
        {Array.from({ length: part === "hour" ? 12 : 60 }, (_, index) => {
          const number = part === "hour" ? index + 1 : index;
          return <button key={number} type="button" role="option" tabIndex={-1} aria-selected={Number(text) === number}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(number)}>{String(number).padStart(2, "0")}</button>;
        })}
      </div>}
    </div>;
  }

  return <div className={styles.field}>
    <label htmlFor={id + "-hour"}>{label}</label>
    <div className={styles.timeInput} role="group" aria-label={label} data-invalid={!!error} aria-describedby={error ? id + "-error" : undefined}>
      <select aria-label={label + " 오전/오후"} value={period} onChange={event => { setPeriod(event.target.value); commit(event.target.value, hour, minute); }}>
        <option value="" disabled>오전/오후</option>
        <option value="AM">오전</option><option value="PM">오후</option>
      </select>
      {partInput("hour", hour, 12, "시")}
      <span aria-hidden="true">:</span>
      {partInput("minute", minute, 59, "분")}
      <button type="button" className={styles.clockButton} aria-label={label + " 시간 선택창 열기"} onClick={openPicker}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" /></svg>
      </button>
      <input ref={nativeTime} className={styles.nativeTime} type="time" name={name} value={value} tabIndex={-1} aria-label={label + " 기본 시간 선택"}
        onChange={event => { const next = event.target.value; const h = Number(next.split(":")[0]); setPeriod(h >= 12 ? "PM" : "AM"); setHour(String(h % 12 || 12).padStart(2, "0")); setMinute(next.split(":")[1] || "00"); onChange(next); }} />
    </div>
    {error && <p id={id + "-error"} className={styles.error} role="alert">{error}</p>}
  </div>;
}

