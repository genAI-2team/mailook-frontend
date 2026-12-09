// 서버는 clo만 주고받는다. 화면의 따뜻한 정도(1~10)로 바꿀 때만 쓴다.
export const cloToLevel = (clo) => Math.min(10, Math.max(1, Math.round(clo / 0.08)));
export const levelToClo = (level) => level * 0.08;

// 몸의 일부만 덮는 옷(액세서리·양말·신발). 한겨울용 머플러·장갑도 clo가 작아 1~2단계로 나오므로
// 따뜻한 정도 막대 대신 계절 용도('일반 / 방한용 / 여름용')로 보여준다. clo는 그대로 저장해 계산에만 쓴다.
const PARTIAL_WARMTH_CATEGORIES = ["ACCESSORY", "SOCKS", "SHOES"];
export const isPartialWarmth = (category) => PARTIAL_WARMTH_CATEGORIES.includes(category);

// 양말·신발·액세서리는 방한용인지에 따라 보온값(clo)이 달라진다(예: 얇은 스타킹 0.02, 기모 타이즈 0.22).
// 사용자가 계절 용도나 종류를 직접 바꾸면 clo도 이 값으로 바꿔, 화면의 '방한용'과 계산에 쓰는 clo가 어긋나지 않게 한다.
// 값은 백엔드 resources/warmth/garment-references.csv의 근거와 같다(괄호 안은 근거 id).
// 보온 근거 RAG도 같은 기준표에서 계절 용도에 맞춰 고르므로, 두 값이 같아야 한다.
// 여름용은 일반과 같은 근거를 쓴다. 기준표에 일반보다 덜 따뜻한 근거가 없어서, 여름용은 추천이 더운 날 고르는 데만 쓴다.
const SEASON_USE_CLO = {
  "양말": { normal: 0.02, winter: 0.10 }, // ptc-ankle-socks / iso-thick-long-socks
  "스타킹/타이즈": { normal: 0.02, winter: 0.22 }, // ptc-panty-hose / team-fleece-lined-tights
  "스니커즈/운동화": { normal: 0.02, winter: 0.04 }, // ptc-shoes-or-sandals / iso-shoes-thick-soled
  "구두/로퍼": { normal: 0.02, winter: 0.04 }, // iso-shoes-thin-soled / kr2007-10
  "부츠": { normal: 0.10, winter: 0.15 }, // ptc-boots / team-lined-boots
  "샌들/슬리퍼": { normal: 0.02, winter: 0.03 }, // ptc-sandals / ptc-slippers
  "모자": { normal: 0.01, winter: 0.02 }, // team-cap / kr2007-42
  "머플러/스카프": { normal: 0.01, winter: 0.03 }, // team-thin-scarf / kr2007-41
  "장갑": { normal: 0.02, winter: 0.05 }, // kr2007-40 / iso-gloves
  "벨트": { normal: 0, winter: 0 }, // team-belt
  "안경/선글라스": { normal: 0, winter: 0 }, // team-glasses
  "시계/주얼리": { normal: 0, winter: 0 }, // team-jewelry
};

// 계절 용도. 백엔드 SeasonUse와 같은 값이다.
export const SEASON_USE = { NORMAL: "NORMAL", WINTER: "WINTER", SUMMER: "SUMMER" };
const SEASON_USE_LABELS = { NORMAL: "일반", WINTER: "방한용", SUMMER: "여름용" };

// 보온이 없어 계절 용도를 고를 필요가 없는 종류
const NO_SEASON_CHOICE = ["벨트", "안경/선글라스", "시계/주얼리"];
export const hasSeasonChoice = (subType) => !NO_SEASON_CHOICE.includes(subType);

// 계절 용도에 맞는 clo. 표에 없는 종류(직접 입력한 종류)면 undefined다.
export function seasonUseClo(subType, seasonUse) {
  const values = SEASON_USE_CLO[subType];
  if (!values) return undefined;
  return seasonUse === SEASON_USE.WINTER ? values.winter : values.normal;
}

// 종류나 계절 용도를 바꿀 때 함께 바꿀 값. 몸 일부만 덮는 옷이 아니거나 표에 없는 종류면 빈 객체다.
export function partialWarmthChanges(category, subType, seasonUse) {
  if (!isPartialWarmth(category)) return {};
  const season = hasSeasonChoice(subType) && SEASON_USE_LABELS[seasonUse] ? seasonUse : SEASON_USE.NORMAL;
  const clo = seasonUseClo(subType, season);
  return clo === undefined ? { seasonUse: season } : { seasonUse: season, clo };
}

// 계절 용도(seasonUse)는 AI가 분류하고 사용자가 고칠 수 있다. 숫자(clo)로는 니트 모자 0.02,
// 울 머플러 0.03처럼 겨울 액세서리끼리도 값이 낮고 비슷해 나눌 수 없어서 따로 둔다.
export function seasonUseLabel(seasonUse) {
  return SEASON_USE_LABELS[seasonUse] ?? "";
}

// 5칸 막대와 10단계 입력이 같은 색을 쓴다. 두 단계가 한 칸이다.
export const WARMTH_COLORS = ["#3B82F6", "#14B8A6", "#F59E0B", "#F97316", "#DC2626"];
export const WARMTH_EMPTY = "#E3E5E8";

export function warmthColor(level) {
  const step = Math.max(1, Math.min(10, Number(level) || 1));
  return WARMTH_COLORS[Math.ceil(step / 2) - 1];
}
