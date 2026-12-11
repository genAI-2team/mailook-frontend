// 기존에 발급받은 로그인 상태를 유지하도록 저장 키의 값은 변경하지 않는다.
export const ACCESS_TOKEN_KEY = "mailook_access_token";

// 기본 설정. 상수 값은 서버 ENUM 이름과 같다.
export const WARMTH_STYLE = {
  INNER_LAYER: "INNER_LAYER",
  OUTER_LAYER: "OUTER_LAYER",
  ANY: "ANY",
};

export const INNER_OWNERSHIP = {
  NONE: "NONE",
  THIN: "THIN",
  THICK: "THICK",
  BOTH: "BOTH",
};

export const SENSITIVITY = {
  LESS: "LESS",
  NORMAL: "NORMAL",
  MORE: "MORE",
};

export const CLOTHES_CATEGORY = {
  OUTER: "OUTER",
  TOP: "TOP",
  BOTTOM: "BOTTOM",
  ONE_PIECE: "ONE_PIECE",
  SHOES: "SHOES",
  SOCKS: "SOCKS",
  ACCESSORY: "ACCESSORY",
  CARRY_ITEM: "CARRY_ITEM",
};

export const CLOTHES_CATEGORIES = {
  [CLOTHES_CATEGORY.OUTER]: { label: "아우터", types: ["재킷/블레이저", "코트", "패딩/다운", "가디건", "집업/바람막이"] },
  [CLOTHES_CATEGORY.TOP]: { label: "상의", types: ["티셔츠", "맨투맨/후드티", "셔츠/블라우스", "니트/스웨터", "베스트/조끼"] },
  [CLOTHES_CATEGORY.BOTTOM]: { label: "하의", types: ["청바지/데님팬츠", "슬랙스/정장바지", "면바지/캐주얼팬츠", "트레이닝/조거팬츠", "레깅스", "반바지", "스커트/치마", "멜빵바지/오버롤"] },
  [CLOTHES_CATEGORY.ONE_PIECE]: { label: "원피스/세트", types: ["원피스/드레스", "점프수트"] },
  [CLOTHES_CATEGORY.SHOES]: { label: "신발", types: ["스니커즈/운동화", "구두/로퍼", "부츠", "샌들/슬리퍼"] },
  [CLOTHES_CATEGORY.SOCKS]: { label: "양말/레그웨어", types: ["양말", "스타킹/타이즈"] },
  [CLOTHES_CATEGORY.ACCESSORY]: { label: "액세서리", types: ["모자", "머플러/스카프", "벨트", "안경/선글라스", "시계/주얼리", "장갑"] },
  [CLOTHES_CATEGORY.CARRY_ITEM]: { label: "소지품", types: [] },
};

export const MATERIAL_LABELS = {
  COTTON_JERSEY: "면 저지",
  DENIM: "데님",
  KNIT_WOOL: "니트·울",
  PADDED: "패딩·다운",
  LEATHER_SUEDE: "가죽·스웨이드",
  FLEECE_FUR: "플리스·퍼",
  CORDUROY_VELVET: "코듀로이·벨벳",
  LINEN: "린넨",
  WOVEN_NYLON: "나일론",
  CHIFFON_LACE: "시폰·레이스",
  TWEED: "트위드",
  CANVAS: "캔버스",
  MESH: "메쉬",
  RUBBER: "러버",
  METAL: "메탈",
  PLASTIC: "플라스틱",
  ETC: "기타",
};

export const MATERIAL_GROUPS = [
  { label: "옷감", values: ["COTTON_JERSEY", "DENIM", "KNIT_WOOL", "PADDED", "LEATHER_SUEDE", "FLEECE_FUR", "CORDUROY_VELVET", "LINEN", "WOVEN_NYLON", "CHIFFON_LACE", "TWEED", "ETC"] },
  { label: "신발·잡화(캔버스·메쉬·러버·메탈·플라스틱)", values: ["CANVAS", "MESH", "RUBBER", "METAL", "PLASTIC"] },
];

export const STORAGE_STATUS = {
  AVAILABLE: "AVAILABLE",
  STORED: "STORED",
};

export const STORAGE_STATUS_LABELS = {
  [STORAGE_STATUS.AVAILABLE]: "바로 꺼낼 수 있음",
  [STORAGE_STATUS.STORED]: "보관 중",
};

export const DEFAULT_CATEGORY = CLOTHES_CATEGORY.TOP;
export const DEFAULT_MATERIAL = "ETC";
export const DEFAULT_STORAGE_STATUS = STORAGE_STATUS.AVAILABLE;

export const WEAR_FEEDBACK_LABELS = {
  WARMER: "더 따뜻하게",
  KEEP: "이대로 좋아요",
  LIGHTER: "더 가볍게",
  NONE: "피드백 없음",
};

