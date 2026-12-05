import api from "./client";

// 그날 바깥 시점별 예보와 기준 시점(GET /api/weather/today). date는 YYYY-MM-DD, 없으면 서버가 오늘로 본다.
// 홈과 피드백 화면이 같이 쓴다. 피드백 화면은 착용한 날짜를 넘긴다.
// 각 항목: { seq, moment, time, placeId, placeName, feelsLike, temperature, windSpeed, humidity, sky, precipitationType, deciding }
export async function getTodayWeather(date, signal) {
  const moments = await api.get("/api/weather/today", { params: date ? { date } : undefined, signal });
  return Array.isArray(moments) ? moments : [];
}
