import api from "./client";

// 내 성향. summarizing은 컬럼이 아니고, 지금 요약을 도는 중인지만 알려 준다.
export async function getPreference() {
  return api.get("/api/preferences/me");
}

// AI가 정리한 성향 문장. 거절한 문장도 rejected로 함께 온다.
export async function getTraits() {
  const traits = await api.get("/api/preferences/me/traits");
  return Array.isArray(traits) ? traits : [];
}

// 최근 바뀐 점. 서버가 최신 3건만 돌려준다.
export async function getHistories() {
  const histories = await api.get("/api/preferences/me/histories");
  return Array.isArray(histories) ? histories : [];
}

// 내 성향 직접 고치기의 저장 한 번. 바꾼 숫자와 문장 거절만 보낸다.
// body: { coldOffset?, heatOffset?, windSensitivity?, humidSensitivity?, sunSensitivity?, traits?: [{ preferenceTraitId, rejected }] }
// 요약 중이면 409(PREFERENCE_SUMMARIZING)이고 아무것도 바뀌지 않는다.
export async function updatePreference(body) {
  return api.patch("/api/preferences/me", body);
}
