"use client";

// 장소·일정 설정 로직 — 2026-11-30 15:11 KST.
// 실행 흐름: 1 로그인 확인 → 2 상태 준비 → 3 목록 조회 → 4 장소 선택/추가 →
// 5 입력 변경 → 6 주소 검색·좌표 선택 → 7 저장·목록 갱신 → 8 삭제 → 9 화면 표시.

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Button, Input, Segmented, Chip, EmptyState } from "@/components/common";
import { PLACE_TYPE, PLACE_ENVIRONMENT, PLACE_DAYS, PLACE_ENVIRONMENTS, PLACE_INDOOR_TEMPS } from "@/constants";
import { useAuth } from "@/app/context/AuthContext";
import { getMyPlaces, saveMyPlace, deleteMyPlace } from "@/api/placeEditor";
import { searchPlaceAddresses } from "../place-form.mjs";
import styles from "./pupdate.module.css";
import PlaceTimeInput from "../PlaceTimeInput";

const blank = () => ({ name: "", address: "", latitude: null, longitude: null, days: [],
  departTime: "", arriveTime: "", leaveTime: "", environment: "", indoorTemp: "" });
const errorMessage = (error) => error.response?.data?.error?.message || error.response?.data?.message || error.message || "요청에 실패했습니다.";

function PlaceIcon({ home = false }) {
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    {home ? <><path d="m3 10 9-7 9 7v10H3Z" /><path d="M9 20v-7h6v7" /></>
      : <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V3h8v4M3 12h18M10 12v3h4v-3" /></>}
  </svg>;
}

export default function PlaceUpdate() {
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
  const [results, setResults] = useState([]);
  const [ready, setReady] = useState(false);
  const container = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const searchVersion = useRef(0);
  const active = useRef(true);
  const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY;
  const selected = places.find((place) => place.placeId === selectedId);
  const home = selected?.placeType === PLACE_TYPE.HOME;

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
    setErrors({}); setResults([]); setMessage("");
  }

  useEffect(() => {
    if (!user || isRestoring) return;
    // 3. JWT를 자동 첨부해 GET /api/places를 요청한다. 서버가 본인 소유 장소만 조회한다.
    // HOME을 먼저 선택하며 days는 place_schedules의 삭제되지 않은 요일이다.
    const controller = new AbortController();
    getMyPlaces({ userId: user.userId, signal: controller.signal }).then((items) => {
      if (controller.signal.aborted) return;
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
    if (field === "address") { searchVersion.current++; setResults([]); }
    setInput((previous) => ({ ...previous, [field]: value,
      ...(field === "address" ? { latitude: null, longitude: null } : {}),
      ...(field === "environment" && value === PLACE_ENVIRONMENT.OUTDOOR ? { indoorTemp: "" } : {}) }));
    setErrors((previous) => ({ ...previous, [field]: "", ...(field === "environment" ? { indoorTemp: "" } : {}) }));
    setMessage("");
  }

  async function searchAddress() {
    // 6-2. 주소 검색 결과를 표시한다. 장소 전환 후 늦게 도착한 결과는 무시한다.
    if (!ready || !input.address.trim()) { setMessage("지도가 준비된 후 검색할 주소를 입력해 주세요."); return; }
    const version = ++searchVersion.current;
    try {
      const items = await searchPlaceAddresses(window.kakao.maps.services, input.address);
      if (!active.current || version !== searchVersion.current) return;
      setResults(items);
      setMessage(items.length ? "검색 결과에서 위치를 선택해 주세요." : "검색 결과가 없습니다.");
    } catch (error) {
      if (active.current && version === searchVersion.current) setMessage(errorMessage(error));
    }
  }

  function chooseAddress(result) {
    // 6-2-1. 검색 결과를 선택하면 동 단위 주소와 좌표를 확보해 저장 가능한 상태로 만든다.
    const version = ++searchVersion.current;
    const latitude = Number(result.y);
    const longitude = Number(result.x);
    const { services } = window.kakao.maps;
    new services.Geocoder().coord2RegionCode(longitude, latitude, (regions, status) => {
      if (!active.current || version !== searchVersion.current) return;
      const region = status === services.Status.OK && regions.find((item) => item.region_type === "B");
      if (!region) { setMessage("동 단위 주소를 확인하지 못했습니다. 다시 검색해 주세요."); return; }
      const address = [region.region_1depth_name, region.region_2depth_name, region.region_3depth_name].filter(Boolean).join(" ");
      // DB의 좌표 정밀도와 동일하게 소수점 둘째 자리로 저장한다.
      setInput((previous) => ({ ...previous, address,
        latitude: Number(latitude.toFixed(2)), longitude: Number(longitude.toFixed(2)) }));
      setResults([]); setErrors((previous) => ({ ...previous, address: "" })); setMessage("");
    });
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
    if (!input.address.trim() || input.latitude == null || input.longitude == null) next.address = "주소를 검색하고 결과를 선택해 주세요.";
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
    // 8. HOME은 호출하지 않는다. 확인 후 서버에서 두 테이블의 deleted_at만 기록한다.
    // 성공한 뒤 목록에서 제외하며 실패 시 현재 장소와 입력 내용을 유지한다.
    if (home || selectedId == null || busy || !window.confirm("이 장소를 삭제하시겠습니까?")) return;
    setBusy(true); searchVersion.current++;
    try {
      await deleteMyPlace(selectedId);
      if (!active.current) return;
      const items = places.filter((place) => place.placeId !== selectedId);
      setPlaces(items); populate(items.find((place) => place.placeType === "HOME") ?? items[0]);
      setMessage("장소가 삭제되었습니다.");
    } catch (error) { if (active.current) setMessage(errorMessage(error)); }
    finally { if (active.current) setBusy(false); }
  }

  // 9. 같은 화면에서 HOME/활동 장소를 구분한다. HOME은 삭제 버튼 대신 안내문을 표시한다.
  return <main className={styles.page} data-screen-id="placeUpdate" lang="ko">
    <header className={styles.heading}>
      <Button href="/profile" variant="text" size="sm">‹ 내 성향</Button>
      <h1>장소 · 일정 설정</h1>
      <p className={styles.help}>활동 장소마다 가는 요일과 시간을 정하면, 그날 들르는 곳을 시간 순서대로 이어 동선과 날씨를 계산해요.</p>
    </header>
    <div className={styles.layout}>
    <aside className={styles.sidebar} aria-label="내 장소 목록">
      {/* 4-1. 활동 장소 추가는 populate(null)을 호출해 오른쪽 양식과 선택 상태를 초기화한다. */}
      <div className={styles.listHeading}><h2>내 장소</h2><Button variant="secondary" size="sm" data-event-id="addPlace" disabled={!loaded || busy} onClick={() => populate(null)}>＋ 활동 장소 추가</Button></div>
      {places.map((place) => <button type="button" key={place.placeId} className={`${styles.placeCard} ${selectedId === place.placeId ? styles.selected : ""}`}
        aria-pressed={selectedId === place.placeId} data-event-id={`selectPlace-${place.placeId}`} disabled={busy} onClick={() => populate(place)}>
        <span className={styles.cardHeading}><strong>{place.name}</strong><span className={styles.badge}>{place.placeType === PLACE_TYPE.HOME ? "집" : "활동 장소"}</span></span>
        <span className={styles.cardAddress}>{place.address || "위치 정보 없음"}</span>
        <span className={styles.cardSchedule}>{place.placeType === PLACE_TYPE.HOME
          ? `${(place.departTime ?? "").slice(0, 5)} 나감 · ${(place.arriveTime ?? "").slice(0, 5)} 돌아옴`
          : `${PLACE_DAYS.filter(([day]) => place.days?.includes(day)).map(([, label]) => label).join(" · ")} ${(place.arriveTime ?? "").slice(0, 5)}~${(place.leaveTime ?? "").slice(0, 5)}`}</span>
      </button>)}
      {loaded && !places.length && <div className={styles.empty}><EmptyState title={connected ? "등록된 장소가 없어요" : "장소 목록을 불러올 수 없어요"} description={connected ? "활동 장소 추가를 눌러 새 장소를 입력해 주세요." : "장소 조회 API 연결 후 로그인한 회원의 장소가 표시됩니다."} /></div>}
    </aside>
    <section className={styles.editor}>
      <h2>{selectedId == null ? "장소 추가" : "장소 수정"}</h2>
      {isRestoring ? <p className={styles.help}>로그인 정보 확인 중…</p> : !user ? <p className={styles.help}>로그인 후 이용해 주세요.</p> : !loaded && <p className={styles.help}>장소 정보를 불러오는 중입니다.</p>}
      <form onSubmit={save} className={styles.form}>
        <fieldset disabled={!loaded || busy || !user} className={styles.form}>
          <div className={styles.name}><Input label="이름" name="name" value={input.name} maxLength={30} error={errors.name} onChange={(event) => change("name", event.target.value)} /></div>
          {!home && <fieldset><legend className={styles.dayLegend}><span className={styles.activityIcon} role="img" aria-label="활동 장소"><PlaceIcon /></span>가는 요일</legend>
            <div className={styles.days}>{PLACE_DAYS.map(([day, label]) => <Chip key={day} selected={input.days.includes(day)} showCheck
              onClick={() => change("days", input.days.includes(day) ? input.days.filter((value) => value !== day) : [...input.days, day])}>{label}</Chip>)}</div>
            {errors.days && <p role="alert" className={styles.error}>{errors.days}</p>}
          </fieldset>}
          <div className={styles.times}>
            <PlaceTimeInput key={`${formRevision}-start`} id="pupdate-start" label={home ? "나가는 시간" : "도착 시간"} name={home ? "departTime" : "arriveTime"} value={home ? input.departTime : input.arriveTime} onChange={(value) => change(home ? "departTime" : "arriveTime", value)} />
            <PlaceTimeInput key={`${formRevision}-end`} id="pupdate-end" label={home ? "들어오는 시간" : "떠나는 시간"} name={home ? "arriveTime" : "leaveTime"} value={home ? input.arriveTime : input.leaveTime} onChange={(value) => change(home ? "arriveTime" : "leaveTime", value)} />
          </div>
          {errors.time && <p role="alert" className={styles.error}>{errors.time}</p>}
          {!home && <p className={styles.help}>같은 요일에 여러 장소를 등록할 수 있어요. 시간 순서대로 이어서 그날 동선을 만들어요.</p>}
          <div className={styles.search}><Input label="위치" value={input.address} maxLength={100} error={errors.address} onChange={(event) => change("address", event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); searchAddress(); } }} />
            <Button variant="secondary" disabled={!ready} data-event-id="searchAddress" onClick={searchAddress}>검색</Button></div>
          {!!results.length && <div className={styles.results}>{results.map((result, index) => <button type="button" key={index} onClick={() => chooseAddress(result)}>{result.place_name} {result.address_name || result.road_address_name}</button>)}</div>}
          <div className={styles.map}><div ref={container} className={styles.canvas} role="region" aria-label="장소 지도" />
            {(!ready || input.latitude == null) && <div className={styles.placeholder}><span aria-hidden="true">◎</span><p>{!appKey ? "지도 설정 후 위치를 표시할 수 있습니다." : !ready ? "지도를 불러오는 중입니다." : "카카오 지도 · 검색한 장소를 핀으로 표시"}</p></div>}</div>
          <p className={styles.help}>주소는 동 단위까지만 저장하고 상세 주소는 저장하지 않아요.</p>
          {!home && <><fieldset><legend>주로 머무는 곳</legend><Segmented label="주로 머무는 곳" options={PLACE_ENVIRONMENTS.map(([value, label]) => ({ value, label }))} value={input.environment} onChange={(value) => change("environment", value)} />
            {errors.environment && <p role="alert" className={styles.error}>{errors.environment}</p>}<p className={styles.help}>이곳에 머무는 동안의 날씨 조건에 반영해요.</p></fieldset>
          <fieldset disabled={input.environment === PLACE_ENVIRONMENT.OUTDOOR}><legend>실내 온도</legend><Segmented label="실내 온도" disabled={input.environment === PLACE_ENVIRONMENT.OUTDOOR} options={PLACE_INDOOR_TEMPS.map(([value, label]) => ({ value, label }))} value={input.environment === PLACE_ENVIRONMENT.OUTDOOR ? null : input.indoorTemp} onChange={(value) => change("indoorTemp", value)} />
            {input.environment === PLACE_ENVIRONMENT.OUTDOOR && <p className={styles.help}>야외는 실내 온도를 사용하지 않아요. ‘실내’ 또는 ‘둘 다’를 선택하면 실내 온도를 선택할 수 있어요.</p>}
            {errors.indoorTemp && <p role="alert" className={styles.error}>{errors.indoorTemp}</p>}</fieldset></>}
          <div className={styles.actions}>{selectedId != null && !home ? <Button variant="danger" data-event-id="deletePlace" onClick={remove}>이 장소 삭제</Button> : <span className={styles.help}>{home ? "집은 삭제할 수 없어요." : ""}</span>}<Button type="submit" data-event-id="savePlace">{busy ? "처리 중…" : "저장"}</Button></div>
        </fieldset>
      </form>
      {message && <p className={styles.help} role="status">{message}</p>}
      {!connected && user && !isRestoring && message && <Button variant="secondary" onClick={() => setLoadAttempt((value) => value + 1)}>다시 불러오기</Button>}
    </section>
    </div>
    {appKey && <Script id="kakao-map-sdk" src={`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false&libraries=services`} onReady={initializeMap} onError={() => setMessage("지도를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.")} />}
  </main>;
}
