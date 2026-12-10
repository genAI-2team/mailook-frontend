"use client";

// 장소·일정 설정 로직 — 2026-11-30 15:11 KST.
// 실행 흐름: 1 로그인 확인 → 2 상태 준비 → 3 목록 조회 → 4 장소 선택/추가 →
// 5 입력 변경 → 6 주소 검색·좌표 선택 → 7 저장·목록 갱신 → 8 삭제 → 9 화면 표시.

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { BackLink, Button, Chip, ConfirmModal, EmptyState, Input, Modal, Segmented } from "@/components/common";
import { PLACE_TYPE, PLACE_ENVIRONMENT, PLACE_DAYS, PLACE_ENVIRONMENTS, PLACE_INDOOR_TEMPS } from "@/constants";
import { useAuth } from "@/app/context/AuthContext";
import { getMyPlaces, saveMyPlace, deleteMyPlace } from "@/api/placeEditor";
import { searchPlaceAddresses } from "../place-form.mjs";
import styles from "./pupdate.module.css";
import PlaceTimeInput from "../PlaceTimeInput";

const blank = () => ({ name: "", address: "", latitude: null, longitude: null, days: [],
  departTime: "", arriveTime: "", leaveTime: "", environment: "", indoorTemp: "" });
const errorMessage = (error) => error.response?.data?.message || error.message || "요청에 실패했습니다.";
const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI"];
// 프로토타입 문구에 맞춰 '둘 다'는 무엇과 무엇인지 함께 적는다.
const ENVIRONMENT_OPTIONS = PLACE_ENVIRONMENTS.map(([value, label]) => ({
  value, label: value === PLACE_ENVIRONMENT.MIXED ? "실내·야외 둘 다" : label,
}));

// 요일 목록을 화면 문구로 바꾼다. 월~금 다섯 날이면 '평일'로 줄인다.
function daysText(days = []) {
  if (days.length === WEEKDAYS.length && WEEKDAYS.every((day) => days.includes(day))) return "평일";
  return PLACE_DAYS.filter(([day]) => days.includes(day)).map(([, label]) => label).join("·");
}

// 같은 요일에 다른 활동 장소와 시간이 겹치는지 찾는다. 겹쳐도 저장은 할 수 있어서 안내만 한다.
function findOverlap(input, places, selectedId) {
  if (!input.arriveTime || !input.leaveTime || !input.days.length) return null;
  for (const place of places) {
    if (place.placeId === selectedId || place.placeType === PLACE_TYPE.HOME) continue;
    const days = (place.days ?? []).filter((day) => input.days.includes(day));
    const start = [input.arriveTime, (place.arriveTime ?? "").slice(0, 5)].sort().at(-1);
    const end = [input.leaveTime, (place.leaveTime ?? "").slice(0, 5)].sort().at(0);
    if (days.length && start && end && start < end) {
      return `${daysText(days)} ${start}~${end}이 ${place.name} 시간과 겹쳐요. 저장은 할 수 있어요.`;
    }
  }
  return null;
}

export default function PlaceUpdate({ returnTo = "/" }) {
  const router = useRouter();
  // 1. 공통 로그인 정보를 받는다. 계정이 바뀌면 key를 바꿔 이전 회원의 화면 상태를 폐기한다.
  const { user, isRestoring } = useAuth();
  return <Editor key={user?.userId ?? "guest"} user={user} isRestoring={isRestoring} />;
}