// 오늘 상황. 백엔드 Situation ENUM과 같은 값을 사용한다.
export const SITUATION = {
  INDOOR: "INDOOR",
  OUTDOOR: "OUTDOOR",
  MOVING: "MOVING",
  FORMAL: "FORMAL",
};

export const SITUATION_OPTIONS = [
  { value: SITUATION.INDOOR, label: "실내 위주" },
  { value: SITUATION.OUTDOOR, label: "야외 활동" },
  { value: SITUATION.MOVING, label: "이동 많음" },
  { value: SITUATION.FORMAL, label: "격식 있는 자리" },
];

// [신규 — 2026-11-27] 장소 입력 공통 상수. 백엔드 enum의 이름과 동일하게 사용한다.
export const PLACE_TYPE = { HOME: "HOME", ACTIVITY: "ACTIVITY" };
export const PLACE_ENVIRONMENT = { INDOOR: "INDOOR", OUTDOOR: "OUTDOOR", MIXED: "MIXED" };
export const INDOOR_TEMP = { HOT: "HOT", NORMAL: "NORMAL", COLD: "COLD" };
export const PLACE_DAYS = [["MON", "월"], ["TUE", "화"], ["WED", "수"], ["THU", "목"], ["FRI", "금"], ["SAT", "토"], ["SUN", "일"]];
export const PLACE_ENVIRONMENTS = [[PLACE_ENVIRONMENT.INDOOR, "실내"], [PLACE_ENVIRONMENT.OUTDOOR, "야외"], [PLACE_ENVIRONMENT.MIXED, "둘 다"]];
export const PLACE_INDOOR_TEMPS = [[INDOOR_TEMP.HOT, "더운 편"], [INDOOR_TEMP.NORMAL, "보통"], [INDOOR_TEMP.COLD, "추운 편"]];

// [신규 — 2026-11-27] 회원가입 화면의 공통 입력 제한과 단계 표시.
export const SIGNUP_LIMITS = { EMAIL: 50, PASSWORD: 20, NICKNAME: 50 };
export const SIGNUP_STEPS = [
  { id: "account", label: "1 계정" },
  { id: "info", label: "2 기본 정보" },
  { id: "preference", label: "3 내 체질" },
];
export const OccasionTag = {
  HOME: "홈웨어",
  OUTING: "외출복",
  WORK: "출근용",
  SPORTS: "운동복",
  FORMAL: "격식 있는 자리",
};

// 피드백. 값은 서버 ENUM 이름과 같다.
export const PREFERENCE_CHOICE = {
  WARMER: "WARMER",
  KEEP: "KEEP",
  LIGHTER: "LIGHTER",
};

export const SENSATION = {
  COLD: "COLD",
  CHILLY: "CHILLY",
  OK: "OK",
  HOT: "HOT",
};

export const BODY_PART = {
  NECK: "NECK",
  BODY: "BODY",
  HAND: "HAND",
  LEG: "LEG",
  FOOT: "FOOT",
};

export const WEATHER_FACTOR = {
  WIND: "WIND",
  HUMID: "HUMID",
  SUN: "SUN",
  RAIN_SNOW: "RAIN_SNOW",
};

export const DAY_CONTEXT = {
  MOSTLY_INDOOR: "MOSTLY_INDOOR",
  SHORT_OUTDOOR: "SHORT_OUTDOOR",
  LONG_OUTDOOR: "LONG_OUTDOOR",
  ACTIVE: "ACTIVE",
  INDOOR_HOT: "INDOOR_HOT",
  INDOOR_COLD: "INDOOR_COLD",
};

// 오늘 안 나갔어요. 서버에 남기지 않고 이 브라우저의 날짜만 적는다.
export const FEEDBACK_SKIPPED_ON_KEY = "mailook_feedback_skipped_on";

// 옷 상황 태그. 값은 서버 ENUM 이름과 같다. 하나도 없으면 일상이다.
export const OCCASION_TAG = {
  // [2026-12-11] 집에서 입는 옷. 이 태그 하나뿐이면 추천하지 않는다.
  HOME: "HOME",
  OUTING: "OUTING",
  WORK: "WORK",
  SPORTS: "SPORTS",
  FORMAL: "FORMAL",
};

export const OCCASION_TAG_OPTIONS = [
  { value: OCCASION_TAG.HOME, label: "집" },
  { value: OCCASION_TAG.OUTING, label: "외출" },
  { value: OCCASION_TAG.WORK, label: "출근" },
  { value: OCCASION_TAG.SPORTS, label: "운동" },
  { value: OCCASION_TAG.FORMAL, label: "격식" },
];
