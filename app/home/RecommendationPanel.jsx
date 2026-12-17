"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import api from "@/api/client";
import { getClothes } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, Button, ConfirmModal, EmptyState, Loading, Tag, SeasonTag, WarmthBar } from "@/components/common";
import { RECOMMEND_STEPS } from "./loadingSteps";
import { CLOTHES_CATEGORIES } from "@/constants";
import { cloToLevel, isPartialWarmth } from "@/utils/warmth";
import s from "./Home.module.css";
import { settingsChanged } from "./recommendationChanges";
import ClothesChangePanel from "./ClothesChangePanel";

const CATEGORY_ORDER = [
  "OUTER",
  "ONE_PIECE",
  "TOP",
  "BOTTOM",
  "SOCKS",
  "SHOES",
  "ACCESSORY",
  "CARRY_ITEM",
];

async function withWarmth(recommendation, signal) {
  if (!recommendation) return null;
  const items = await Promise.all(recommendation.items.map(async (item) => {
    try {
      const detail = await api.get(`/api/clothes/${item.clothesId}`, { baseURL: "", signal });
      return { ...item, clo: detail.clo, seasonUse: detail.seasonUse, storageLocationName: detail.storageLocationName ?? item.storageLocationName };
    } catch {
      return item;
    }
  }));
  return { ...recommendation, items };
}

export default function RecommendationPanel({
  situation,
  unwell,
  settingsReady,
  todayPlaceIds,
  routeChanged = false,
  routePending = false,
  onChangesApplied,
  onRecommendationChange,
  onWearSavedChange,
}) {
  const router = useRouter();
  const {
  readTodayWearRecord,
  rememberTodayWearRecord,
} = useAuth();
  const [recommendation, setRecommendation] = useState(null);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [changingItem, setChangingItem] = useState(null);
  const [confirmingRecommendation, setConfirmingRecommendation] = useState(null);
  const [wearSaved, setWearSaved] = useState(false);
  // [2026-12-16] 오늘 입은 조합을 저장하면 오늘 상황·몸 상태를 잠그도록 부모(HomePreview)에 알린다.
  useEffect(() => { onWearSavedChange?.(wearSaved); }, [wearSaved, onWearSavedChange]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const selectedIds = useMemo(() => recommendation?.items.map((item) => item.clothesId) ?? [], [recommendation]);
  const pending = useRef(false);
  const generation = useRef(null);
  const lastGenerationForceNew = useRef(false);
  const saveRequest = useRef(null);
  const autoGenerationAttempted = useRef(false);
  // [2026-12-11] 꺼내 입을 수 있는 옷이 한 벌도 없으면 추천을 만들지 않고 옷 등록을 안내한다(첫 가입 등).
  const [closetEmpty, setClosetEmpty] = useState(false);
  const [appliedSettings, setAppliedSettings] = useState({ situation, unwell: null, todayPlaceIds: null });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [savedRecommendation, todayRecord, closetPage] = await Promise.all([
          api.get("/home/recommendation", { baseURL: "", signal: controller.signal }),
          readTodayWearRecord(),
          // 옷장 확인이 실패하면 비었다고 단정하지 않고 지금처럼 추천을 시도한다.
          getClothes({ storageStatus: "AVAILABLE", page: 1, size: 1, signal: controller.signal }).catch(() => null),
        ]);
        // 바꾼 옷은 착용 기록에 저장되므로 같은 추천의 오늘 기록에서 복원한다.
        const displayed = savedRecommendation && todayRecord?.recommendationId === savedRecommendation.recommendationId && todayRecord.clothes?.length
          ? { ...savedRecommendation, items: [
            ...todayRecord.clothes.map((item) => ({ ...item, role: "WEAR" })),
            ...savedRecommendation.items.filter((item) => item.role !== "WEAR"),
          ] }
          : savedRecommendation;
        const data = await withWarmth(displayed, controller.signal);
        if (controller.signal.aborted) return;
        setRecommendation(data);
        setWearSaved(Boolean(todayRecord?.wearRecordId));
        setClosetEmpty(Array.isArray(closetPage?.items) && closetPage.items.length === 0);
        onRecommendationChange?.(data);
        setAppliedSettings((previous) => ({ ...previous, unwell: data?.unwell ?? null }));
        setStatus("ready");
      } catch {
        if (controller.signal.aborted) return;
        setStatus("error");
        setMessage("추천과 오늘 착용 기록을 불러오지 못했어요. 다시 시도해 주세요.");
      }
    }
    load();
    return () => controller.abort();
  }, [attempt, onRecommendationChange, readTodayWearRecord]);

  useEffect(() => () => {
    generation.current?.abort();
    saveRequest.current?.abort();
  }, []);

  const generate = useCallback(async (forceNew = false) => {
    if (pending.current || saveRequest.current || wearSaved || !settingsReady || status !== "ready") return;
    pending.current = true;
    lastGenerationForceNew.current = forceNew;
    const controller = new AbortController();
    generation.current = controller;
    setStatus("generating");
    setChangingItem(null);
    setConfirmingRecommendation(null);
    setMessage("");
    // Keep the exact submitted settings: edits made during generation remain unapplied.
    const submitted = { situation, unwell, todayPlaceIds: [...(todayPlaceIds || [])] };
    try {
      // 상황·몸 상태·동선이 그대로면 같은 추천의 다른 조합(regenerate), 하나라도 바뀌었으면 새로 생성한다.
      const routeChanged = settingsChanged({ situation, unwell, todayPlaceIds: todayPlaceIds || [] },
        { ...appliedSettings, situation, unwell: null }, settingsReady);
      const data = await api.post("/home/recommendation", {
        recommendationId: !forceNew && !routeChanged && recommendation?.situation === situation && recommendation?.unwell === unwell
          ? recommendation.recommendationId : undefined,
        situation, unwell, todayPlaceIds,
      }, { baseURL: "", signal: controller.signal, timeout: 180000 });
      const enriched = await withWarmth(data, controller.signal);
      if (!controller.signal.aborted) {
        setRecommendation(enriched);
        onRecommendationChange?.(enriched);
        setAppliedSettings(submitted);
        onChangesApplied?.();
        setStatus("ready");
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setStatus("ready");
        setMessage(error.response?.data?.message || "추천을 만들지 못했어요. 옷장과 오늘 동선 설정을 확인하고 다시 시도해 주세요.");
      }
    } finally {
      pending.current = false;
    }
  }, [
  wearSaved,
  settingsReady,
  status,
  recommendation,
  situation,
  unwell,
  todayPlaceIds,
  appliedSettings,
  onRecommendationChange,
  onChangesApplied,
]);

