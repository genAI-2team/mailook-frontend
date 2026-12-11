import api from "./client";
import { PLACE_TYPE } from "@/constants";

const options = { baseURL: "" };
// API 계약: JWT로 본인 places만 조회하고, 각 장소에 user_id와 활성 schedules를 포함한다.
// 프론트 필터는 표시 범위를 확인하기 위한 것으로 서버의 권한 검사를 대신하지 않는다.
function myPlaces(response, userId) {
  const rows = Array.isArray(response) ? response : response?.places;
  if (!Array.isArray(rows)) throw new Error("장소 목록 응답 형식을 확인해 주세요.");
  const mine = rows.map((place) => ({
    ...place,
    placeId: place.placeId ?? place.place_id,
    userId: place.userId ?? place.user_id,
    placeType: place.placeType ?? place.place_type,
    departTime: place.departTime ?? place.depart_time,
    arriveTime: place.arriveTime ?? place.arrive_time,
    leaveTime: place.leaveTime ?? place.leave_time,
    indoorTemp: place.indoorTemp ?? place.indoor_temp,
    deletedAt: place.deletedAt ?? place.deleted_at,
    days: place.days ?? (place.schedules ?? [])
      .filter((schedule) => !(schedule.deletedAt ?? schedule.deleted_at))
      .map((schedule) => schedule.dayOfWeek ?? schedule.day_of_week),
  })).filter((place) => String(place.userId) === String(userId) && !place.deletedAt)
    .sort((a, b) => Number(b.placeType === PLACE_TYPE.HOME) - Number(a.placeType === PLACE_TYPE.HOME));
  // [2026-12-11] 장소를 받았는데 전부 다른 사용자 것이면 '장소 없음'이 아니라 오류다.
  // 다른 탭에서 계정을 바꿔 토큰만 바뀐 경우 등. 빈 목록으로 돌려주면 홈이 집 없음으로 보고 장소 설정으로 보낸다.
  if (rows.length > 0 && !rows.some((place) => String(place.userId ?? place.user_id) === String(userId))) {
    throw new Error("다른 계정의 장소 목록을 받았어요. 다시 로그인해 주세요.");
  }
  return mine;
}

export async function getMyPlaces({ userId, signal }) {
  return myPlaces(await api.get("/api/places", { ...options, signal }), userId);
}
export async function saveMyPlace(placeId, payload, userId) {
  const response = await (placeId == null
  ? api.post("/api/places", payload, options)
  : api.put(`/api/places/${placeId}`, payload, options));
  return myPlaces(response, userId);
}
export const deleteMyPlace = (placeId) => api.delete(`/api/places/${placeId}`, options);
