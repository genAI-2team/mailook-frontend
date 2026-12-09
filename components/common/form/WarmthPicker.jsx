"use client";

import { useId, useState } from "react";
import { WARMTH_EMPTY, warmthColor } from "@/utils/warmth";

const LABELS = [
  "",
  "한여름용",
  "아주 얇음",
  "얇음",
  "가벼움",
  "보통",
  "조금 따뜻함",
  "따뜻함",
  "꽤 따뜻함",
  "매우 따뜻함",
  "한겨울용",
];

// 단계 기준표. 막대 색과 같이 두 단계씩 묶고, 단계마다 clo가 그 범위에 드는 대표 옷을 보여준다.
// 단계 = round(clo ÷ 0.08). 값은 보온 근거표(resources/warmth/garment-references.csv)에서 가져왔다.
// 10단계(0.76 이상)에 해당하는 단일 의복은 근거표에 없어 설명만 둔다.
const LEVEL_GUIDE = [
  { from: 1, to: 2, examples: "반팔 티셔츠, 반바지, 반팔 셔츠, 얇은 슬랙스" },
  { from: 3, to: 4, examples: "긴팔 셔츠, 청바지, 니트 스웨터, 맨투맨" },
  { from: 5, to: 6, examples: "블레이저, 플리스 집업, 두꺼운 긴팔 원피스" },
  { from: 7, to: 8, examples: "숏패딩, 롱코트" },
  { from: 9, to: 10, examples: "롱패딩·파카. 10단계는 그보다 두꺼운 방한복" },
];

// 옷 등록·수정에서 따뜻한 정도를 고르는 입력. 표시용 WarmthBar와 같은 색을 쓴다.
// value는 서버가 준 1~10을 그대로 받고, 고른 단계까지를 그 단계의 한 색으로 채운다.
export default function WarmthPicker({ value = 1, onChange, hint }) {
  const level = Math.max(1, Math.min(10, Number(value) || 1));
  const color = warmthColor(level);
  const guideId = useId();
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div role="group" aria-label="따뜻한 정도" className="flex w-full flex-col gap-3 py-2">
      <div className="flex items-center justify-between text-sm font-bold text-ink">
        <span>얇음 · 더운 날</span>
        <span>두꺼움 · 추운 날</span>
      </div>
      <div className="relative">
        <div className="grid grid-cols-10 gap-1" aria-hidden="true">
          {LABELS.slice(1).map((name, index) => (
            <span
              key={name}
              className="h-3 rounded-md"
              style={{ backgroundColor: index < level ? color : WARMTH_EMPTY }}
            />
          ))}
        </div>
        <div className="absolute inset-x-0 top-1/2 grid h-10 -translate-y-1/2 grid-cols-10 gap-1">
          {LABELS.slice(1).map((name, index) => {
            const step = index + 1;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={step === level}
                aria-label={name}
                onClick={() => onChange?.(step)}
                className="h-10 cursor-pointer bg-transparent"
              />
            );
          })}
        </div>
      </div>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {hint ? <p className="text-xs text-sub">{hint}</p> : null}
          <button
            type="button"
            aria-expanded={guideOpen}
            aria-controls={guideId}
            onClick={() => setGuideOpen((open) => !open)}
            className="cursor-pointer text-xs text-sub underline underline-offset-2"
          >
            {guideOpen ? "단계 기준 닫기" : "단계 기준 보기"}
          </button>
        </div>
        <p className="shrink-0 text-[13px] font-medium text-ink-2">{LABELS[level]}</p>
      </div>
      {guideOpen ? (
        <div id={guideId} className="flex flex-col gap-2 rounded-xl bg-bg-1 px-4 py-3">
          <ul className="flex flex-col gap-2">
            {LEVEL_GUIDE.map((row) => (
              <li key={row.from} className="grid grid-cols-[1.5rem_4.5rem_minmax(0,1fr)] items-center gap-2 text-xs">
                <span aria-hidden="true" className="h-2 rounded-full" style={{ backgroundColor: warmthColor(row.from) }} />
                <span className="font-medium text-ink-2">{row.from}–{row.to}단계</span>
                <span className="text-sub">{row.examples}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-sub">액세서리·양말·신발은 따뜻한 정도 대신 일반·방한용·여름용으로 보여줘요.</p>
          <p className="text-[11px] text-sub">옷 한 벌 기준이에요. 의복 보온력 표준(ISO·ASHRAE)과 국내 실측 논문 값을 따랐어요.</p>
        </div>
      ) : null}
    </div>
  );
}
