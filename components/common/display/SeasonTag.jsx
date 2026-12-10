import { SEASON_USE, seasonUseLabel } from "@/utils/warmth";

// 액세서리·양말·신발에 붙는 계절 용도 태그(일반/방한용/여름용). 따뜻함 막대 대신 쓴다.
// 방한용이면 눈 결정, 여름용이면 해를 앞에 그린다. 값이 없으면(null) 그리지 않는다.
export default function SeasonTag({ seasonUse }) {
  const label = seasonUseLabel(seasonUse);
  if (!label) return null;
  return (
    <span className="inline-flex h-4 items-center gap-1 rounded-[4px] bg-bg-2 px-1 text-[11px] text-ink">
      {seasonUse === SEASON_USE.WINTER && (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" className="size-3 shrink-0 text-sub">
          {/* 눈 결정: 가지 달린 축 하나를 60°씩 돌려 세 번 그린다. */}
          {[0, 60, -60].map((angle) => (
            <path key={angle} transform={`rotate(${angle} 12 12)`}
              d="M12 2.5v19M9.8 4.3 12 6.5l2.2-2.2M9.8 19.7l2.2-2.2 2.2 2.2" />
          ))}
        </svg>
      )}
      {seasonUse === SEASON_USE.SUMMER && (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" className="size-3 shrink-0 text-sub">
          {/* 해: 가운데 원과 45°마다 짧은 햇살 */}
          <circle cx="12" cy="12" r="4" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <path key={angle} transform={`rotate(${angle} 12 12)`} d="M12 2.5v2.5" />
          ))}
        </svg>
      )}
      {label}
    </span>
  );
}
