"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertBox, Button, Chip, Loading, Toggle, Tag } from "@/components/common";
import s from "./Home.module.css";
import { RECOMMEND_STEPS } from "./loadingSteps";
import RecommendationPanel from "./RecommendationPanel";
import BringItems from "./BringItems";
import TodayRouteModal from "./TodayRouteModal";
import useHomePlaces from "./useHomePlaces";
import useHomeWeather from "./useHomeWeather";
import { skyLabel, weatherNumber } from "./weatherDisplay";
import { getUserSetting, updateUnwell } from "@/api/userSetting";
import { getPreference } from "@/api/preference";
import { SITUATION_OPTIONS } from "@/constants";
import WeatherIcon, {toWeatherIconType} from "@/components/weather/WeatherIcon";
import { useAuth } from "@/app/context/AuthContext";




// 핏 확인하기
function DraftButton({ children, variant = "secondary", onClick, disabled = false }) {
  if (variant === "text") return <Button variant="text" size="sm" pad="none" onClick={onClick} disabled={disabled}>{children}</Button>;
  return <Button variant={variant} onClick={onClick} disabled={disabled}>{children}</Button>;
}

// 백엔드 WeatherCondition 이름 → 태그 문구. 강풍은 기상청 강풍주의보(14m/s 이상), 바람 강함은 9m/s 이상.
const CONDITION_LABELS = {
  BIG_TEMPERATURE_RANGE: "일교차 큼",
  STRONG_WIND: "바람 강함",
  GALE: "강풍",
};

// 주소는 구·군까지만 보여 준다(예: "서울 종로구 사직동" → "서울 종로구"). 구·군이 없으면 시까지(세종처럼 첫 단어가 시면 그 단어만), 그것도 없으면 앞의 두 단어.
function shortAddress(address) {
  const words = (address || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const district = words.findIndex((word, index) => index > 0 && /[구군]$/.test(word));
  if (district >= 0) return words.slice(0, district + 1).join(" ");
  const city = words.findIndex((word, index) => index > 0 && /시$/.test(word));
  if (city >= 0) return words.slice(0, city + 1).join(" ");
  return /시$/.test(words[0]) ? words[0] : words.slice(0, 2).join(" ");
}


function LocationIcon() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
}


function WeatherCard({ place, weather, label, tone = "default" }) {
  const name = weather?.placeName || place?.name || "장소 정보 없음";
  return <div className={s.weatherCard}><div>
    <div className={s.weatherHeading}><Tag tone={tone}>{label}</Tag><span>{weather?.time || "시간 정보 없음"} · {name}</span></div>
    <p className={s.location}><LocationIcon />{name} · {shortAddress(place?.address) || "주소 정보 없음"}</p>
    <p className={s.detail}>{skyLabel(weather)} · 기온 {weatherNumber(weather?.temperature)}° · 풍속 {weatherNumber(weather?.windSpeed)}m/s</p>
  
  </div><div className={s.temperature}><WeatherIcon
type={toWeatherIconType(weather?.sky, weather?.precipitationType)}
      size={32}/><strong>체감 {weatherNumber(weather?.feelsLike)}°</strong></div></div>;
}




