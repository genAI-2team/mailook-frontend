import api from "./client";

// 기본 설정을 부른다. 줄이 없거나 본문이 비어 있으면 null.
export async function getUserSetting() {
  const saved = await api.get("/api/users/me/settings");
  if (!saved || typeof saved !== "object" || saved.warmthStyle == null) return null;
  return saved;
}

// 가입 중 내 성향에서 기본 설정을 저장한다.
export async function createUserSetting(setting) {
  return api.post("/api/users/me/settings", setting);
}

// 내 성향의 기본 설정 수정. 보온 방식, 추위·더위 답, 가진 내의를 통째로 보낸다.
// 추위·더위 답이 바뀌면 서버가 그 보정을 새 출발점(±4° 또는 0°)으로 되돌린다.
// 요약 중이면 409(PREFERENCE_SUMMARIZING)이고 아무것도 바뀌지 않는다.
export async function updateUserSetting(setting) {
  return api.put("/api/users/me/settings", setting);
}

// 오늘 몸 상태만 바꾼다. unwellAskedOn은 다시 물어본 날(YYYY-MM-DD).
export async function updateUnwell({ unwell, unwellAskedOn }) {
  return api.patch("/api/users/me/unwell", { unwell, unwellAskedOn });
}
