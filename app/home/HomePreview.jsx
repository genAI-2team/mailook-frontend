"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip, Toggle, Tag } from "@/components/common";
import s from "./Home.module.css";
import RecommendationPanel from "./RecommendationPanel";
import TodayRouteModal from "./TodayRouteModal";
import useHomePlaces from "./useHomePlaces";
import useHomeWeather from "./useHomeWeather";
import { placeWeather, skyLabel, weatherNumber } from "./weatherDisplay";
import { getUserSetting, updateUnwell } from "@/api/userSetting";



// 추천에 필요한 '상황'
const SITUATIONS = [
  { label: "실내 위주", code: "INDOOR" },
  { label: "야외 활동", code: "OUTDOOR" },
  { label: "이동 많음", code: "MOVING" },
  { label: "격식 있는 자리", code: "FORMAL" },
];

// 핏 확인하기
function DraftButton({ children, variant = "secondary", onClick }) {
  return <Button variant={variant} onClick={onClick}>{children}</Button>;
}


function LocationIcon() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
}


function WeatherCard({ index, places, moments, status }) {
  const place = places[index];
  const name = place?.name || (index === 0 ? "집 미등록" : "오늘 목적지 없음");
  const otherName = (places[index + 1] || places[0])?.name || (index === 0 ? "오늘 목적지 없음" : "집 미등록");
  const time = (index === 0 ? place?.departTime : place?.leaveTime || place?.arriveTime)?.slice(0, 5) || "시간 미설정";
  const weather = placeWeather(moments, place?.placeId, time);
  return <div className={s.weatherCard}><div>
    <div className={s.weatherHeading}><span className={s.badge}>{index === 0 ? "출발 예보" : "귀가 예보"}</span><span>{weather?.time || time} · {name} → {otherName}</span></div>
    <p className={s.location}><LocationIcon />{name}{place && " 근처"} · {place?.address || "주소 정보 없음"}</p>
    <p className={s.detail}>{status === "loading" ? "날씨 불러오는 중…" : skyLabel(weather)} · 기온 {weatherNumber(weather?.temperature)}° · 풍속 {weatherNumber(weather?.windSpeed)}m/s</p>
  </div><div className={s.temperature}><strong>체감 {weatherNumber(weather?.feelsLike)}°</strong></div></div>;
}




