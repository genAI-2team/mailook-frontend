"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Chip, ChoiceCard, Textarea, useToast } from "@/components/common";
import { createFeedback, getWearRecords } from "@/api/feedback";
import { getTodayWeather } from "@/api/weather";
import { getClothesDetail } from "@/api/clothesApi";
import { isFeedbackOpen } from "@/utils/feedbackWindow";
import WeatherIcon, { toWeatherIconType } from "@/components/weather/WeatherIcon";
import {
  BODY_PART,
  DAY_CONTEXT,
  FEEDBACK_SKIPPED_ON_KEY,
  OCCASION_TAG_OPTIONS,
  PREFERENCE_CHOICE,
  SENSATION,
  WEATHER_FACTOR,
} from "@/constants";

const PREFERENCE_OPTIONS = [
  { value: PREFERENCE_CHOICE.WARMER, title: "더 따뜻하게 입을래요", description: "다음 추천을 더 두껍게 해요" },
  { value: PREFERENCE_CHOICE.KEEP, title: "이대로 좋아요", description: "추천 기준을 유지해요" },
  { value: PREFERENCE_CHOICE.LIGHTER, title: "더 가볍게 입을래요", description: "다음 추천을 더 얇게 해요" },
];

const SENSATION_OPTIONS = [
  { value: SENSATION.COLD, label: "추웠음" },
  { value: SENSATION.CHILLY, label: "쌀쌀함" },
  { value: SENSATION.OK, label: "적당함" },
  { value: SENSATION.HOT, label: "더웠음" },
];

const BODY_PART_OPTIONS = [
  { value: BODY_PART.NECK, label: "목" },
  { value: BODY_PART.BODY, label: "몸통" },
  { value: BODY_PART.HAND, label: "손" },
  { value: BODY_PART.LEG, label: "다리" },
  { value: BODY_PART.FOOT, label: "발" },
];

const WEATHER_FACTOR_OPTIONS = [
  { value: WEATHER_FACTOR.WIND, label: "바람" },
  { value: WEATHER_FACTOR.HUMID, label: "습함" },
  { value: WEATHER_FACTOR.SUN, label: "햇빛" },
  { value: WEATHER_FACTOR.RAIN_SNOW, label: "비·눈" },
];

const DAY_CONTEXT_OPTIONS = [
  { value: DAY_CONTEXT.MOSTLY_INDOOR, label: "거의 실내에 있었어요" },
  { value: DAY_CONTEXT.SHORT_OUTDOOR, label: "바깥은 잠깐만 (차·지하철)" },
  { value: DAY_CONTEXT.LONG_OUTDOOR, label: "바깥에 오래 있었어요" },
  { value: DAY_CONTEXT.ACTIVE, label: "많이 걷거나 움직였어요" },
  { value: DAY_CONTEXT.INDOOR_HOT, label: "실내가 더웠어요" },
  { value: DAY_CONTEXT.INDOOR_COLD, label: "실내가 추웠어요" },
];

function todayKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const MOMENT_LABELS = {
  DEPART: "출발",
  MOVE: "이동",
  RETURN: "귀가",
  STAY_OUTDOOR: "야외",
  DAYTIME: "낮",
};

const SKY_TEXT = { 1: "맑음", 3: "구름많음", 4: "흐림" };
const PTY_TEXT = { 1: "비", 2: "비·눈", 3: "눈", 4: "소나기", 5: "빗방울", 6: "빗방울·눈날림", 7: "눈날림" };

function weatherText(moment) {
  const pty = Number(moment.precipitationType);
  const sky = pty > 0 ? PTY_TEXT[pty] : SKY_TEXT[Number(moment.sky)];
  const parts = [];
  if (sky) parts.push(sky);
  if (moment.windSpeed != null) parts.push(`풍속 ${Math.round(Number(moment.windSpeed))}m/s`);
  if (moment.humidity != null) parts.push(`습도 ${moment.humidity}%`);
  return parts.join(" · ");
}

