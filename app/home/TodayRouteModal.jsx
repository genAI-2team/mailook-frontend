"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/context/AuthContext";
import { getMyPlaces } from "@/api/placeEditor";
import api from "@/api/client";
import { Button, Modal } from "@/components/common";
import s from "./Home.module.css";

const time = (value) => value?.slice(0, 5) || "시간 미설정";
const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

export default function TodayRouteModal({ onClose, onRecommended, todayPlaceIds, situation, unwell, settingsReady }) {
  const router = useRouter();
  const { user } = useAuth();
  const [places, setPlaces] = useState([]);
  const [selected, setSelected] = useState([]);
  const [original, setOriginal] = useState([]);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  const request = useRef(null);

  useEffect(() => {
    if (!user?.userId) return;
    const controller = new AbortController();
    Promise.all([
      getMyPlaces({ userId: user.userId, signal: controller.signal }),
      api.get("/home/recommendation", { baseURL: "", signal: controller.signal }),
    ]).then(([items, recommendation]) => {
      if (controller.signal.aborted) return;
      const eligible = items.filter((place) => place.placeType === "ACTIVITY");
      const saved = recommendation?.weathers?.map((weather) => weather.placeId) || [];
      const previous = items.filter((place) => place.placeType === "ACTIVITY" && saved.includes(place.placeId)).map((place) => place.placeId);
      const ids = todayPlaceIds ?? (previous.length ? previous : eligible.map((place) => place.placeId));
      setPlaces(items);
      setSelected(ids);
      setOriginal(ids);
      setStatus("ready");
    }).catch(() => {
      if (!controller.signal.aborted) {
        setStatus("error");
        setMessage("오늘 동선을 불러오지 못했어요. 다시 시도해 주세요.");
      }
    });
    return () => controller.abort();
  }, [user?.userId, todayPlaceIds, attempt]);


  const home = places.find((place) => place.placeType === "HOME");
  const changed = !sameIds(selected, original);
  const valid = Boolean(home) && selected.length > 0 && selected.every((id) => places.some((place) => place.placeType === "ACTIVITY" && place.placeId === id));
  const selectedPlaces = places.filter((place) => selected.includes(place.placeId))
    .sort((a, b) => (a.arriveTime || "99").localeCompare(b.arriveTime || "99"));
  const canSubmit = status === "ready" && changed && valid;

  function close() { if (!pending.current) onClose(); }

  async function recommend() {
    if (!canSubmit || pending.current) return;
    pending.current = true;
    setStatus("saving");
    setMessage("");
    const controller = new AbortController();
    request.current = controller;
    const ids = selectedPlaces.map((place) => place.placeId);
    const recommendationRequest = api.post("/home/recommendation", { todayPlaceIds: ids, situation, unwell: settingsReady ? unwell : undefined }, {
      baseURL: "", signal: controller.signal, timeout: 180000,
    });
    onRecommended(ids, recommendationRequest);
  }

  return <Modal open title="오늘 동선 바꾸기" onClose={close} footer={<>
    <Button variant="secondary" disabled={status === "saving"} onClick={close}>취소</Button>
    <Button disabled={!canSubmit} onClick={recommend}>{status === "saving" ? "추천 중…" : "추천 다시 받기"}</Button>
  </>}>
    <p className={s.routeModalIntro}>오늘 갈 활동 장소를 선택해 주세요. 여러 곳을 선택할 수 있어요.<br />오늘 추천에만 적용하고, 원래 일정은 유지해요.</p>
    <div className={s.routeModalHeading}><strong>오늘 갈 곳</strong><Button size="sm" variant="outline" disabled={status === "saving"} onClick={() => { onClose(); router.push("/places"); }}>장소·일정 설정 <span aria-hidden="true">›</span></Button></div>
    {status === "loading" && <p role="status">오늘 동선을 불러오고 있어요.</p>}
    <div className={s.routeModalPlaces}>{places.map((place) => {
      const isHome = place.placeType === "HOME";
      const checked = isHome || selected.includes(place.placeId);
      return <label key={place.placeId} className={`${s.routeModalPlace} ${isHome ? s.routeModalHome : checked ? s.routeModalSelected : ""}`}>
        <input type="checkbox" checked={checked} disabled={isHome || status !== "ready"} aria-label={place.name} className={s.routeModalCheckbox} onChange={() => setSelected((previous) => {
          if (!previous.includes(place.placeId)) return [...previous, place.placeId];
          if (previous.length === 1) return previous;
          return previous.filter((id) => id !== place.placeId);
        })} />
        <div><div className={s.routeModalPlaceName}><strong>{place.name}</strong></div><p>{isHome ? `${time(place.departTime)} 나감 · ${time(place.arriveTime)} 돌아옴 · 출발과 도착이라 뺄 수 없어요` : `${time(place.arriveTime)}~${time(place.leaveTime)}`}</p></div>
      </label>;
    })}</div>
    {status === "ready" && !valid && <p className={s.note}>집과 오늘 갈 활동 장소가 최소 한 곳 필요해요.</p>}
    <div className={s.routeModalSummary}><span>오늘 동선</span><strong>{[home && `${home.name} ${time(home.departTime)}`, ...selectedPlaces.map((place) => `${place.name} ${time(place.arriveTime)}~${time(place.leaveTime)}`), home?.name].filter(Boolean).join(" → ") || "등록된 동선이 없어요."}</strong></div>
    {status === "saving" && <p className={s.note} role="status">바뀐 동선으로 추천을 만들고 있어요.</p>}
    {message && <p className={s.note} role="alert">{message}</p>}
    {status === "error" && <Button variant="text" onClick={() => { setMessage(""); setStatus("loading"); setAttempt((value) => value + 1); }}>다시 불러오기</Button>}
  </Modal>;
}
