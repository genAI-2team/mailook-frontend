// 서버는 clo만 주고받는다. 화면의 따뜻한 정도(1~10)로 바꿀 때만 쓴다.
export const cloToLevel = (clo) => Math.min(10, Math.max(1, Math.round(clo / 0.08)));
export const levelToClo = (level) => level * 0.08;

// 몸의 일부만 덮는 옷(액세서리·양말·신발). 한겨울용 머플러·장갑도 clo가 작아 1~2단계로 나오므로
// 따뜻한 정도 막대 대신 '방한용 / 일반'으로 보여준다. clo는 그대로 저장해 계산에만 쓴다.
const PARTIAL_WARMTH_CATEGORIES = ["ACCESSORY", "SOCKS", "SHOES"];
export const isPartialWarmth = (category) => PARTIAL_WARMTH_CATEGORIES.includes(category);

// 방한용 여부(winterItem)는 AI가 분류하고 사용자가 고칠 수 있다. 숫자(clo)로는 니트 모자 0.02,
// 울 머플러 0.03처럼 겨울 액세서리끼리도 값이 낮고 비슷해 나눌 수 없어서 따로 둔다.
export function winterItemLabel(winterItem) {
  if (winterItem == null) return "";
  return winterItem ? "방한용" : "일반";
}

// 5칸 막대와 10단계 입력이 같은 색을 쓴다. 두 단계가 한 칸이다.
export const WARMTH_COLORS = ["#3B82F6", "#14B8A6", "#F59E0B", "#F97316", "#DC2626"];
export const WARMTH_EMPTY = "#E3E5E8";

export function warmthColor(level) {
  const step = Math.max(1, Math.min(10, Number(level) || 1));
  return WARMTH_COLORS[Math.ceil(step / 2) - 1];
}