export default function HomePreview({ dateLabel, dateTime }) {
  const router = useRouter();
  const [situation, setSituation] = useState(null);
  const [bringRecommendation, setBringRecommendation] = useState(null);
  const [unwell, setUnwell] = useState(false);
  // [2026-12-16] 오늘 입은 조합을 저장하면 오늘 상황·몸 상태를 바꿀 수 없게 잠근다.
  const [wearLocked, setWearLocked] = useState(false);
  const [unwellRequest, setUnwellRequest] = useState({ status: "loading", message: "" });
  const [unwellLoadAttempt, setUnwellLoadAttempt] = useState(0);
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [routeChanged, setRouteChanged] = useState(false);
  const [todayPlaceIds, setTodayPlaceIds] = useState(undefined);
  const [recommendationRevision, setRecommendationRevision] = useState(0);
  const [routeRequest, setRouteRequest] = useState({ pending: false, message: "" });
  const { home, destinations, error: placesError, loaded: placesLoaded } = useHomePlaces(todayPlaceIds, recommendationRevision, dateTime);
  const weather = useHomeWeather(dateTime, recommendationRevision, destinations.map((place) => place.placeId));
  const peakPlace = destinations.find((place) => String(place.placeId) === String(weather.summary?.peak?.placeId));
  // 날씨 요약 태그는 그날 특징(일교차·바람)을 보여 준다. 특징이 없는 날은 '큰 변화 없음'을 둔다.
  const conditionLabels = (weather.summary?.conditions ?? []).map((code) => CONDITION_LABELS[code]).filter(Boolean);
  const summaryTags = conditionLabels.length ? conditionLabels : ["큰 변화 없음"];
  const { todayWearRecord, wearRecordLoading } = useAuth();

  const canShowFeedback =
    !wearRecordLoading &&
    Boolean(todayWearRecord?.wearRecordId) &&
    todayWearRecord.wornDate === dateTime;

  // [2026-12-10] 가입을 끝내지 않은 회원은 홈 대신 빠진 단계로 보낸다(가입 순서: 장소 → 체질).
  // 집이 없으면 동선·날씨·추천이 모두 비거나 오류가 나고, 체질이 없으면 추천 보정이 없다.
  // 확인이 끝날 때까지는 홈을 그리지 않아 자동 추천이 먼저 돌지 않게 한다.
  const [preferenceStatus, setPreferenceStatus] = useState("loading");
  const missingHome = placesLoaded && !placesError && !home;
  useEffect(() => {
    if (missingHome) router.replace("/places?mode=complete-places");
  }, [missingHome, router]);
  useEffect(() => {
    let active = true;
    getPreference()
      .then(() => { if (active) setPreferenceStatus("ready"); })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status === 404) {
          setPreferenceStatus("missing");
          router.replace("/signup/preference");
          return;
        }
        // 다른 오류는 홈을 막지 않는다. 체질은 추천 쪽에서 기본값으로 다룬다.
        setPreferenceStatus("ready");
      });
    return () => { active = false; };
  }, [router]);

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

  if (!placesLoaded || missingHome || preferenceStatus !== "ready") {
    return <main className={s.main}><div className={s.columns}><div className={s.recommendationLoading}><Loading variant="cards" overlay count={8} steps={RECOMMEND_STEPS} message="날씨와 내 옷장을 함께 보고 있어요." /></div></div></main>;
  }


  return <main className={s.main}>

    <section className={s.header} aria-labelledby="today-outfit-title"><div>
      <time dateTime={dateTime} className={s.date}>{dateLabel}</time>
      <div className={s.titleRow}><h1 id="today-outfit-title">오늘의 옷차림</h1>

</div></div>
      {canShowFeedback && (
        // [2026-12-11] 오늘 피드백을 이미 남겼으면 안내 문구 없이 '피드백 완료'를 비활성으로 보여 준다(착용 기록 1건에 피드백 1건).
        <div className={s.feedback}>{todayWearRecord.feedbackDone
          ? <DraftButton variant="primary" disabled>피드백 완료</DraftButton>
          : <><span>입고 나갔다 왔다면</span>
            <DraftButton variant="primary" onClick={() => router.push("/feedback")}>피드백 남기기</DraftButton></>}
          </div>
      )}    
    </section>


    <div className={s.weatherScroll}>{weather.status === "loading" ? <div className={s.weatherLoading}>
      <Loading variant="cards" title="오늘 날씨를 불러오고 있어요" message="출발지와 활동 장소의 날씨를 확인하고 있어요." />


    </div> : weather.status === "error" ? <AlertBox title="오늘 날씨를 불러오지 못했어요." message="잠시 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={weather.retry} /> : <section className={s.weatherRow} aria-label="날씨 정보">
      <div className={s.weatherStop}><WeatherCard place={home} weather={weather.summary?.home} label={weather.summary?.home?.moment === "DAYTIME" ? "낮 예보" : "출발 예보"} /></div>
      {weather.summary?.peak && <div className={s.weatherStop}><span aria-hidden="true" className={s.arrow}>→</span><WeatherCard place={peakPlace} weather={weather.summary.peak} label={weather.summary.season === "COLD" ? "가장 추운 때" : "가장 더운 때"} tone={weather.summary.season === "COLD" ? "cold" : "warm"} /></div>}
      <div className={s.summary}><strong>오늘 날씨 요약</strong><div className={s.tags}>{summaryTags.map((label) => <Tag key={label}>{label}</Tag>)}</div><DraftButton variant="text" onClick={() => { if (!routeRequest.pending) setRouteModalOpen(true); }}>오늘 동선 바꾸기</DraftButton></div>
    </section>}</div>

