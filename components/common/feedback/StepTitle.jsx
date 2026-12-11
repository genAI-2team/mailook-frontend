"use client";

import { useEffect, useState } from "react";

// 기다리는 동안 제목을 단계별로 바꾼다. steps는 [{ at: 시작 ms, title }]이고 첫 단계의 at은 0이다.
// 실제 진행 신호가 아니라 실측 평균에 맞춘 시간이라, 마지막 문구는 결과가 올 때까지 유지한다.
// 기다리는 동안에만 그려지므로, 다시 기다리기 시작하면 첫 단계부터 센다.
const FADE_MS = 200; // 아래 duration-200과 같다.

export default function StepTitle({ steps, className = "" }) {
  const [index, setIndex] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timers = steps.slice(1).flatMap((step, i) => [
      setTimeout(() => setFading(true), step.at - FADE_MS),
      setTimeout(() => { setIndex(i + 1); setFading(false); }, step.at),
    ]);
    return () => timers.forEach(clearTimeout);
  }, [steps]);

  return <p className={`${className} transition-opacity duration-200 ${fading ? "opacity-0" : "opacity-100"}`}>{steps[index].title}</p>;
}