// 입은 옷 한 벌. 옷 상세의 imageUrl(R2 공개 주소)로 사진을 보이고, 없거나 삭제된 옷이면 이름만 보인다.
function WornTile({ item }) {
  const [photoUrl, setPhotoUrl] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getClothesDetail(item.clothesId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) setPhotoUrl(detail?.imageUrl ?? null);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [item.clothesId]);

  const hasPhoto = Boolean(photoUrl);
  return (
    <li className="relative grid h-22 place-items-center overflow-hidden rounded-[10px] bg-line">
      {hasPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt={item.name} className="absolute inset-0 size-full object-cover" />
      ) : null}
      <span
        className={`relative max-w-full truncate px-2 text-xs ${hasPhoto ? "self-end justify-self-stretch bg-white/85 py-1 text-center text-ink" : "text-ink-2"}`}
      >
        {item.name}
      </span>
    </li>
  );
}

// 그날 바깥 시점별 날씨. 피드백 저장 때 기준 시점 하나가 실제 관측으로 기록된다.
function MomentWeather({ moments, state }) {
  if (state === "loading") {
    return <p className="text-xs leading-normal text-sub">오늘 날씨를 불러오고 있어요.</p>;
  }
  if (state === "error" || moments.length === 0) {
    return <p className="text-xs leading-normal text-sub">오늘 동선의 날씨를 불러오지 못했어요. 저장할 때 기준 시점 날씨는 자동으로 기록돼요.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {moments.map((moment) => (
        <li key={moment.seq} className="flex items-center justify-between gap-2.5 rounded-[10px] bg-white px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <WeatherIcon type={toWeatherIconType(moment.sky, moment.precipitationType)} size={24} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-ink">
                {moment.time} · {MOMENT_LABELS[moment.moment] || "바깥"}{moment.placeName ? ` · ${moment.placeName}` : ""}
                {moment.deciding ? (
                  <span className="rounded-md bg-bg-2 px-1.5 py-px text-[11px] font-bold text-ink-2">피드백 기준</span>
                ) : null}
              </span>
              <span className="truncate text-xs text-sub">{weatherText(moment)}</span>
            </div>
          </div>
          <span className="shrink-0 text-[15px] font-bold text-ink">체감 {Math.round(Number(moment.feelsLike))}°</span>
        </li>
      ))}
    </ul>
  );
}

// 착용한 날 이름. 오늘이면 "오늘", 아니면 "12월 4일".
function dayName(wornDate) {
  if (!wornDate || wornDate === todayKey()) return "오늘";
  const [, month, day] = wornDate.split("-").map(Number);
  return month && day ? `${month}월 ${day}일` : "오늘";
}

// 착용 기록 화면에서 지난 날짜로 들어오면 그 날짜 기록을 쓴다. 최근 3일 밖이거나 형식이 틀리면 오늘로 본다.
function dateFrom(searchParams) {
  const raw = searchParams.get("date");
  return raw && isFeedbackOpen(raw) ? raw : null;
}

function wearRecordIdFrom(searchParams) {
  const raw = searchParams.get("wearRecordId");
  return raw && /^\d+$/.test(raw) ? Number(raw) : null;
}

function toggleValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function errorMessage(error) {
  return error.response?.data?.message || error.message || "피드백을 저장하지 못했습니다.";
}

function SectionTitle({ title, note, required = false }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <h2 className="text-[17px] font-bold text-ink">{title}</h2>
      <span className={`text-xs ${required ? "font-bold text-brand-dark" : "text-sub"}`}>{note}</span>
    </div>
  );
}

function MultiChips({ label, options, selected, onToggle }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Chip
          key={option.value}
          showCheck
          selected={selected.includes(option.value)}
          onClick={() => onToggle(option.value)}
        >
          {option.label}
        </Chip>
      ))}
    </div>
  );
}

function knownTags(tags) {
  if (!Array.isArray(tags)) return [];
  const allowed = new Set(OCCASION_TAG_OPTIONS.map((option) => option.value));
  return tags.filter((tag) => allowed.has(tag));
}

