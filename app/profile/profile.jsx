"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Modal, Segmented, Stepper, formatDegree, useToast } from "@/components/common";
import { getHistories, getPreference, getTraits, updatePreference } from "@/api/preference";
import { getUserSetting, updateUserSetting } from "@/api/userSetting";
import { useSummarizingPoll } from "@/app/lib/preferenceSummary";
import { INNER_OWNERSHIP, SENSITIVITY, WARMTH_STYLE } from "@/constants";
import Preference from "../signup/preference/preference";

// 내 성향 화면. 성향 값·문장·최근 바뀐 점을 보여 주고, 직접 고치기와 기본 설정 수정을 받는다.
// 직접 고치기의 저장은 PATCH /api/preferences/me 한 번(숫자 + 문장 거절)이다.
// 요약 중(summarizing)에는 고치기와 기본 설정 수정을 막는다. 서버도 409로 막는다.

const OFFSET_MIN = -5;
const OFFSET_MAX = 5;
const SUMMARY_MIN_FEEDBACKS = 3;

const OFFSETS = [
  {
    key: "coldOffset",
    lockKey: "coldOffsetLocked",
    label: "추위 보정",
    when: "체감 20° 미만인 시점",
    plus: "추운 날 남들보다 춥게 느끼는 편이에요. 보온을 더해요.",
    minus: "추운 날에도 남들보다 덜 춥게 느끼는 편이에요. 보온을 덜 더해요.",
  },
  {
    key: "heatOffset",
    lockKey: "heatOffsetLocked",
    label: "더위 보정",
    when: "체감 20° 이상인 시점",
    plus: "더운 날에도 남들보다 덜 덥게 느끼는 편이에요. 덜 벗어요.",
    minus: "더운 날 남들보다 덥게 느끼는 편이에요. 더 가볍게 입어요.",
  },
];

const SENSITIVITY_WORDS = ["", "낮음", "보통", "높음"];

const SENSITIVITIES = [
  {
    key: "windSensitivity",
    lockKey: "windLocked",
    icon: "wind",
    label: "바람 민감도",
    color: "#5B6B7F",
    desc: ["", "바람이 불어도 크게 신경 쓰지 않아요.", "강풍일 때만 목을 덮어요.", "바람이 세면 목을 덮고 보온을 한 단계 더해요."],
  },
  {
    key: "humidSensitivity",
    lockKey: "humidLocked",
    icon: "humid",
    label: "습도 민감도",
    color: "#0B6FA4",
    desc: ["", "습해도 크게 신경 쓰지 않아요.", "많이 습한 날엔 통풍 잘 되는 옷을 골라요.", "습한 날엔 얇고 통풍 잘 되는 옷을 먼저 골라요."],
  },
  {
    key: "sunSensitivity",
    lockKey: "sunLocked",
    icon: "sun",
    label: "햇빛 민감도",
    color: "#B7791F",
    desc: ["", "햇빛이 강해도 따로 보정하지 않아요.", "한낮 햇빛이 강하면 조금 가볍게 입어요.", "햇빛이 강한 날엔 한 단계 가볍게 입어요."],
  },
];

const FIELD_LABELS = {
  cold_offset: "추위 보정",
  heat_offset: "더위 보정",
  wind_sensitivity: "바람 민감도",
  humid_sensitivity: "습도 민감도",
  sun_sensitivity: "햇빛 민감도",
};