useEffect(() => {
  if (
    status !== "ready" ||
    recommendation ||
    !settingsReady ||
    routePending ||
    wearSaved ||
    closetEmpty ||
    autoGenerationAttempted.current
  ) {
    return;
  }

  autoGenerationAttempted.current = true;
  void generate();
}, [
  status,
  recommendation,
  settingsReady,
  routePending,
  wearSaved,
  closetEmpty,
  generate,
]);

  async function saveWearRecord() {
    if (saveRequest.current || busy || wearSaved || confirmingRecommendation !== recommendation || !recommendation) return;
    const controller = new AbortController();
    saveRequest.current = controller;
    setSaving(true);
    setSaveError("");
    try {
      const result = await api.post(`/home/recommendation/${recommendation.recommendationId}/wear-record`, {
        clothesIds: recommendation.items.filter((item) => item.role === "WEAR").map((item) => item.clothesId),
      }, { baseURL: "", signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!result?.wearRecordId) throw new Error("저장 결과를 확인하지 못했어요. 다시 시도해 주세요.");
      
      rememberTodayWearRecord({
  ...result,
  recommendationId: recommendation.recommendationId,
  situation: recommendation.situation,
  innerTopLevel: recommendation.innerTopLevel ?? "NONE",
  innerBottomLevel: recommendation.innerBottomLevel ?? "NONE",
  feedbackDone: false,
  clothes: recommendation.items.filter(
    (item) => item.role === "WEAR"
  ),
});
      setWearSaved(true);
      setChangingItem(null);
      setConfirmingRecommendation(null);
    } catch (error) {
      if (!controller.signal.aborted) setSaveError(error.response?.data?.message || error.message || "착용 기록을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      if (saveRequest.current === controller) saveRequest.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  const innerTopGuide = {
    THIN: {
      name: "얇은 내의 상의",
      example: "히트텍",
    },
    THICK: {
      name: "두꺼운 내의 상의",
      example: "기모, 내복",
    },
  }[recommendation?.innerTopLevel];
  
  const innerBottomGuide = {
  THIN: {
    name: "얇은 내의 하의",
    example: "히트텍",
  },
  THICK: {
    name: "두꺼운 내의 하의",
    example: "기모, 내복",
  },
}[recommendation?.innerBottomLevel];

  const busy = routePending || status === "loading" || status === "generating";
  const wear = (recommendation?.items ?? [])
  .filter((item) => item.role === "WEAR")
  .sort((a, b) => {
    const aIndex = CATEGORY_ORDER.indexOf(a.category);
    const bIndex = CATEGORY_ORDER.indexOf(b.category);

    return (aIndex === -1 ? CATEGORY_ORDER.length : aIndex)
      - (bIndex === -1 ? CATEGORY_ORDER.length : bIndex);
  });
  
  // 핏 확인하기: 지금 보이는 입는 옷과 추천 ID를 넘겨 그 화면에서 '다른 조합 보기'(regenerate)를 쓸 수 있게 한다. 입기로 저장한 뒤에는 버튼을 숨긴다.
  const previewParams = new URLSearchParams();
  if (recommendation?.recommendationId) previewParams.append("recommendationId", recommendation.recommendationId);
  wear.forEach((item) => previewParams.append("clothesId", item.clothesId));
  const previewHref = previewParams.size ? `/preview?${previewParams}` : "/preview";
  // [2026-12-16] 오늘 입은 조합을 저장한 뒤에는 상황이 바뀌어도 새 추천 안내를 띄우지 않는다.
  const showChangeNotice = !wearSaved && (routeChanged || settingsChanged(
    { situation, unwell, todayPlaceIds: todayPlaceIds || [] }, appliedSettings, settingsReady,
  ));

  // 오늘 추천이나 착용 기록이 이미 있으면 옷장이 비어도 그대로 보여 준다.
  const showClosetEmpty = closetEmpty && !recommendation && !wearSaved;

  return <section aria-labelledby="recommendation-title" aria-busy={busy || saving}>
    <div className={s.heading}><h2 id="recommendation-title">{wearSaved ? "오늘 입은 조합" : "추천 조합"}</h2>{!wearSaved && !showClosetEmpty && <Button variant="text" pad="none" onClick={() => router.push(previewHref)}>핏 확인하기</Button>}</div>
    {busy ? <div className={s.recommendationLoading}>
      <Loading variant="cards" overlay count={8} steps={RECOMMEND_STEPS} message="날씨와 내 옷장을 함께 보고 있어요." />
    </div> : showClosetEmpty ? <div className={s.recommendationLoading}>
      <EmptyState title="아직 옷장이 비어 있어요" description={<>아우터, 상의, 하의를 한 벌 이상씩 등록하면<br />오늘 날씨에 맞는 조합을 추천해 드려요.</>} actionLabel="옷 등록하러 가기" actionHref="/closet/new" />
    </div> : <>
    {showChangeNotice && <div className={s.changeNotice}>
      <p role="status">오늘 상황이 바뀌었어요. 바뀐 상황에 맞춰 다시 추천할까요?</p>
      <Button disabled={busy || saving || wearSaved || status !== "ready" || !settingsReady} onClick={() => generate(true)}>{status === "generating" ? "추천 중…" : "새로 추천받기"}</Button>
    </div>}
    {status === "error" && <AlertBox title="추천과 오늘 착용 기록을 불러오지 못했어요." message="잠시 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => {
      setMessage(""); setStatus("loading"); setAttempt((value) => value + 1);
    }} />}

    {(innerTopGuide || innerBottomGuide) && (
  <div className={s.innerGuide}>
    <div className={s.innerGuideRow}>
      <Tag tone="brand">안에 입기</Tag>

      <p>
        {innerTopGuide && (
          <span>
            <strong>{innerTopGuide.name}</strong>
            ({innerTopGuide.example})
          </span>
        )}

        {innerTopGuide && innerBottomGuide && " · "}

        {innerBottomGuide && (
          <span>
            <strong>{innerBottomGuide.name}</strong>
            ({innerBottomGuide.example})
          </span>
        )}

        를 안에 입으세요.
      </p>
    </div>

    <p className={s.innerGuideDescription}>
      가진 내의 기준 · 오늘 추천의 보온 계산에 포함했어요
    </p>
  </div>
)}

    <div className={s.clothes}>{wear.map((item) => <Fragment key={item.clothesId}><article>
      <button type="button" className={`${s.photo} w-full cursor-pointer`} onClick={() => router.push(`/closet/${item.clothesId}`)} aria-label={`${item.name} 옷장 상세 보기`}>
        {item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill sizes="(max-width: 767px) 45vw, 160px" className={s.clothesImage} /> : "사진 없음"}
      </button>
      <div className={s.cardText}>
      <p className={s.category}>{CLOTHES_CATEGORIES[item.category]?.label || item.category || "옷"}</p>
      <h3 className={s.cardName} title={item.name}>{item.name}</h3>
      <div className={s.warmth}>{isPartialWarmth(item.category) ? <SeasonTag seasonUse={item.seasonUse} /> : item.clo != null && <WarmthBar level={cloToLevel(item.clo)} />}</div>
      <p className={s.storage}>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" width="12" height="12">
          <path d="M12.5 6.5c0 3.2-4.5 7-4.5 7s-4.5-3.8-4.5-7a4.5 4.5 0 1 1 9 0Z" />
          <circle cx="8" cy="6.5" r="1.4" />
        </svg>
        <span className="sr-only">보관 위치 </span>
        {item.storageLocationName || "지정 없음"}
      </p>
      </div>
      {!wearSaved && <div className={s.change}><Button variant={changingItem?.clothesId === item.clothesId ? "primary" : "secondary"} size="sm" pad="tight" disabled={saving} aria-expanded={changingItem?.clothesId === item.clothesId} onClick={() => setChangingItem((previous) => previous?.clothesId === item.clothesId ? null : item)}>바꾸기</Button></div>}
    </article>
    {/* 바꾸기 패널은 누른 옷 바로 뒤에 두고 한 줄 전체를 차지한다. 같은 줄의 나머지 옷은 dense 배치로 앞줄을 채운다. */}
    {changingItem?.clothesId === item.clothesId && <div className={s.changeSlot}><ClothesChangePanel key={`${recommendation.recommendationId}-${changingItem.clothesId}`} recommendationId={recommendation.recommendationId} item={changingItem} selectedIds={selectedIds} onClose={() => setChangingItem(null)} onSelect={(candidate) => {
      const updated = { ...recommendation, items: recommendation.items.map((item) => item.clothesId === changingItem.clothesId ? { ...item, ...candidate, originalClothesId: item.originalClothesId ?? item.clothesId } : item) };
      setRecommendation(updated);
      onRecommendationChange?.(updated);
      setChangingItem(null);
    }} /></div>}
    </Fragment>)}</div>
    {recommendation && <div className={s.reason}><h3>추천 이유</h3><p>{recommendation.reason || "등록된 추천 이유가 없어요."}</p></div>}
    {message && status !== "error" && <AlertBox title="추천을 만들지 못했어요." message={message} actionLabel="다시 시도" onAction={() => generate(lastGenerationForceNew.current)} />}
    <div className={s.actions}>
      {/* [2026-12-11] 오늘 착용 기록을 저장한 뒤에는 직접 기록하기를 숨긴다(추천을 골랐든 직접 기록했든). */}
      {!wearSaved ? <div className={s.directRecord}>
        <span>다른 옷을 입으셨나요? <span aria-hidden="true">→</span></span>
        <Button variant="text" size="sm" pad="none" onClick={() => router.push("/wear/new")}>직접 기록하기</Button>
      </div> : <div />}
      <div>
        {recommendation && !wearSaved && <Button variant="secondary" disabled={busy || saving || status === "error" || !settingsReady} onClick={() => generate()}>{status === "generating" ? "추천 중…" : "다른 조합 보기"}</Button>}
        {(recommendation || wearSaved) && <Button variant="outline" disabled={busy || saving || wearSaved} onClick={() => { setSaveError(""); setConfirmingRecommendation(recommendation); }}>{wearSaved ? "오늘 기록 저장 완료" : "이걸로 입을게요"}</Button>}
      </div>
    </div>
    </>}
    <ConfirmModal open={!busy && !wearSaved && confirmingRecommendation != null && confirmingRecommendation === recommendation}
      title="이 조합으로 입을까요?" message={<div aria-busy={saving}>
        <p>선택한 조합을 저장하면 수정할 수 없어요.</p>
        {saveError && <p className={`${s.note} ${s.error}`} role="alert">{saveError}</p>}
      </div>} confirmLabel={saving ? "저장 중…" : "저장"} onCancel={() => { if (!saveRequest.current) setConfirmingRecommendation(null); }} onConfirm={saveWearRecord} />
  </section>;
}
