"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import api from "@/api/client";
import { Button, WarmthBar } from "@/components/common";
import { CLOTHES_CATEGORIES } from "@/constants";
import { cloToLevel, isPartialWarmth, winterItemLabel } from "@/utils/warmth";
import s from "./Home.module.css";
import { settingsChanged } from "./recommendationChanges";

async function withWarmth(recommendation, signal) {
  if (!recommendation) return null;
  const items = await Promise.all(recommendation.items.map(async (item) => {
    try {
      const detail = await api.get(`/api/clothes/${item.clothesId}`, { baseURL: "", signal });
      return { ...item, clo: detail.clo, winterItem: detail.winterItem };
    } catch {
      return item;
    }
  }));
  return { ...recommendation, items };
}

export default function RecommendationPanel({ situation, unwell, settingsReady, todayPlaceIds, routeChanged = false, onChangesApplied }) {
  const [recommendation, setRecommendation] = useState(null);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  const generation = useRef(null);
  const [appliedSettings, setAppliedSettings] = useState({ situation, unwell: null, todayPlaceIds: null });

  useEffect(() => {
    const controller = new AbortController();
    api.get("/home/recommendation", { baseURL: "", signal: controller.signal })
      .then((data) => withWarmth(data, controller.signal))
      .then((data) => {
        if (controller.signal.aborted) return;
        setRecommendation(data);
        setAppliedSettings((previous) => ({ ...previous, unwell: data?.unwell ?? null }));
        setStatus("ready");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setStatus("error");
        setMessage("추천을 불러오지 못했어요. 다시 시도해 주세요.");
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => () => generation.current?.abort(), []);

  async function generate(forceNew = false) {
    if (pending.current || !settingsReady || status === "loading") return;
    pending.current = true;
    const controller = new AbortController();
    generation.current = controller;
    setStatus("generating");
    setMessage("");
    // Keep the exact submitted settings: edits made during generation remain unapplied.
    const submitted = { situation, unwell, todayPlaceIds: [...(todayPlaceIds || [])] };
    try {
      const data = await api.post("/home/recommendation", {
        recommendationId: !forceNew && recommendation?.situation === situation && recommendation?.unwell === unwell
          ? recommendation.recommendationId : undefined,
        situation, unwell, todayPlaceIds,
      }, { baseURL: "", signal: controller.signal, timeout: 180000 });
      const enriched = await withWarmth(data, controller.signal);
      if (!controller.signal.aborted) {
        setRecommendation(enriched);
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
  }

  const busy = status === "loading" || status === "generating";
  const wear = recommendation?.items.filter((item) => item.role === "WEAR") || [];
  const bring = recommendation?.items.filter((item) => item.role === "BRING") || [];
  const showChangeNotice = routeChanged || settingsChanged(
    { situation, unwell, todayPlaceIds: todayPlaceIds || [] }, appliedSettings, settingsReady,
  );

  return <section aria-labelledby="recommendation-title" aria-busy={busy}>
    <div className={s.heading}><h2 id="recommendation-title">추천 조합</h2><Button variant="text" href="/closet">내 옷장 보기</Button></div>
    {showChangeNotice && <div className={s.changeNotice}>
      <p role="status">오늘 상황이 바뀌었어요. 바뀐 상황에 맞춰 다시 추천할까요?</p>
      <Button type="button" size="sm" disabled={busy || !settingsReady} onClick={() => generate(true)}>{status === "generating" ? "추천 중…" : "새로 추천받기"}</Button>
    </div>}
    {status === "loading" && <p className={s.note} role="status">오늘의 추천을 불러오고 있어요.</p>}
    {status === "error" && <Button variant="text" onClick={() => {
      setMessage(""); setStatus("loading"); setAttempt((value) => value + 1);
    }}>다시 불러오기</Button>}
    {!busy && status !== "error" && !recommendation && <p className={s.note}>옷장에 등록한 옷으로 오늘의 조합을 추천해 드려요. 오늘 상황을 선택하고 추천을 시작해 보세요.</p>}
    <div className={s.clothes}>{wear.map((item) => <article key={item.clothesId}>
      <a className={s.photo} href={`/closet/${item.clothesId}`} aria-label={`${item.name} 옷장 상세 보기`}>
        {item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill sizes="(max-width: 767px) 45vw, 160px" className={s.clothesImage} /> : "사진 없음"}
      </a>
      <p className={s.category}>{CLOTHES_CATEGORIES[item.category]?.label || item.category || "옷"}</p>
      <h3>{item.name}</h3>
      <div className={s.warmth}>{isPartialWarmth(item.category) ? winterItemLabel(item.winterItem) : item.clo != null && <WarmthBar level={cloToLevel(item.clo)} />}</div>
      <p className={s.storage}>{item.storageLocationName || "지정 없음"}</p>
      <div className={s.change}><Button variant="secondary" href={`/closet/${item.clothesId}`}>옷 상세</Button></div>
    </article>)}</div>
    {recommendation && <div className={s.reason}><h3>추천 이유</h3><p>{recommendation.reason || "등록된 추천 이유가 없어요."}</p></div>}
    {bring.length > 0 && <section className={s.bring}><h2>챙겨 가면 좋아요</h2>{bring.map((item) => <div className={s.bringItem} key={item.clothesId}><div><Button variant="text" href={`/closet/${item.clothesId}`}>{item.name}</Button><span>{item.storageLocationName || "지정 없음"}</span></div><p>{item.reason}</p></div>)}</section>}
    {message && <p className={s.note} role="alert">{message}</p>}
    {status === "generating" && <p className={s.note} role="status">옷장과 날씨를 확인해 추천을 만들고 있어요. 잠시 기다려 주세요.</p>}
    <div className={s.actions}><Button variant="text" href="/wear/new">직접 기록하기</Button><Button disabled={busy || status === "error" || !settingsReady} onClick={() => generate()}>{status === "generating" ? "추천 중…" : recommendation ? "다른 조합 보기" : "추천 시작"}</Button></div>
  </section>;
}