const SETTING_FIELDS = [
  {
    key: "warmthStyle",
    label: "선호하는 보온 방식",
    title: "선호하는 보온 방식",
    options: [
      { value: WARMTH_STYLE.INNER_LAYER, label: "안에 껴입는 편" },
      { value: WARMTH_STYLE.OUTER_LAYER, label: "겉옷을 두껍게" },
      { value: WARMTH_STYLE.ANY, label: "상관없음" },
    ],
    hint: "같은 따뜻한 정도라도 안에 껴입을지, 겉옷을 더 챙길지 고를 때 써요.",
  },
  {
    key: "coldSensitivity",
    label: "남들과 비교했을 때 · 추위",
    title: "남들과 비교했을 때 · 추위",
    options: [
      { value: SENSITIVITY.LESS, label: "추위를 덜 타는 편" },
      { value: SENSITIVITY.NORMAL, label: "추위는 비슷한 편" },
      { value: SENSITIVITY.MORE, label: "추위를 더 타는 편" },
    ],
    hint: "바꾸면 추위 보정이 이 답에 맞게 다시 시작해요.\n덜 타요 −2° · 비슷해요 0° · 더 타요 +2°\n그 뒤로는 피드백으로 조금씩 고쳐져요.",
  },
  {
    key: "heatSensitivity",
    label: "남들과 비교했을 때 · 더위",
    title: "남들과 비교했을 때 · 더위",
    options: [
      { value: SENSITIVITY.LESS, label: "더위를 덜 타는 편" },
      { value: SENSITIVITY.NORMAL, label: "더위는 비슷한 편" },
      { value: SENSITIVITY.MORE, label: "더위를 더 타는 편" },
    ],
    hint: "바꾸면 더위 보정이 이 답에 맞게 다시 시작해요.\n덜 타요 +2° · 비슷해요 0° · 더 타요 −2°\n그 뒤로는 피드백으로 조금씩 고쳐져요.",
  },
  {
    key: "innerTop",
    label: "가진 내의 · 상의",
    title: "가진 내의 · 상의",
    options: innerOptions(),
    hint: "내의는 옷장에 등록하지 않고 여기서만 골라요.\n안에 껴입는 날, 추천이 '두꺼운 내의 상의를 입으세요'처럼 알려줘요.",
  },
  {
    key: "innerBottom",
    label: "가진 내의 · 하의",
    title: "가진 내의 · 하의",
    options: innerOptions(),
    hint: "내의는 옷장에 등록하지 않고 여기서만 골라요.\n안에 껴입는 날, 추천이 '얇은 내의 하의를 입으세요'처럼 알려줘요.",
  },
];

function innerOptions() {
  return [
    { value: INNER_OWNERSHIP.NONE, label: "없음" },
    { value: INNER_OWNERSHIP.THIN, label: "얇은 내의 (히트텍 등)" },
    { value: INNER_OWNERSHIP.THICK, label: "두꺼운 내의 (기모·내복)" },
    { value: INNER_OWNERSHIP.BOTH, label: "둘 다 있음" },
  ];
}

function labelOf(field, value) {
  return field.options.find((option) => option.value === value)?.label ?? "-";
}

function isSummarizingError(error) {
  return error?.response?.status === 409 || error?.code === "PREFERENCE_SUMMARIZING";
}

function errorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

// 서버 LocalDateTime 문자열을 "12월 4일"로 바꾼다.
function monthDay(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

// 이력 한 줄의 값. 보정은 ±°, 민감도는 낮음/보통/높음.
function historyValue(field, value) {
  if (value == null || value === "") return "-";
  if (field === "cold_offset" || field === "heat_offset") return formatDegree(value);
  return SENSITIVITY_WORDS[Number(value)] || String(value);
}

function offsetAction(value) {
  if (value > 0) return "평균보다 두껍게 입어요";
  if (value < 0) return "평균보다 가볍게 입어요";
  return "보정하지 않아요";
}

function OffsetBar({ value }) {
  const pct = (value + 5) * 10;
  const color = value >= 0 ? "#F97316" : "#3B82F6";
  const fillLeft = value >= 0 ? 50 : pct;
  const fillWidth = Math.abs(value) * 10;
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden="true" className="relative h-2.5 rounded-full bg-line">
        <span className="absolute -top-0.75 left-1/2 h-4 w-0.5 bg-[#9AA0A8]" />
        <span className="absolute top-0 h-2.5 rounded-full" style={{ left: `${fillLeft}%`, width: `${fillWidth}%`, background: color }} />
        <span
          className="absolute -top-1.25 -ml-2.5 box-border size-5 rounded-full border-[3px] bg-white"
          style={{ left: `${pct}%`, borderColor: color }}
        />
      </div>
      <div className="flex justify-between text-xs text-sub">
        <span>가볍게</span>
        <span>평균</span>
        <span>두껍게</span>
      </div>
    </div>
  );
}

