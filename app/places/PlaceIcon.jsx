// 집·활동 장소를 구분하는 선 아이콘. 회원가입 기본 정보와 장소·일정 설정이 함께 쓴다.
export default function PlaceIcon({ home = false, size = 25 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {home ? (
        <>
          <path d="m3 10 9-7 9 7v10H3Z" />
          <path d="M9 20v-7h6v7" />
        </>
      ) : (
        <>
          <rect x="3" y="7" width="18" height="14" rx="2" />
          <path d="M8 7V3h8v4M3 12h18M10 12v3h4v-3" />
        </>
      )}
    </svg>
  );
}
