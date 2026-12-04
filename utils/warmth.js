// 서버는 clo만 주고받는다. 화면의 따뜻한 정도(1~10)로 바꿀 때만 쓴다.
export const cloToLevel = (clo) => Math.min(10, Math.max(1, Math.round(clo / 0.08)));
export const levelToClo = (level) => level * 0.08;

// 5칸 막대와 10단계 입력이 같은 색을 쓴다. 두 단계가 한 칸이다.
export const WARMTH_COLORS = ["#3B82F6", "#14B8A6", "#F59E0B", "#F97316", "#DC2626"];
export const WARMTH_EMPTY = "#E3E5E8";

export function warmthColor(level) {
  const step = Math.max(1, Math.min(10, Number(level) || 1));
  return WARMTH_COLORS[Math.ceil(step / 2) - 1];
}