// 주소의 wearRecordId가 바뀌면 key로 폼을 새로 만들어, 이전 기록의 옷·태그·입력이 남지 않게 한다.
// (effect 안에서 상태를 비우는 대신 React가 권하는 방식)
export default function Feedback() {
  const searchParams = useSearchParams();
  const queryWearRecordId = wearRecordIdFrom(searchParams);
  const queryDate = dateFrom(searchParams);
  return (
    <FeedbackForm key={`${queryWearRecordId ?? "today"}-${queryDate ?? ""}`}
      queryWearRecordId={queryWearRecordId} queryDate={queryDate} />
  );
}

function FeedbackForm({ queryWearRecordId, queryDate }) {
  const router = useRouter();
  const { showToast } = useToast();
  // 그날(주소의 date, 없으면 오늘) 착용 기록에서 입은 옷과 지금 태그를 채운다. 주소에 기록이 있으면 그 기록을 쓴다.
  const [wearRecordId, setWearRecordId] = useState(null);
  const [wornClothes, setWornClothes] = useState([]);
  const [selectedTags, setSelectedTags] = useState({});
  const [includeTags, setIncludeTags] = useState(false);
  const [tagsReady, setTagsReady] = useState(false);
  const [tagsNote, setTagsNote] = useState("");
  const [preference, setPreference] = useState(null);
  const [sensation, setSensation] = useState(null);
  const [bodyParts, setBodyParts] = useState([]);
  const [weatherFactors, setWeatherFactors] = useState([]);
  const [dayContexts, setDayContexts] = useState([]);
  const [memo, setMemo] = useState("");
  const [moments, setMoments] = useState([]);
  const [momentsState, setMomentsState] = useState("loading");
  const [wornDate, setWornDate] = useState(null);

  // 착용한 날의 바깥 시점별 날씨. 기록의 wornDate 기준이고, 실패해도 피드백 저장은 막지 않는다.
  useEffect(() => {
    if (!wornDate) return undefined;
    const controller = new AbortController();
    getTodayWeather(wornDate, controller.signal)
      .then((list) => {
        setMoments(list);
        setMomentsState("ready");
      })
      .catch((error) => {
        if (error.code === "ERR_CANCELED") return;
        setMomentsState("error");
      });
    return () => controller.abort();
  }, [wornDate]);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;

    async function loadWornClothes() {
      try {
        const day = queryDate ?? todayKey();
        const records = await getWearRecords(day, day, controller.signal);
        if (ignore) return;
        const list = Array.isArray(records) ? records : [];
        const record = queryWearRecordId
          ? list.find((item) => Number(item.wearRecordId) === queryWearRecordId) ?? null
          : list[0] ?? null;
        if (!record?.wearRecordId) {
          setWearRecordId(queryWearRecordId);
          setWornDate(day);
          setTagsNote(queryWearRecordId
            ? "그날 착용 기록에서 이 기록을 찾지 못했습니다. 이번 저장에서는 태그를 바꾸지 않아요."
            : "오늘 착용 기록이 없어요.");
          return;
        }
        setWearRecordId(Number(record.wearRecordId));
        setWornDate(record.wornDate || day);
        // 이미 피드백한 기록이면 이 화면에 머물 이유가 없다(착용 기록 1건에 피드백 1건).
        // 오늘 기록은 홈으로, 착용 기록 화면에서 온 지난 날짜는 착용 기록으로 돌려보낸다.
        if ((record.feedbackPreference ?? "NONE") !== "NONE") {
          router.replace(queryDate && queryDate !== todayKey() ? "/wear/history" : "/");
          return;
        }
        const clothes = Array.isArray(record.clothes) ? record.clothes : [];
        const loaded = [];
        const selected = {};
        for (const item of clothes) {
          if (item?.clothesId == null) continue;
          const clothesId = Number(item.clothesId);
          loaded.push({
            clothesId,
            name: item.name || "이름 없는 옷",
          });
          selected[clothesId] = knownTags(item.tags);
        }
        setWornClothes(loaded);
        setSelectedTags(selected);
        setIncludeTags(loaded.length > 0);
      } catch (error) {
        if (ignore || error.code === "ERR_CANCELED") return;
        setWearRecordId(queryWearRecordId);
        setWornDate(queryDate ?? todayKey());
        setWornClothes([]);
        setIncludeTags(false);
        setTagsNote("입은 옷의 태그를 불러오지 못했습니다. 이번 저장에서는 태그를 바꾸지 않아요.");
      } finally {
        if (!ignore) setTagsReady(true);
      }
    }

    loadWornClothes();
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [queryWearRecordId, queryDate, router]);

  function stayHome() {
    localStorage.setItem(FEEDBACK_SKIPPED_ON_KEY, todayKey());
    router.push("/");
  }

  async function handleSave() {
    if (busyRef.current) return;
    if (!wearRecordId || !preference) {
      if (!preference) setMessage("다음에 비슷한 날씨를 골라 주세요.");
      return;
    }
    const trimmedMemo = memo.trim();
    const feedback = { wearRecordId, preference };
    if (sensation) feedback.sensation = sensation;
    if (bodyParts.length > 0) feedback.bodyParts = bodyParts;
    if (weatherFactors.length > 0) feedback.weatherFactors = weatherFactors;
    if (dayContexts.length > 0) feedback.dayContexts = dayContexts;
    if (trimmedMemo) feedback.memo = trimmedMemo;
    if (includeTags) {
      feedback.clothesTags = wornClothes.map((item) => ({
        clothesId: item.clothesId,
        tags: selectedTags[item.clothesId] ?? [],
      }));
    }

    busyRef.current = true;
    setBusy(true);
    setMessage("");
    try {
      const saved = await createFeedback(feedback);
      if (!saved?.feedbackId) {
        setMessage("몸이 안 좋은 날은 피드백을 저장하지 않아요.");
        return;
      }
      // [2026-12-11] 오늘 피드백이면 서버가 이어서 내일 추천을 미리 만든다(입은 날 +1일).
      // 지난 날짜 피드백은 그 다음 날 추천이 이미 있거나 지난 날이라 대부분 만들지 않아 안내하지 않는다.
      if (wornDate === todayKey()) showToast("내일 추천을 미리 준비해 둘게요");
      router.push("/profile");
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <main data-screen-id="feedback" className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-10 pt-8 pb-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="inline-flex min-h-8 items-center gap-1 self-start text-sm text-sub">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          오늘의 옷차림
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="text-[28px] font-bold text-ink">{dayName(wornDate)} 옷차림 어땠나요?</h1>
          {/* 오늘 안 나갔어요는 오늘 피드백만 건너뛴다. 지난 날짜에서는 보이지 않는다. */}
          {!queryDate || queryDate === todayKey() ? (
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-sub">집에만 있던 날은 참고하지 않아요</span>
              <Button variant="secondary" onClick={stayHome}>오늘 안 나갔어요</Button>
            </div>
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-start gap-x-16 gap-y-8">
        <div className="flex min-w-0 flex-2 basis-130 flex-col gap-7">
          <section className="flex flex-col gap-3" aria-label="다음 선호">
            <SectionTitle title="다음에 비슷한 날씨라면?" note="필수" required />
            <ChoiceCard
              label="다음에 비슷한 날씨라면?"
              options={PREFERENCE_OPTIONS}
              value={preference}
              onChange={setPreference}
            />
          </section>

          <section className="flex flex-col gap-3" aria-label="느낀 정도">
            <SectionTitle title="실제로는 어떻게 느꼈나요?" note="선택" />
            <div role="group" aria-label="실제로는 어떻게 느꼈나요?" className="flex flex-wrap gap-2">
              {SENSATION_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  selected={sensation === option.value}
                  onClick={() => setSensation((current) => (current === option.value ? null : option.value))}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </section>

          {/* 날씨 요인은 내용 폭만 차지하고 오른쪽 끝에 붙인다. 남는 폭은 부위 칩이 써서, 칩이 켜져 폭이 커져도 줄이 넘어가지 않는다. */}
          <div className="flex flex-wrap justify-between gap-x-12 gap-y-7">
            <section className="flex min-w-65 flex-1 flex-col gap-3" aria-label="부위">
              <SectionTitle title="특히 어디가 그랬나요?" note="선택 · 여러 개" />
              <MultiChips
                label="특히 어디가 그랬나요?"
                options={BODY_PART_OPTIONS}
                selected={bodyParts}
                onToggle={(value) => setBodyParts((current) => toggleValue(current, value))}
              />
            </section>
            <section className="flex shrink-0 flex-col gap-3" aria-label="날씨 요인">
              <SectionTitle title="날씨 중에 영향을 준 게 있었나요?" note="선택 · 여러 개" />
              <MultiChips
                label="날씨 중에 영향을 준 게 있었나요?"
                options={WEATHER_FACTOR_OPTIONS}
                selected={weatherFactors}
                onToggle={(value) => setWeatherFactors((current) => toggleValue(current, value))}
              />
            </section>
          </div>

          <section className="flex flex-col gap-3" aria-label="그날 상황">
            <SectionTitle title="오늘은 어떤 하루였나요?" note="선택 · 여러 개" />
            <MultiChips
              label="오늘은 어떤 하루였나요?"
              options={DAY_CONTEXT_OPTIONS}
              selected={dayContexts}
              onToggle={(value) => setDayContexts((current) => toggleValue(current, value))}
            />
          </section>

          <section className="flex flex-col gap-3" aria-label="상황 태그">
            <SectionTitle title="오늘 입은 옷, 어울리는 상황이 있었나요?" note="선택 · P1" />
            <p className="text-xs text-sub">지금 붙어 있는 태그가 선택된 상태예요. 모두 끄면 일상으로 저장해요.</p>
            {tagsNote ? <p className="text-xs text-sub">{tagsNote}</p> : null}
            {!tagsReady ? <p className="text-xs text-sub">입은 옷의 태그를 확인하고 있어요.</p> : null}
            {wornClothes.map((item) => (
              <div key={item.clothesId} className="flex flex-col gap-2">
                <span className="text-sm font-bold text-ink">{item.name}</span>
                <MultiChips
                  label={`${item.name} 상황 태그`}
                  options={OCCASION_TAG_OPTIONS}
                  selected={selectedTags[item.clothesId] ?? []}
                  onToggle={(value) => setSelectedTags((current) => ({
                    ...current,
                    [item.clothesId]: toggleValue(current[item.clothesId] ?? [], value),
                  }))}
                />
              </div>
            ))}
          </section>

          <Textarea
            heading
            label="더 남기고 싶은 말"
            maxLength={200}
            rows={3}
            hint="AI가 내 체질과 옷 입는 습관을 정리할 때 참고해요."
            placeholder="예: 점심시간에 밖에서 줄을 오래 서 있었어요"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line-2 pt-5">
            <p className="min-w-[320px] flex-1 text-[13px] leading-normal text-sub">
              &apos;적당함&apos;이 아니더라도 괜찮았다면 &apos;이대로 좋아요&apos;를 골라주세요.
              <br />
              실제 선호를 반영해서 추천이 엉뚱하게 바뀌지 않아요.
            </p>
            <div className="flex gap-2">
              <Button href="/" variant="secondary">취소</Button>
              <Button onClick={handleSave} disabled={busy || !tagsReady || !wearRecordId}>피드백 저장</Button>
            </div>
          </div>
          {message ? <p className="text-sm text-error">{message}</p> : null}
        </div>

        <aside aria-label={`${dayName(wornDate)} 입은 조합`} className="flex min-w-0 flex-1 basis-75 flex-col gap-4 rounded-2xl bg-bg-2 p-5">
          <h2 className="text-base font-bold text-ink">{dayName(wornDate)} 입은 조합</h2>
          {wornClothes.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2.5">
              {wornClothes.map((item) => (
                <WornTile key={item.clothesId} item={item} />
              ))}
            </ul>
          ) : (
            <p className="text-xs leading-normal text-sub">{tagsReady ? `${dayName(wornDate)} 기록에서 옷을 찾지 못했어요.` : "입고 있는 옷을 확인하고 있어요."}</p>
          )}
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-bold text-ink">당시 날씨 (자동 기록)</span>
            <MomentWeather moments={moments} state={momentsState} />
            <p className="text-xs leading-normal text-sub">추운 날은 가장 추웠던 때, 더운 날은 가장 더웠던 때를 기준으로 보정해요.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
