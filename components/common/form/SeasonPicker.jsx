"use client";

import { useId, useState } from "react";
import Segmented from "../control/Segmented";
import SeasonTag from "../display/SeasonTag";
import { SEASON_USE } from "@/utils/warmth";

const OPTIONS = [
  { value: SEASON_USE.NORMAL, label: "일반" },
  { value: SEASON_USE.WINTER, label: "방한용" },
  { value: SEASON_USE.SUMMER, label: "여름용" },
];

// 구분 기준표. 사진 분류 프롬프트(ClothesClassifier 9번)의 예시와 같다.
const SEASON_GUIDE = [
  { value: SEASON_USE.WINTER, examples: "장갑, 울·니트 머플러, 비니·털모자·귀마개, 울·기모·수면 양말, 두꺼운 타이즈, 털·패딩 부츠" },
  { value: SEASON_USE.NORMAL, examples: "캡·버킷햇, 면·실크 스카프, 얇은 양말·스타킹, 운동화·구두" },
  { value: SEASON_USE.SUMMER, examples: "샌들·슬리퍼, 밀짚·라탄 모자, 페이크삭스·덧신, 메쉬 운동화, 쿨토시" },
];

// 액세서리·양말·신발의 계절 용도 입력. clo가 작아 따뜻한 정도 막대 대신 쓴다.
// WarmthPicker처럼 아래에 구분 기준을 펼쳐 볼 수 있다.
export default function SeasonPicker({ value, onChange, hint }) {
  const guideId = useId();
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="flex w-full flex-col gap-1.5 py-2">
      <p className="text-[13px] font-medium">보온</p>
      <Segmented label="보온" options={OPTIONS} value={value} onChange={onChange} />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {hint ? <p className="text-xs text-sub">{hint}</p> : null}
        <button
          type="button"
          aria-expanded={guideOpen}
          aria-controls={guideId}
          onClick={() => setGuideOpen((open) => !open)}
          className="cursor-pointer text-xs text-sub underline underline-offset-2"
        >
          {guideOpen ? "구분 기준 닫기" : "구분 기준 보기"}
        </button>
      </div>
      {guideOpen ? (
        <div id={guideId} className="flex flex-col gap-2 rounded-xl bg-bg-1 px-4 py-3">
          <ul className="flex flex-col gap-2">
            {SEASON_GUIDE.map((row) => (
              <li key={row.value} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-xs">
                <span><SeasonTag seasonUse={row.value} /></span>
                <span className="text-sub">{row.examples}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-sub">AI가 사진을 보고 먼저 고르고, 직접 바꿀 수 있어요.</p>
        </div>
      ) : null}
    </div>
  );
}