function Editor({ user, isRestoring }) {
  // 2. 목록, 선택 장소, 오른쪽 입력값, 통신 상태와 지도 상태를 각각 준비한다.
  const [places, setPlaces] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [formRevision, setFormRevision] = useState(0);
  const [input, setInput] = useState(blank);
  const [loaded, setLoaded] = useState(false);
  const [connected, setConnected] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});
  const [ready, setReady] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // 장소 검색 창: 검색어, 결과, 고른 결과와 그 동 단위 주소
  const [search, setSearch] = useState(null);
  const container = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const previewContainer = useRef(null);
  const previewMap = useRef(null);
  const previewMarker = useRef(null);
  const searchVersion = useRef(0);
  const active = useRef(true);
  const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY;
  const selected = places.find((place) => place.placeId === selectedId);
  const home = selected?.placeType === PLACE_TYPE.HOME;
  const adding = loaded && selectedId == null;
  const overlap = home ? null : findOverlap(input, places, selectedId);
  const picked = search && search.pick != null ? search.items.at(search.pick) : undefined;

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; marker.current?.setMap(null); };
  }, []);

  function populate(place) {
    // 시간 컴포넌트의 드롭다운 상태도 선택한 장소/빈 양식에 맞춰 다시 초기화한다.
    setFormRevision((previous) => previous + 1);
    // 4. 왼쪽 카드 선택 시 오른쪽에 값을 복사한다. null이면 신규 등록용으로 모두 비운다.
    // 진행 중인 주소 검색도 무효화하므로 이전 장소의 검색 결과가 새 양식을 덮어쓰지 않는다.
    searchVersion.current++;
    setSelectedId(place?.placeId ?? null);
    setInput(place ? { ...blank(), ...place,
      departTime: (place.departTime ?? "").slice(0, 5),
      arriveTime: (place.arriveTime ?? "").slice(0, 5),
      leaveTime: (place.leaveTime ?? "").slice(0, 5),
      days: place.days ?? [], environment: place.environment ?? "", indoorTemp: place.indoorTemp ?? "" } : blank());
    setErrors({}); setSearch(null); setMessage("");
  }

  useEffect(() => {
    if (!user || isRestoring) return;
    // 3. JWT를 자동 첨부해 GET /api/places를 요청한다. 서버가 본인 소유 장소만 조회한다.
    // HOME을 먼저 선택하며 days는 place_schedules의 삭제되지 않은 요일이다.
    const controller = new AbortController();
    getMyPlaces({ userId: user.userId, signal: controller.signal }).then((items) => {
      if (controller.signal.aborted) return;
      // [2026-12-10] 집이 없으면 이 화면에서는 집을 만들 수 없으니(활동 장소 추가만 있음) 가입용 장소 보완 화면으로 보낸다.
      // 저장 후에는 들어온 곳(내 설정이면 /profile)으로 돌아간다.
      if (!items.some((place) => place.placeType === PLACE_TYPE.HOME)) {
        router.replace(`/places?mode=complete-places&returnTo=${encodeURIComponent(returnTo)}`);
        return;
      }
      setPlaces(items);
      populate(items.find((place) => place.placeType === PLACE_TYPE.HOME) ?? items[0]);
      setLoaded(true);
      setConnected(true);
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setLoaded(true);
        setConnected(false);
        setMessage(`장소 조회 API 연결 전입니다. 입력 양식만 확인할 수 있으며 저장되지 않습니다. (${errorMessage(error)})`);
      }
    });
    return () => controller.abort();
  }, [user, isRestoring, loadAttempt]);

  useEffect(() => {
    if (!ready) return;
    // 6-3. 선택된 장소의 DB 위도·경도로 핀을 갱신한다. 신규 양식이면 이전 핀을 지운다.
    marker.current?.setMap(null);
    marker.current = null;
    if (input.latitude == null || input.longitude == null) return;
    const position = new window.kakao.maps.LatLng(Number(input.latitude), Number(input.longitude));
    marker.current = new window.kakao.maps.Marker({ map: map.current, position });
    map.current.setCenter(position);
    map.current.setLevel(4);
  }, [ready, input.latitude, input.longitude]);

  useEffect(() => {
    // 6-4. 검색 창의 지도 미리보기. 창이 열려 있는 동안만 지도를 만들고, 고른 결과에 핀을 둔다.
    if (!ready || !search || !previewContainer.current) return;
    if (!previewMap.current) {
      previewMap.current = new window.kakao.maps.Map(previewContainer.current, {
        center: new window.kakao.maps.LatLng(37.5665, 126.978), level: 4,
      });
    }
    // 결과 목록이 생기면 지도 칸 너비가 바뀌므로 크기를 다시 잰다.
    previewMap.current.relayout();
    previewMarker.current?.setMap(null);
    previewMarker.current = null;
    if (!picked) return;
    const position = new window.kakao.maps.LatLng(Number(picked.y), Number(picked.x));
    previewMarker.current = new window.kakao.maps.Marker({ map: previewMap.current, position });
    previewMap.current.setCenter(position);
  }, [ready, search, picked]);

  // 지도를 움직인 뒤 핀 위치로 다시 가운데를 맞춘다.
  function recenter(targetMap, targetMarker) {
    const position = targetMarker.current?.getPosition();
    if (targetMap.current && position) targetMap.current.panTo(position);
  }

  function initializeMap() {
    // 6-1. 지도 SDK 로딩이 끝나면 지도 인스턴스를 한 번만 만든다.
    window.kakao.maps.load(() => {
      if (!active.current || !container.current || map.current) return;
      map.current = new window.kakao.maps.Map(container.current, {
        center: new window.kakao.maps.LatLng(37.5665, 126.978), level: 4,
      });
      setReady(true);
    });
  }

  function change(field, value) {
    // 5. 이름·시간·요일·환경 입력을 상태에 반영한다. 주소를 직접 바꾸면 기존 좌표는 무효화한다.
    if (field === "address") searchVersion.current++;
    setInput((previous) => ({ ...previous, [field]: value,
      ...(field === "address" ? { latitude: null, longitude: null } : {}),
      ...(field === "environment" && value === PLACE_ENVIRONMENT.OUTDOOR ? { indoorTemp: "" } : {}) }));
    setErrors((previous) => ({ ...previous, [field]: "", ...(field === "environment" ? { indoorTemp: "" } : {}) }));
    setMessage("");
  }

  async function runSearch(query) {
    // 6-2. 검색 창에서 장소 이름이나 주소로 찾는다. 창을 닫거나 다시 검색하면 늦게 온 결과는 버린다.
    const version = ++searchVersion.current;
    setSearch({ query, items: [], pick: null, dong: "", status: "검색하고 있어요." });
    if (!query.trim()) { setSearch({ query, items: [], pick: null, dong: "", status: "" }); return; }
    try {
      const items = await searchPlaceAddresses(window.kakao.maps.services, query);
      if (!active.current || version !== searchVersion.current) return;
      setSearch({ query, items, pick: null, dong: "", status: items.length ? "" : "검색 결과가 없어요. 장소 이름의 핵심 단어나 도로명·지번 주소로 다시 검색해 주세요." });
      if (items.length) pickResult(0, items, query, version);
    } catch (error) {
      if (active.current && version === searchVersion.current) setSearch({ query, items: [], pick: null, dong: "", status: errorMessage(error) });
    }
  }

  function openSearch() {
    if (!ready) { setMessage("지도가 준비된 후 검색해 주세요."); return; }
    runSearch(input.address);
  }

  function closeSearch() {
    searchVersion.current++;
    previewMarker.current?.setMap(null);
    previewMarker.current = null;
    previewMap.current = null;
    setSearch(null);
  }

  function pickResult(index, items = search?.items, query = search?.query, version = searchVersion.current) {
    // 6-2-1. 결과를 고르면 동 단위 주소를 미리 확인해 '저장할 위치'로 보여준다.
    const result = items.at(index);
    setSearch((previous) => ({ ...(previous ?? { query, items }), items, query, pick: index, dong: "" }));
    const { services } = window.kakao.maps;
    new services.Geocoder().coord2RegionCode(Number(result.x), Number(result.y), (regions, status) => {
      if (!active.current || version !== searchVersion.current) return;
      const region = status === services.Status.OK && regions.find((item) => item.region_type === "B");
      const dong = region ? [region.region_1depth_name, region.region_2depth_name, region.region_3depth_name].filter(Boolean).join(" ") : "";
      setSearch((previous) => previous && previous.pick === index ? { ...previous, dong } : previous);
    });
  }

  function confirmSearch() {
    // 6-2-2. '이 위치로 정하기': 동 단위 주소와 좌표를 저장 가능한 상태로 만든다.
    if (!picked || !search.dong) return;
    // DB의 좌표 정밀도와 동일하게 소수점 둘째 자리로 저장한다.
    setInput((previous) => ({ ...previous, address: search.dong,
      latitude: Number(Number(picked.y).toFixed(2)), longitude: Number(Number(picked.x).toFixed(2)) }));
    setErrors((previous) => ({ ...previous, address: "" }));
    setMessage("");
    closeSearch();
  }

  async function save(event) {
    // 7-1. 중복 제출을 막고 필수 입력을 검증한다. HOME은 요일·환경·실내 온도를 검사하지 않는다.
    event.preventDefault();
    if (busy || !loaded || !user) return;
    if (!connected) {
      setMessage("백엔드 연결 전입니다. 현재 입력 내용은 서버에 저장되지 않습니다.");
      return;
    }
    const next = {};
    if (!input.name.trim()) next.name = "이름을 입력해 주세요.";
    if (!input.address.trim() || input.latitude == null || input.longitude == null) next.address = "위치를 검색하고 결과를 선택해 주세요.";
    if (!home && !input.days.length) next.days = "가는 요일을 선택해 주세요.";
    if (!input.arriveTime || !(home ? input.departTime : input.leaveTime)) next.time = "도착·출발 시간을 입력해 주세요.";
    if (!home && !input.environment) next.environment = "주로 머무는 곳을 선택해 주세요.";
    if (!home && input.environment !== PLACE_ENVIRONMENT.OUTDOOR && !input.indoorTemp) next.indoorTemp = "실내 온도를 선택해 주세요.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true); setMessage(""); searchVersion.current++;
    try {
      // 7-2. 신규는 POST /api/places, 수정은 PUT /api/places/{placeId}로 전송한다.
      // 서버가 places와 place_schedules를 함께 저장한 후 갱신된 전체 목록을 반환한다.
      const items = await saveMyPlace(selectedId, {
        place_type: home ? PLACE_TYPE.HOME : PLACE_TYPE.ACTIVITY, name: input.name.trim(), address: input.address,
        latitude: input.latitude, longitude: input.longitude,
        depart_time: home ? input.departTime : null, arrive_time: input.arriveTime,
        leave_time: home ? null : input.leaveTime, environment: home ? null : input.environment,
        indoor_temp: home || input.environment === PLACE_ENVIRONMENT.OUTDOOR ? null : input.indoorTemp,
        schedules: home ? [] : input.days.map((day_of_week) => ({ day_of_week })),
      }, user.userId);
      if (!active.current) return;
      // 7-3. 저장된 새 장소를 왼쪽에 표시하고 그 카드를 선택한다. 수정은 기존 선택을 유지한다.
      setPlaces(items);
      populate(items.find((place) => place.placeId === selectedId) ?? items.find((place) => !places.some((old) => old.placeId === place.placeId)));
      setMessage("저장되었습니다.");
    } catch (error) { if (active.current) setMessage(errorMessage(error)); }
    finally { if (active.current) setBusy(false); }
  }

  async function remove() {
    // 8. HOME은 호출하지 않는다. 확인 창에서 '삭제'를 누르면 서버에서 두 테이블의 deleted_at만 기록한다.
    // 성공한 뒤 목록에서 제외하며 실패 시 현재 장소와 입력 내용을 유지한다.
    if (home || selectedId == null || busy) return;
    setBusy(true); searchVersion.current++;
    try {
      await deleteMyPlace(selectedId);
      if (!active.current) return;
      const items = places.filter((place) => place.placeId !== selectedId);
      setPlaces(items); populate(items.find((place) => place.placeType === "HOME") ?? items[0]);
      setMessage("장소가 삭제되었습니다.");
    } catch (error) { if (active.current) setMessage(errorMessage(error)); }
    finally { if (active.current) { setBusy(false); setDeleting(false); } }
  }

  function placeCard(place) {
    return <button type="button" key={place.placeId} className={`${styles.placeCard} ${selectedId === place.placeId ? styles.selected : ""}`}
      aria-pressed={selectedId === place.placeId} data-event-id={`selectPlace-${place.placeId}`} disabled={busy} onClick={() => populate(place)}>
      <span className={styles.cardHeading}><span className={styles.cardName}>{place.name}</span>
        <span className={`${styles.badge} ${place.placeType === PLACE_TYPE.HOME ? styles.badgeHome : ""}`}>{place.placeType === PLACE_TYPE.HOME ? "집" : "활동 장소"}</span></span>
      <span className={styles.cardAddress}>{place.address || "위치 정보 없음"}</span>
      <span className={styles.cardSchedule}>{place.placeType === PLACE_TYPE.HOME
        ? `${(place.departTime ?? "").slice(0, 5)} 나감 · ${(place.arriveTime ?? "").slice(0, 5)} 돌아옴`
        : `${daysText(place.days)} ${(place.arriveTime ?? "").slice(0, 5)}~${(place.leaveTime ?? "").slice(0, 5)}`}</span>
    </button>;
  }

  // 9. 같은 화면에서 HOME/활동 장소를 구분한다. HOME은 삭제 버튼 대신 안내문을 표시한다.
  return <main className={styles.page} data-screen-id="placeUpdate" lang="ko">
    <header className={styles.heading}>
      <BackLink href="/profile">내 설정</BackLink>
      <h1>장소·일정 설정</h1>
      <p className={styles.lead}>활동 장소마다 가는 요일과 시간을 정하면, 그날 들르는 곳을 시간 순서대로 이어 동선과 날씨를 계산해요.</p>
    </header>
    <div className={styles.layout}>
    <aside className={styles.sidebar} aria-label="내 장소">
      {/* 4-1. 활동 장소 추가는 populate(null)을 호출해 오른쪽 양식과 선택 상태를 초기화한다. */}
      <div className={styles.listHeading}><h2>내 장소</h2><Button variant="secondary" data-event-id="addPlace" disabled={!loaded || busy} onClick={() => populate(null)}>+ 활동 장소 추가</Button></div>
      {places.filter((place) => place.placeType === PLACE_TYPE.HOME).map(placeCard)}
      {/* 집과 활동 장소를 구분선과 이름으로 나눈다. */}
      {(places.some((place) => place.placeType !== PLACE_TYPE.HOME) || adding) && <p className={styles.groupLabel}>활동 장소</p>}
      {places.filter((place) => place.placeType !== PLACE_TYPE.HOME).map(placeCard)}
      {/* 추가 중인 장소는 저장 전까지 목록 끝에 임시 카드로 보여준다. */}
      {adding && connected && <div className={`${styles.placeCard} ${styles.selected}`} aria-current="true">
        <span className={styles.cardHeading}><span className={styles.cardName}>{input.name.trim() || "새 활동 장소"}</span><span className={styles.badge}>활동 장소</span></span>
        <span className={styles.cardAddress}>{input.address || "위치를 검색해 주세요"}</span>
      </div>}
      {loaded && !places.length && !adding && <div className={styles.empty}><EmptyState title={connected ? "등록된 장소가 없어요" : "장소 목록을 불러올 수 없어요"} description={connected ? "활동 장소 추가를 눌러 새 장소를 입력해 주세요." : "장소 조회 API 연결 후 로그인한 회원의 장소가 표시됩니다."} /></div>}
    </aside>
    <section className={styles.editor} aria-label="장소 수정">
      <h2>{adding ? "장소 추가" : "장소 수정"}</h2>
      {isRestoring ? <p className={styles.help}>로그인 정보 확인 중…</p> : !user ? <p className={styles.help}>로그인 후 이용해 주세요.</p> : !loaded && <p className={styles.help}>장소 정보를 불러오는 중입니다.</p>}
      <form onSubmit={save} className={styles.form}>
        <fieldset disabled={!loaded || busy || !user} className={styles.form}>
          <div className={styles.name}><Input label="이름" name="name" value={input.name} maxLength={30} placeholder="예: 직장, 학교, 학원" error={errors.name} onChange={(event) => change("name", event.target.value)} /></div>
          {!home && <fieldset><legend>가는 요일</legend>
            <div className={styles.days}>{PLACE_DAYS.map(([day, label]) => <Chip key={day} selected={input.days.includes(day)} showCheck
              onClick={() => change("days", input.days.includes(day) ? input.days.filter((value) => value !== day) : [...input.days, day])}>{label}</Chip>)}</div>
            {errors.days && <p role="alert" className={styles.error}>{errors.days}</p>}
          </fieldset>}
          <div className={styles.times}>
            <PlaceTimeInput key={`${formRevision}-start`} id="pupdate-start" label={home ? "나가는 시간" : "도착 시간"} name={home ? "departTime" : "arriveTime"} value={home ? input.departTime : input.arriveTime} onChange={(value) => change(home ? "departTime" : "arriveTime", value)} />
            <PlaceTimeInput key={`${formRevision}-end`} id="pupdate-end" label={home ? "돌아오는 시간" : "떠나는 시간"} name={home ? "arriveTime" : "leaveTime"} value={home ? input.arriveTime : input.leaveTime} onChange={(value) => change(home ? "arriveTime" : "leaveTime", value)} />
          </div>
          {errors.time && <p role="alert" className={styles.error}>{errors.time}</p>}
          {overlap && <p role="status" className={styles.overlap}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l9.5 17h-19z" /><path d="M12 10v4.5M12 17.5v.01" /></svg>
            {overlap}</p>}
          {!home && <p className={styles.help}>같은 요일에 여러 장소를 등록할 수 있어요. 시간 순서대로 이어서 그날 동선을 만들어요.</p>}
          <div className={styles.search}><Input label="위치" value={input.address} maxLength={100} placeholder="장소 이름이나 주소로 검색" error={errors.address} onChange={(event) => change("address", event.target.value)}
            onClear={() => change("address", "")}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); openSearch(); } }} />
            <Button variant="secondary" disabled={!ready} data-event-id="searchAddress" onClick={openSearch}>검색</Button></div>
          <div className={styles.map}><div ref={container} className={styles.canvas} role="region" aria-label="장소 지도" />
            {(!ready || input.latitude == null) && <div className={styles.placeholder}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
              <p>{!appKey ? "지도 설정 후 위치를 표시할 수 있습니다." : !ready ? "지도를 불러오는 중입니다." : "카카오 지도 · 검색한 장소를 핀으로 표시"}</p></div>}
            {ready && input.latitude != null && <PinButton onClick={() => recenter(map, marker)} />}</div>
          <p className={styles.help}>주소는 동 단위까지만 저장하고 상세 주소는 저장하지 않아요.</p>
          {!home && <fieldset><legend>주로 머무는 곳</legend><Segmented label="주로 머무는 곳" options={ENVIRONMENT_OPTIONS} value={input.environment} onChange={(value) => change("environment", value)} />
            {errors.environment && <p role="alert" className={styles.error}>{errors.environment}</p>}<p className={styles.help}>야외면 머무는 동안의 날씨도 추천에 반영해요.</p></fieldset>}
          {!home && input.environment !== PLACE_ENVIRONMENT.OUTDOOR && <fieldset><legend>실내 온도</legend><Segmented label="실내 온도" options={PLACE_INDOOR_TEMPS.map(([value, label]) => ({ value, label }))} value={input.indoorTemp} onChange={(value) => change("indoorTemp", value)} />
            {errors.indoorTemp && <p role="alert" className={styles.error}>{errors.indoorTemp}</p>}</fieldset>}
          <div className={styles.actions}>{selectedId != null && !home ? <Button variant="danger" pad="none" data-event-id="deletePlace" onClick={() => setDeleting(true)} className="p-0!">이 장소 삭제</Button> : <span className={styles.help}>{home ? "집은 삭제할 수 없어요." : ""}</span>}<Button type="submit" data-event-id="savePlace">{busy ? "처리 중…" : "저장"}</Button></div>
        </fieldset>
      </form>
      {message && <p className={styles.help} role="status">{message}</p>}
      {!connected && user && !isRestoring && message && <Button variant="secondary" onClick={() => setLoadAttempt((value) => value + 1)}>다시 불러오기</Button>}
    </section>
    </div>

    <Modal open={Boolean(search)} wide title="장소 검색" titleAside="주소는 동 단위, 좌표는 약 1km 단위로만 저장해요" onClose={closeSearch}
      footer={<>{search?.dong && <span className="mr-auto self-center text-sm text-sub">저장할 위치 <b className="font-bold text-ink">{search.dong}</b></span>}
        <Button variant="secondary" onClick={closeSearch}>취소</Button>
        <Button disabled={!picked || !search?.dong} onClick={confirmSearch}>이 위치로 정하기</Button></>}>
      {search && <div className="flex flex-col gap-4">
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); runSearch(search.query); }}>
          <div className="min-w-0 flex-1"><Input aria-label="검색어" value={search.query} maxLength={100} placeholder="장소 이름이나 주소로 검색"
            onChange={(event) => setSearch((previous) => ({ ...previous, query: event.target.value }))}
            onClear={() => setSearch((previous) => ({ ...previous, query: "" }))} /></div>
          <Button type="submit" variant="secondary">검색</Button>
        </form>
        <div className="flex gap-4 max-md:flex-col">
          {(search.status || search.items.length > 0) && <div role="listbox" aria-label="검색 결과" className="flex max-h-90 w-70 shrink-0 flex-col gap-2 overflow-auto max-md:w-full">
            {search.status && <p className="m-0 text-sm text-sub" role="status">{search.status}</p>}
            {search.items.map((result, index) => {
              const on = search.pick === index;
              return <button type="button" role="option" key={`${result.id ?? index}`} aria-selected={on} onClick={() => pickResult(index)}
                className={`box-border flex shrink-0 cursor-pointer flex-col gap-0.5 rounded-[10px] bg-white px-4 py-3 text-left ${on ? "border-2 border-brand" : "border border-border hover:border-brand"}`}>
                <span className={`text-sm ${on ? "font-bold text-brand-dark" : "font-medium text-ink"}`}>{result.place_name || result.address_name}</span>
                <span className="text-xs text-sub">{result.road_address_name || result.address_name}</span>
                {result.category_group_name && <span className="text-xs text-sub-2">{result.category_group_name}</span>}
              </button>;
            })}
          </div>}
          <div className="relative h-90 min-w-0 flex-1 overflow-hidden rounded-xl bg-photo max-md:h-60">
            <div ref={previewContainer} className="h-full w-full" role="region" aria-label="검색한 장소 지도 미리보기" />
            {picked && <PinButton onClick={() => recenter(previewMap, previewMarker)} />}
          </div>
        </div>
      </div>}
    </Modal>

    <ConfirmModal open={deleting} title={`'${selected?.name ?? ""}'을(를) 삭제할까요?`} danger confirmLabel={busy ? "삭제 중…" : "삭제"}
      message={<>이 장소로 가는 요일·시간도 함께 지워지고, 그날 동선에서 빠져요.<br />지난 추천과 피드백 기록에는 장소 이름이 그대로 남아요.</>}
      onCancel={() => { if (!busy) setDeleting(false); }} onConfirm={remove} />

    {appKey && <Script id="kakao-map-sdk" src={`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false&libraries=services`} onReady={initializeMap} onError={() => setMessage("지도를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")} />}
  </main>;
}

// 지도 오른쪽 아래의 '핀 위치로' 버튼. 지도를 끌어 옮긴 뒤 핀으로 다시 돌아갈 때 쓴다.
function PinButton({ onClick }) {
  return <button type="button" onClick={onClick} aria-label="핀 위치로 돌아가기"
    className="absolute right-3 bottom-3 z-10 flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-white px-3 text-[13px] text-ink shadow-sm hover:border-brand hover:text-brand">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" />
    </svg>
    핀 위치로
  </button>;
}
