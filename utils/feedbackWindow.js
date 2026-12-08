// 지난 날짜 피드백을 받는 기간. 오늘을 포함해 최근 3일(오늘, 어제, 그제)의 착용 기록에 피드백할 수 있다.
// 홈의 피드백은 오늘 기록만 보고, 지난 날짜는 착용 기록 화면에서만 들어온다.
// 너무 오래된 날을 갑자기 평가하면 기억이 흐려지고, 추천 없이 직접 고른 날은 그날 예보가 없어 저장이 실패할 수 있다.
export const FEEDBACK_WINDOW_DAYS = 3;

// 이 기기 시각 기준 YYYY-MM-DD
export function dateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// wornDate(YYYY-MM-DD)가 피드백 받는 기간 안이면 true
export function isFeedbackOpen(wornDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(wornDate ?? "")) return false;
  const oldest = new Date();
  oldest.setDate(oldest.getDate() - (FEEDBACK_WINDOW_DAYS - 1));
  return wornDate >= dateKey(oldest) && wornDate <= dateKey();
}
