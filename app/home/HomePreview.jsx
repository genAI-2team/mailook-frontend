"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip, Toggle, Tag } from "@/components/common";
import s from "./Home.module.css";
import RecommendationPanel from "./RecommendationPanel";
import BringItems from "./BringItems";
import TodayRouteModal from "./TodayRouteModal";
import useHomePlaces from "./useHomePlaces";
import useHomeWeather from "./useHomeWeather";
import { skyLabel, weatherNumber } from "./weatherDisplay";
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


function WeatherCard({ place, weather, label, status }) {
  const name = weather?.placeName || place?.name || "장소 정보 없음";
  return <div className={s.weatherCard}><div>
    <div className={s.weatherHeading}><span className={s.badge}>{label}</span><span>{weather?.time || "시간 정보 없음"} · {name}</span></div>
    <p className={s.location}><LocationIcon />{name}{place && " 근처"} · {place?.address || "주소 정보 없음"}</p>
    <p className={s.detail}>{status === "loading" ? "날씨 불러오는 중…" : skyLabel(weather)} · 기온 {weatherNumber(weather?.temperature)}° · 풍속 {weatherNumber(weather?.windSpeed)}m/s</p>
  </div><div className={s.temperature}><strong>체감 {weatherNumber(weather?.feelsLike)}°</strong></div></div>;
}




export default function HomePreview({ dateLabel, dateTime }) {
  const router = useRouter();
  const [situation, setSituation] = useState(null);
  const [bringRecommendation, setBringRecommendation] = useState(null);
  const [unwell, setUnwell] = useState(false);
  const [unwellRequest, setUnwellRequest] = useState({ status: "loading", message: "" });
  const [unwellLoadAttempt, setUnwellLoadAttempt] = useState(0);
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [routeChanged, setRouteChanged] = useState(false);
  const [todayPlaceIds, setTodayPlaceIds] = useState(undefined);
  const [recommendationRevision, setRecommendationRevision] = useState(0);
  const [routeRequest, setRouteRequest] = useState({ pending: false, message: "" });
  const { home, destinations, error: placesError } = useHomePlaces(todayPlaceIds, recommendationRevision, dateTime);
  const weather = useHomeWeather(dateTime, recommendationRevision, destinations.map((place) => place.placeId));
  const peakPlace = destinations.find((place) => String(place.placeId) === String(weather.summary?.peak?.placeId));
  const seasonLabel = weather.summary?.season === "COLD" ? "추운 날" : weather.summary?.season === "HOT" ? "더운 날" : null;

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


    <div className={s.weatherScroll}><section className={s.weatherRow} aria-label="날씨 정보">
      <div className={s.weatherStop}><WeatherCard place={home} weather={weather.summary?.home} label={weather.summary?.home?.moment === "DAYTIME" ? "낮 예보" : "출발 예보"} status={weather.status} /></div>
      {weather.summary?.peak && <div className={s.weatherStop}><span aria-hidden="true" className={s.arrow}>→</span><WeatherCard place={peakPlace} weather={weather.summary.peak} label={weather.summary.season === "COLD" ? "가장 추운 때" : "가장 더운 때"} status={weather.status} /></div>}
      <div className={s.summary}><strong>오늘 날씨 요약</strong><div className={s.tags}>{seasonLabel && <Tag>{seasonLabel}</Tag>}</div><DraftButton variant="text" onClick={() => { if (!routeRequest.pending) setRouteModalOpen(true); }}>오늘 동선 바꾸기</DraftButton></div>
    </section></div>
    <div className={s.route}><strong>위치 및 동선</strong><span>· 집 출발 날씨와 활동 장소에서 가장 추운 때 또는 가장 더운 때를 보여줘요</span></div>
    {weather.status === "error" && <p className={s.note} role="alert">날씨를 불러오지 못했어요. <Button variant="text" onClick={weather.retry}>다시 시도</Button></p>}
    {placesError && <p className={s.note} role="alert">장소 정보를 불러오지 못했어요.</p>}
    {routeRequest.pending && <p className={s.note} role="status">바뀐 동선으로 추천을 만들고 있어요.</p>}
    {routeRequest.message && <p className={s.note} role="alert">{routeRequest.message}</p>}
    <div className={s.columns}><RecommendationPanel routePending={routeRequest.pending} onRecommendationChange={setBringRecommendation} routeChanged={routeChanged} onChangesApplied={() => setRouteChanged(false)} key={recommendationRevision} todayPlaceIds={todayPlaceIds ?? destinations.map((place) => place.placeId)} situation={situation} unwell={unwell} settingsReady={unwellRequest.status === "ready"} /><div><section aria-labelledby="situation-title"><h2 id="situation-title">오늘 상황</h2>
      <div className={s.chips}>{SITUATIONS.map(({ label, code }) => <Chip key={code} selected={situation === code} showCheck onClick={() => setSituation((previous) => previous === code ? null : code)}>{label}</Chip>)}</div>
      <p className={s.note}>기본값은 오늘 가는 장소의 실내/야외 설정으로 정해요.</p>
      <div className={s.health}><Toggle label="오늘은 몸이 안 좋아요" description={<>옵션을 켜면 오늘만 한 단계 따뜻하게 추천하고, 학습에서 제외해요.<br />끝 때까지 유지하고 다음 날 아침에 한 번 더 물어볼게요.</>} checked={unwell} onChange={handleUnwellChange} disabled={unwellRequest.status !== "ready"} />
        {unwellNotice && <p className={s.note} role={unwellRequest.message ? "alert" : "status"}>{unwellNotice}</p>}
        {unwellRequest.status === "error" && <Button variant="text" onClick={() => {
          setUnwellRequest({ status: "loading", message: "" });
          setUnwellLoadAttempt((attempt) => attempt + 1);
        }}>몸 상태 다시 불러오기</Button>}
      </div>
    </section><BringItems recommendation={bringRecommendation} /></div></div>
    {routeModalOpen && <TodayRouteModal todayPlaceIds={todayPlaceIds} situation={situation} unwell={unwell} settingsReady={unwellRequest.status === "ready"} onClose={() => setRouteModalOpen(false)} onRecommended={async (ids, recommendationRequest) => {
      setRouteChanged(true);
      setRouteModalOpen(false);
      setRouteRequest({ pending: true, message: "" });
      try {
        await recommendationRequest;
        setRouteChanged(false);
        setTodayPlaceIds(ids);
        setRecommendationRevision((value) => value + 1);
        setRouteRequest({ pending: false, message: "" });
      } catch (error) {
        setRouteRequest({ pending: false, message: error.response?.data?.message || "추천을 만들지 못했어요. 다시 시도해 주세요." });
      }
    }} />}
  </main>;
}