// 민감도 카드 제목 옆 아이콘. 프로토타입과 같은 선 아이콘(24×24).
function SensitivityIcon({ kind }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  if (kind === "wind") {
    return (
      <svg {...common}>
        <path d="M3 8h11a3 3 0 1 0-3-3" />
        <path d="M3 12h16a3 3 0 1 1-3 3" />
        <path d="M3 16h7" />
      </svg>
    );
  }
  if (kind === "humid") {
    // 물방울은 가로가 좁아서 좌우 빈 칸을 잘라 낸다. 세로 크기(18px)와 선 굵기 비율은 다른 아이콘과 같다.
    return (
      <svg {...common} width={11} viewBox="5 0 14 24">
        <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function SensitivityBar({ level, color }) {
  return (
    <div aria-hidden="true" className="flex gap-0.75">
      {[1, 2, 3].map((step) => (
        <span key={step} className="block h-1.5 flex-1 rounded-sm" style={{ background: step <= level ? color : "#D5D8DD" }} />
      ))}
    </div>
  );
}

export default function Profile() {
  const { showToast } = useToast();
  const [setting, setSetting] = useState(undefined);
  const [preference, setPreference] = useState(null);
  const [traits, setTraits] = useState([]);
  const [histories, setHistories] = useState([]);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryAt, setSummaryAt] = useState(null);
  const [loadError, setLoadError] = useState("");

  // 직접 고치기. draft는 숫자, rejectedDraft는 문장 id → rejected.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [rejectedDraft, setRejectedDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [editMessage, setEditMessage] = useState("");

  // 기본 설정 수정 모달.
  const [settingKey, setSettingKey] = useState(null);
  const [settingDraft, setSettingDraft] = useState(null);
  const [settingSaving, setSettingSaving] = useState(false);
  const [settingMessage, setSettingMessage] = useState("");

  const loadPreferenceParts = useCallback(async () => {
    const [nextPreference, nextTraits, nextHistories] = await Promise.all([
      getPreference(),
      getTraits().catch(() => []),
      getHistories().catch(() => []),
    ]);
    setPreference(nextPreference);
    setTraits(nextTraits);
    setHistories(nextHistories);
    setSummaryAt(nextPreference?.summarizedAt ?? null);
    setSummarizing(Boolean(nextPreference?.summarizing));
    return nextPreference;
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const saved = await getUserSetting();
        setSetting(saved);
        if (!saved) return;
        try {
          await loadPreferenceParts();
        } catch (error) {
          if (error.response?.status === 401) return;
          setLoadError(errorMessage(error, "내 체질을 불러오지 못했어요."));
        }
      } catch (error) {
        if (error.response?.status === 401) return;
        setSetting(null);
      }
    };
    load();
  }, [loadPreferenceParts]);

  useSummarizingPoll(Boolean(setting) && summarizing, summaryAt, () => {
    loadPreferenceParts().catch(() => setSummarizing(false));
  }, () => {
    setSummarizing(false);
  });

  if (setting === undefined) {
    return (
      <main className="mx-auto flex w-full max-w-300 flex-1 flex-col px-10 pt-8 pb-12">
        <p className="text-sm text-sub">불러오는 중…</p>
      </main>
    );
  }

  if (!setting) {
    return <Preference variant="setting" />;
  }

  const feedbackCount = preference?.feedbackCount ?? 0;
  const noFeedback = preference != null && feedbackCount === 0;

  function startEdit() {
    if (!preference || summarizing) return;
    setDraft({
      coldOffset: preference.coldOffset,
      heatOffset: preference.heatOffset,
      windSensitivity: preference.windSensitivity,
      humidSensitivity: preference.humidSensitivity,
      sunSensitivity: preference.sunSensitivity,
    });
    setRejectedDraft(Object.fromEntries(traits.map((trait) => [trait.preferenceTraitId, Boolean(trait.rejected)])));
    setEditMessage("");
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setDraft(null);
    setRejectedDraft({});
    setEditMessage("");
  }

  async function saveEdit() {
    if (saving || !draft) return;
    const body = {};
    for (const key of Object.keys(draft)) {
      if (draft[key] !== preference[key]) body[key] = draft[key];
    }
    const traitChanges = traits
      .filter((trait) => rejectedDraft[trait.preferenceTraitId] !== Boolean(trait.rejected))
      .map((trait) => ({ preferenceTraitId: trait.preferenceTraitId, rejected: rejectedDraft[trait.preferenceTraitId] }));
    if (traitChanges.length > 0) body.traits = traitChanges;
    if (Object.keys(body).length === 0) {
      cancelEdit();
      return;
    }
    setSaving(true);
    setEditMessage("");
    try {
      await updatePreference(body);
      await loadPreferenceParts();
      cancelEdit();
      showToast("내 체질을 저장했어요");
    } catch (error) {
      if (isSummarizingError(error)) {
        setSummarizing(true);
        setEditMessage("체질을 정리하고 있어요. 정리가 끝나면 다시 저장해 주세요.");
      } else {
        setEditMessage(errorMessage(error, "내 체질을 저장하지 못했어요."));
      }
    } finally {
      setSaving(false);
    }
  }

  function openSetting(key) {
    if (summarizing) return;
    setSettingKey(key);
    setSettingDraft(setting[key]);
    setSettingMessage("");
  }

  function closeSetting() {
    setSettingKey(null);
    setSettingDraft(null);
    setSettingMessage("");
  }

  async function saveSetting() {
    if (settingSaving || !settingKey) return;
    if (settingDraft === setting[settingKey]) {
      closeSetting();
      return;
    }
    const next = {
      warmthStyle: setting.warmthStyle,
      coldSensitivity: setting.coldSensitivity,
      heatSensitivity: setting.heatSensitivity,
      innerTop: setting.innerTop || INNER_OWNERSHIP.NONE,
      innerBottom: setting.innerBottom || INNER_OWNERSHIP.NONE,
      [settingKey]: settingDraft,
    };
    setSettingSaving(true);
    setSettingMessage("");
    try {
      const saved = await updateUserSetting(next);
      setSetting(saved || next);
      // 추위·더위 답이 바뀌면 보정이 새 출발점으로 돌아가므로 성향도 다시 읽는다.
      await loadPreferenceParts().catch(() => {});
      closeSetting();
      showToast("기본 설정을 저장했어요");
    } catch (error) {
      if (isSummarizingError(error)) {
        setSummarizing(true);
        setSettingMessage("체질을 정리하고 있어요. 정리가 끝나면 다시 저장해 주세요.");
      } else {
        setSettingMessage(errorMessage(error, "기본 설정을 저장하지 못했어요."));
      }
    } finally {
      setSettingSaving(false);
    }
  }

  const values = editing && draft ? draft : preference;
  const openField = SETTING_FIELDS.find((field) => field.key === settingKey) || null;

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-10 pt-8 pb-12">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-[28px] font-bold text-ink">내 설정</h1>
        <p className="m-0 text-sm text-sub">추천에 쓰이는 내 정보를 확인하고 고칠 수 있어요.</p>
      </header>

      {summarizing ? (
        <p role="status" className="m-0 rounded-xl bg-bg-2 px-4 py-3 text-sm text-ink-2">
          체질을 정리하고 있어요. 끝나면 직접 고치기와 기본 설정 수정을 다시 쓸 수 있어요.
        </p>
      ) : null}
      {loadError ? <p role="alert" className="m-0 text-sm text-error">{loadError}</p> : null}

      {preference ? (
        <section
          aria-label="AI가 파악한 내 체질"
          className={`flex flex-col gap-5 ${editing ? "rounded-2xl border-2 border-brand px-7 py-6" : "border-t border-line pt-6"}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="m-0 text-lg font-bold text-ink">
                {editing ? "내 체질 직접 고치기" : noFeedback ? "지금 내 체질" : "AI가 파악한 내 체질"}
              </h2>
              <span className="text-[13px] text-sub">
                {noFeedback
                  ? "가입 때 고른 답 기준"
                  : `피드백 ${feedbackCount}건 기준${preference.summarizedAt ? ` · ${monthDay(preference.summarizedAt)} 갱신` : " · 아직 정리 전"}`}
              </span>
            </div>
            {!editing ? (
              <Button variant="secondary" onClick={startEdit} disabled={summarizing}>내 체질 직접 고치기</Button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3 max-md:grid-cols-1">
            {OFFSETS.map((item) => {
              const value = Number(values[item.key] ?? 0);
              const locked = Boolean(preference[item.lockKey]) || (editing && value !== preference[item.key]);
              return (
                <div key={item.key} className="flex flex-col gap-2.5 rounded-xl bg-bg-2 p-4.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-bold text-ink">{item.label}{locked ? " · 직접 수정" : ""}</span>
                    <span className="text-[11px] text-sub">{item.when}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[28px] font-bold text-ink">{formatDegree(value)}</span>
                    <span className="text-[13px] text-ink-2">{offsetAction(value)}</span>
                    {editing ? (
                      <div className="ml-auto">
                        <Stepper
                          value={value}
                          min={OFFSET_MIN}
                          max={OFFSET_MAX}
                          onChange={(next) => setDraft((current) => ({ ...current, [item.key]: next }))}
                          decreaseLabel={`${item.label} 더 가볍게`}
                          increaseLabel={`${item.label} 더 두껍게`}
                        />
                      </div>
                    ) : null}
                  </div>
                  <OffsetBar value={value} />
                  <span className="text-sm leading-normal text-ink-2">
                    {value > 0 ? item.plus : value < 0 ? item.minus : "평균과 비슷하게 느끼는 편이에요."}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-3 max-md:grid-cols-1">
            {SENSITIVITIES.map((item) => {
              const level = Number(values[item.key] ?? 2);
              const locked = Boolean(preference[item.lockKey]) || (editing && level !== preference[item.key]);
              return (
                <div key={item.key} className="flex flex-col gap-2.5 rounded-xl bg-bg-2 p-4.5">
                  <span className="flex items-center gap-1.5 text-[15px] font-bold text-ink">
                    <span className="flex" style={{ color: item.color }}>
                      <SensitivityIcon kind={item.icon} />
                    </span>
                    {item.label}
                  </span>
                  <span className="text-2xl font-bold text-ink">{SENSITIVITY_WORDS[level]}{locked ? " · 직접 수정" : ""}</span>
                  <SensitivityBar level={level} color={item.color} />
                  <span className="text-sm leading-normal text-ink-2">{item.desc[level]}</span>
                  {editing ? (
                    <Segmented
                      label={`${item.label} 고치기`}
                      value={level}
                      onChange={(next) => setDraft((current) => ({ ...current, [item.key]: next }))}
                      options={[1, 2, 3].map((step) => ({ value: step, label: SENSITIVITY_WORDS[step] }))}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="m-0 text-[15px] font-bold text-ink">AI가 찾은 패턴</h3>
            {traits.length === 0 ? (
              <p className="m-0 text-sm text-sub">아직 찾은 패턴이 없어요. 피드백에 남긴 말이 쌓이면 AI가 정리해요.</p>
            ) : (
              <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 max-md:grid-cols-1">
                {traits.map((trait) => {
                  const rejected = editing ? Boolean(rejectedDraft[trait.preferenceTraitId]) : Boolean(trait.rejected);
                  return (
                    <li
                      key={trait.preferenceTraitId}
                      className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3.5 ${
                        rejected ? "border border-dashed border-border bg-[#FAFAFB]" : "border border-line-2 bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className={`text-sm leading-normal font-medium ${rejected ? "text-sub line-through" : "text-ink"}`}>{trait.content}</span>
                        <span className="text-xs text-sub">{rejected ? "추천에 반영하지 않음" : `근거 피드백 ${trait.evidenceCount}건`}</span>
                      </div>
                      {editing ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-pressed={rejected}
                          onClick={() => setRejectedDraft((current) => ({ ...current, [trait.preferenceTraitId]: !rejected }))}
                        >
                          {rejected ? "다시 반영" : "나랑 안 맞아요"}
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {!editing ? (
            <div className="flex flex-col gap-3 border-t border-line-2 pt-4">
              <h3 className="m-0 text-[15px] font-bold text-ink">최근 바뀐 점</h3>
              {histories.length === 0 ? (
                <p className="m-0 text-sm text-sub">아직 바뀐 점이 없어요.</p>
              ) : (
                <ol className="m-0 flex list-none flex-col p-0">
                  {histories.map((history, index) => {
                    const byAi = history.changedBy === "AI";
                    const last = index === histories.length - 1;
                    return (
                      <li key={history.preferenceHistoryId} className="relative flex gap-3">
                        <div className="relative flex w-2.5 shrink-0 justify-center">
                          <span className={`relative z-10 mt-1.5 size-2.5 rounded-full ${byAi ? "bg-brand" : "bg-sub-2"}`} />
                          {last ? null : <span className="absolute top-4 bottom-0 w-px bg-line" />}
                        </div>
                        <div className={`flex flex-col gap-0.5 text-[13px] ${last ? "" : "pb-3.5"}`}>
                          <span className="text-xs text-sub">
                            {monthDay(history.createdAt)} · <span className={`font-bold ${byAi ? "text-brand-dark" : "text-ink-2"}`}>{byAi ? "AI" : "직접"}</span>
                          </span>
                          <span className="text-ink">
                            {FIELD_LABELS[history.field] || history.field} {historyValue(history.field, history.beforeValue)} → {historyValue(history.field, history.afterValue)}
                            {history.reason ? <span className="text-sub"> ({history.reason})</span> : null}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-2 pt-4">
              <p className="m-0 flex-[1_1_360px] text-[13px] leading-relaxed text-sub">
                직접 고친 값은 &apos;직접 수정&apos;으로 표시돼요. 그 뒤 새 피드백이 3건 모이고, 피드백이 그 값과 분명히 어긋날 때만 AI가 바꿔요.
              </p>
              {editMessage ? <p role="alert" className="m-0 w-full text-sm text-error">{editMessage}</p> : null}
              <div className="flex gap-2">
                <Button variant="secondary" onClick={cancelEdit} disabled={saving}>취소</Button>
                <Button onClick={saveEdit} disabled={saving || summarizing}>{saving ? "저장 중…" : "저장"}</Button>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {preference && feedbackCount < SUMMARY_MIN_FEEDBACKS && !editing ? (
        <section aria-label="AI 체질 준비 중" className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-bg-1 p-7">
          <div className="flex flex-[1_1_420px] flex-col gap-2">
            <h2 className="m-0 text-lg font-bold text-ink">
              {noFeedback ? "아직 내 체질을 알아낼 피드백이 없어요" : `피드백이 ${feedbackCount}건 모였어요`}
            </h2>
            <p className="m-0 text-sm leading-relaxed text-sub">
              {noFeedback
                ? `지금은 가입 때 고른 답(${labelOf(SETTING_FIELDS[1], setting.coldSensitivity)}, ${labelOf(SETTING_FIELDS[2], setting.heatSensitivity)})으로 추천하고 있어요. `
                : ""}
              입고 나간 날 저녁에 피드백을 남기면, 피드백이 3건 모이면 AI가 메모와 그날 상황까지 보고 위의 내 체질을 정리해요.
            </p>
          </div>
          <div className="flex flex-[0_1_240px] flex-col gap-2">
            <span className="text-[13px] font-bold text-ink">피드백 {Math.min(feedbackCount, SUMMARY_MIN_FEEDBACKS)} / {SUMMARY_MIN_FEEDBACKS}건</span>
            <div aria-hidden="true" className="flex gap-1">
              {[0, 1, 2].map((index) => (
                <span key={index} className={`block h-2 flex-1 rounded ${index < feedbackCount ? "bg-brand" : "bg-line"}`} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section aria-label="기본 설정" className="flex flex-col gap-4 border-t border-line pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="m-0 text-lg font-bold text-ink">기본 설정</h2>
          <span className="text-xs text-sub">피드백이 부족한 처음에는 이 값으로 추천을 보정해요.</span>
        </div>
        <div className="grid grid-cols-6 gap-3 max-md:grid-cols-1">
          <div className="col-span-6 flex items-center justify-between gap-3 rounded-xl bg-bg-1 px-4 py-3.5 max-md:col-span-1">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs text-sub">집과 활동 장소 · 요일·시간</span>
              <span className="text-[15px] font-medium text-ink">장소와 일정은 장소 설정에서 고쳐요</span>
            </div>
            <Button variant="text" size="sm" href="/places?returnTo=/profile">수정</Button>
          </div>
          {SETTING_FIELDS.map((field, index) => (
            <div
              key={field.key}
              className={`flex items-center justify-between gap-3 rounded-xl bg-bg-1 px-4 py-3.5 max-md:col-span-1 ${index < 3 ? "col-span-2" : "col-span-3"}`}
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs text-sub">{field.label}</span>
                <span className="text-[15px] font-medium text-ink">{labelOf(field, setting[field.key] || (field.key.startsWith("inner") ? INNER_OWNERSHIP.NONE : null))}</span>
              </div>
              <Button variant="text" size="sm" onClick={() => openSetting(field.key)} disabled={summarizing}>수정</Button>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="계정" className="flex flex-col gap-4 border-t border-line pt-6">
        <h2 className="m-0 text-lg font-bold text-ink">계정</h2>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-bg-1 px-4 py-3.5">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-sub">닉네임 · 비밀번호 · 회원 탈퇴</span>
            <span className="text-[15px] font-medium text-ink">계정 정보는 계정 설정에서 고쳐요</span>
          </div>
          <Button variant="text" size="sm" href="/account">수정</Button>
        </div>
      </section>

      <Modal
        open={Boolean(openField)}
        title={openField?.title}
        onClose={closeSetting}
        footer={(
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeSetting} disabled={settingSaving}>취소</Button>
            <Button onClick={saveSetting} disabled={settingSaving || summarizing}>{settingSaving ? "저장 중…" : "저장"}</Button>
          </div>
        )}
      >
        {openField ? (
          <div className="flex flex-col gap-4">
            <div role="group" aria-label={openField.title} className="flex flex-col gap-2">
              {openField.options.map((option) => {
                const selected = settingDraft === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSettingDraft(option.value)}
                    className={`box-border min-h-10 rounded-[10px] bg-white px-4 text-left text-sm ${
                      selected ? "border-2 border-brand font-bold text-brand-dark" : "border border-border text-ink hover:border-brand"
                    }`}
                  >
                    {selected ? "✓ " : ""}{option.label}
                  </button>
                );
              })}
            </div>
            <p className="m-0 text-xs leading-relaxed whitespace-pre-line text-sub">{openField.hint}</p>
            {settingMessage ? <p role="alert" className="m-0 text-sm text-error">{settingMessage}</p> : null}
          </div>
        ) : null}
      </Modal>
    </main>
  );
}