{/* 위치 및 동선 */}
    <div className={s.route}><strong>위치 및 동선</strong><span>
    {[
      home && `${home.name} ${home.departTime?.slice(0, 5) || ""}`,
      ...[...destinations]
        .sort((a, b) =>
          (a.arriveTime || "99").localeCompare(b.arriveTime || "99")
        )
        .map((place) =>
          `${place.name} ${place.arriveTime?.slice(0, 5) || ""}~${place.leaveTime?.slice(0, 5) || ""}`
        ),
      home && `${home.name} ${home.arriveTime?.slice(0, 5) || ""}`,
    ]
      .filter(Boolean)
      .join(" → ")}
  </span>
</div>

    {placesError && <AlertBox title="장소 정보를 불러오지 못했어요." message="잠시 뒤 다시 시도해 주세요." />}
    {routeRequest.pending && <p className={s.note} role="status">바뀐 동선으로 추천을 만들고 있어요.</p>}
    {routeRequest.message && <AlertBox title={routeRequest.message} />}
    <div className={s.columns}>
  <RecommendationPanel
    routePending={routeRequest.pending}
    onRecommendationChange={setBringRecommendation}
    onWearSavedChange={setWearLocked}
    routeChanged={routeChanged}
    onChangesApplied={() => setRouteChanged(false)}
    key={recommendationRevision}
    todayPlaceIds={todayPlaceIds ?? destinations.map((place) => place.placeId)}
    situation={situation}
    unwell={unwell}
    settingsReady={
      unwellRequest.status === "ready" && placesLoaded && !placesError
    }/>
  <div>
    <section aria-labelledby="situation-title">
      <h2 id="situation-title">오늘 상황</h2>


      <div className={s.chips}>{SITUATION_OPTIONS.map(({ label, value }) => <Chip key={value} selected={situation === value} showCheck disabled={wearLocked} onClick={() => setSituation((previous) => previous === value ? null : value)}>{label}</Chip>)}</div>
      <p className={s.note}>{wearLocked ? "오늘 입은 조합을 저장해서 상황과 몸 상태는 바꿀 수 없어요." : "기본값은 오늘 가는 장소의 실내/야외 설정으로 정해요."}</p>
      <div className={s.health}><Toggle label="오늘은 몸이 안 좋아요" description={<>옵션을 켜면 오늘만 한 단계 따뜻하게 추천하고, 학습에서 제외해요.<br />끝 때까지 유지하고 다음 날 아침에 한 번 더 물어볼게요.</>} checked={unwell} onChange={handleUnwellChange} disabled={wearLocked || unwellRequest.status !== "ready"} />
        {unwellNotice && <p className={unwellRequest.message ? `${s.note} ${s.error}` : s.note} role={unwellRequest.message ? "alert" : "status"}>{unwellNotice}</p>}
        {unwellRequest.status === "error" && <Button variant="text" onClick={() => {
          setUnwellRequest({ status: "loading", message: "" });
          setUnwellLoadAttempt((attempt) => attempt + 1);
        }}>몸 상태 다시 불러오기</Button>}
      </div>
    </section><BringItems recommendation={bringRecommendation} /></div></div>
    {routeModalOpen && <TodayRouteModal todayPlaceIds={todayPlaceIds} situation={situation} unwell={unwell} settingsReady={unwellRequest.status === "ready"} onClose={() => setRouteModalOpen(false)} onRecommended={async (ids, recommendationRequest) => {
      setTodayPlaceIds(ids);
      setRouteChanged(true);
      setRouteModalOpen(false);
      setRouteRequest({ pending: true, message: "" });
      try {
        await recommendationRequest;
        setRouteChanged(false);
        setRecommendationRevision((value) => value + 1);
        setRouteRequest({ pending: false, message: "" });
      } catch (error) {
        setRouteRequest({ pending: false, message: error.response?.data?.message || "추천을 만들지 못했어요. 다시 시도해 주세요." });
      }
    }} />}
  </main>;
}