export default function HomePreview({ dateLabel, dateTime }) {
  const router = useRouter();
  const [situation, setSituation] = useState(null);
  const [unwell, setUnwell] = useState(false);
  const [unwellRequest, setUnwellRequest] = useState({ status: "loading", message: "" });
  const [unwellLoadAttempt, setUnwellLoadAttempt] = useState(0);
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [todayPlaceIds, setTodayPlaceIds] = useState(undefined);
  const [recommendationRevision, setRecommendationRevision] = useState(0);
  const [routeRequest, setRouteRequest] = useState({ pending: false, message: "" });
  const { home, destinations, error: placesError } = useHomePlaces(todayPlaceIds, recommendationRevision, dateTime);
  const routePlaces = [home, ...destinations];
  const weather = useHomeWeather(dateTime, recommendationRevision, destinations.map((place) => place.placeId));

  useEffect(() => {
    let active = true;
    getUserSetting()
      .then((setting) => {
        if (!active) return;
        if (!setting) {
          setUnwellRequest({ status: "error", message: "기본 설정을 찾지 못했어요. 내 성향에서 설정을 확인해 주세요." });
          return;
        }
        setUnwell(Boolean(setting.unwell));
        setUnwellRequest({ status: "ready", message: "" });
      })
      .catch(() => {
        if (active) setUnwellRequest({ status: "error", message: "몸 상태를 불러오지 못했어요. 다시 시도해 주세요." });
      });
    return () => { active = false; };
  }, [unwellLoadAttempt]);

  async function handleUnwellChange(nextUnwell) {
    if (unwellRequest.status !== "ready") return;
    const previousUnwell = unwell;
    setUnwell(nextUnwell);
    setUnwellRequest({ status: "saving", message: "" });
    try {
      const setting = await updateUnwell({ unwell: nextUnwell, unwellAskedOn: dateTime });
      setUnwell(setting.unwell);
      setUnwellRequest({ status: "ready", message: "" });
    } catch {
      setUnwell(previousUnwell);
      setUnwellRequest({ status: "ready", message: "몸 상태를 저장하지 못했어요. 다시 시도해 주세요." });
    }
  }

  const unwellNotice = unwellRequest.status === "loading" ? "몸 상태를 불러오고 있어요."
    : unwellRequest.status === "saving" ? "몸 상태를 저장하고 있어요." : unwellRequest.message;


  return <main className={s.main}>

    <section className={s.header} aria-labelledby="today-outfit-title"><div>
      <time dateTime={dateTime} className={s.date}>{dateLabel}</time>
      <div className={s.titleRow}><h1 id="today-outfit-title">오늘의 옷차림</h1>
      </div></div><div className={s.feedback}><span>입고 나갔다 왔다면</span><DraftButton variant="primary" onClick={() => router.push("/feedback")}>피드백 남기기</DraftButton></div>
    </section>


    <div className={s.weatherScroll}><section className={s.weatherRow} aria-label="날씨 정보">{routePlaces.map((place, index) => <div className={s.weatherStop} key={place?.placeId || "home"}>{index > 0 && <span aria-hidden="true" className={s.arrow}>→</span>}<WeatherCard index={index} places={routePlaces} moments={weather.moments} status={weather.status} /></div>)}<div className={s.summary}><strong>오늘 날씨 요약</strong><div className={s.tags}><Tag>{"{바람 강함}"}</Tag><Tag>{"{일교차 큼}"}</Tag></div><DraftButton variant="text" onClick={() => { if (!routeRequest.pending) setRouteModalOpen(true); }}>오늘 동선 바꾸기</DraftButton></div></section></div>
    <div className={s.route}><strong>{"{위치 및 동선}"}</strong><span>· 시점마다 날씨를 보고, 가장 추운 때와 가장 따뜻한 때를 위에 보여줘요</span></div>
    {weather.status === "error" && <p className={s.note} role="alert">날씨를 불러오지 못했어요. <Button variant="text" onClick={weather.retry}>다시 시도</Button></p>}
    {placesError && <p className={s.note} role="alert">장소 정보를 불러오지 못했어요.</p>}
    {routeRequest.pending && <p className={s.note} role="status">바뀐 동선으로 추천을 만들고 있어요.</p>}
    {routeRequest.message && <p className={s.note} role="alert">{routeRequest.message}</p>}
    <div className={s.columns}><RecommendationPanel key={recommendationRevision} todayPlaceIds={todayPlaceIds} situation={situation} unwell={unwell} settingsReady={unwellRequest.status === "ready"} /><div><section aria-labelledby="situation-title"><h2 id="situation-title">오늘 상황</h2>
      <div className={s.chips}>{SITUATIONS.map(({ label, code }) => <Chip key={code} selected={situation === code} showCheck onClick={() => setSituation((previous) => previous === code ? null : code)}>{label}</Chip>)}</div>
      <p className={s.note}>기본값은 오늘 가는 장소의 실내/야외 설정으로 정해요.</p>
      <div className={s.health}><Toggle label="오늘은 몸이 안 좋아요" description={<>옵션을 켜면 오늘만 한 단계 따뜻하게 추천하고, 학습에서 제외해요.<br />끝 때까지 유지하고 다음 날 아침에 한 번 더 물어볼게요.</>} checked={unwell} onChange={handleUnwellChange} disabled={unwellRequest.status !== "ready"} />
        {unwellNotice && <p className={s.note} role={unwellRequest.message ? "alert" : "status"}>{unwellNotice}</p>}
        {unwellRequest.status === "error" && <Button variant="text" onClick={() => {
          setUnwellRequest({ status: "loading", message: "" });
          setUnwellLoadAttempt((attempt) => attempt + 1);
        }}>몸 상태 다시 불러오기</Button>}
      </div>
    </section></div></div>
    {routeModalOpen && <TodayRouteModal todayPlaceIds={todayPlaceIds} situation={situation} unwell={unwell} settingsReady={unwellRequest.status === "ready"} onClose={() => setRouteModalOpen(false)} onRecommended={async (ids, recommendationRequest) => {
      setRouteModalOpen(false);
      setRouteRequest({ pending: true, message: "" });
      try {
        await recommendationRequest;
        setTodayPlaceIds(ids);
        setRecommendationRevision((value) => value + 1);
        setRouteRequest({ pending: false, message: "" });
      } catch (error) {
        setRouteRequest({ pending: false, message: error.response?.data?.message || "추천을 만들지 못했어요. 다시 시도해 주세요." });
      }
    }} />}
  </main>;
}
