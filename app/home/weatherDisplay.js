export function skyLabel(weather) {
  if (!weather) return "날씨 정보 없음";
  const precipitation = { 1: "비", 2: "비/눈", 3: "눈", 4: "소나기", 5: "빗방울", 6: "빗방울/눈날림", 7: "눈날림" };
  return precipitation[weather.precipitationType]
    || ({ 1: "맑음", 3: "구름많음", 4: "흐림" })[weather.sky] || "하늘 상태 정보 없음";
}

export function weatherNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? String(Math.round(value * 10) / 10) : "—";
}

export function placeWeather(moments, placeId, targetTime) {
  if (placeId == null) return undefined;
  const matches = moments.filter((moment) => String(moment.placeId) === String(placeId));
  const minutes = (value) => {
    const [hour, minute] = (value || "").split(":").map(Number);
    return Number.isFinite(hour) && Number.isFinite(minute) ? hour * 60 + minute : null;
  };
  const target = minutes(targetTime);
  const distance = (moment) => target == null || minutes(moment.time) == null ? Infinity : Math.abs(minutes(moment.time) - target);
  return matches.sort((a, b) => distance(a) - distance(b))[0];
}
