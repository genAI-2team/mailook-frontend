import { winterItemLabel } from "@/utils/warmth";

// 액세서리·양말·신발에 붙는 방한용/일반 태그. 따뜻함 막대 대신 쓴다.
// 방한용이면 앞에 눈 결정을 그린다. 값이 없으면(null) 그리지 않는다.
export default function WinterTag({ winterItem }) {
  if (winterItem == null) return null;
  return (
    <span className="inline-flex h-5 items-center gap-1 rounded-[5px] bg-bg-2 px-1.5 text-xs text-ink">
      {winterItem && (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" className="size-3 shrink-0 text-sub">
          {/* 눈 결정: 가지 달린 축 하나를 60°씩 돌려 세 번 그린다. */}
          {[0, 60, -60].map((angle) => (
            <path key={angle} transform={`rotate(${angle} 12 12)`}
              d="M12 2.5v19M9.8 4.3 12 6.5l2.2-2.2M9.8 19.7l2.2-2.2 2.2 2.2" />
          ))}
        </svg>
      )}
      {winterItemLabel(winterItem)}
    </span>
  );
}
