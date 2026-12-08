"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip, Toggle, Tag, WarmthBar } from "@/components/common";
import s from "./Home.module.css";


// 테스트를 위해 임시로 만든 코드
const WEATHER = ["맑음", "해 조금 구름 많음", "구름", "비", "눈"];
const ICONS = ["①", "②", "③", "④", "⑤"];
const PLACES = [{ name: "{1장소}", address: "{1주소}" }, { name: "{2장소}", address: "{2주소}" }];

// 추천에 필요한 '상황'
const SITUATIONS = ["실내 위주", "야외 활동", "이동 많음", "격식 있는 자리"];

// 핏 확인하기
function DraftButton({ children, variant = "secondary", onClick }) {
  return <Button variant={variant} onClick={onClick}>{children}</Button>;
}


function LocationIcon() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
}


function WeatherCard({ index, value }) {
  return <div className={s.weatherCard}><div>
    <div className={s.weatherHeading}><span className={s.badge}>{"{최저/최고 체감}"}</span><span>{index ? "{19:00}" : "{07:30}"} · {PLACES[index].name} → {PLACES[1 - index].name}</span></div>
    <p className={s.location}><LocationIcon />{PLACES[index].name} 근처 · {PLACES[index].address}</p>
    <p className={s.detail}>{`{${WEATHER[value]}}`} · 기온 {index ? "{8}" : "{4}"}° · 풍속 {index ? "{3}" : "{7}"}m/s</p>
  </div><div className={s.temperature}><span role="img" aria-label={WEATHER[value]}>{ICONS[value]}</span><strong>체감 {"{숫자}"}°</strong></div></div>;
}




export default function HomePreview({ dateLabel, dateTime }) {
  const router = useRouter();
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(2);
  const [situation, setSituation] = useState("실내 위주");
  const [unwell, setUnwell] = useState(false);
  const [showTestWindow, setShowTestWindow] = useState(false);


  return <main className={s.main}>

    <section className={s.header} aria-labelledby="today-outfit-title"><div>
      <time dateTime={dateTime} className={s.date}>{dateLabel}</time>
      <div className={s.titleRow}><h1 id="today-outfit-title">오늘의 옷차림</h1>
        {[{ label: "TEXT-L", value: left, change: setLeft }, { label: "TEXT-R", value: right, change: setRight }].map((group) => <div role="group" aria-label={`${group.label} 날씨 테스트`} className={s.testGroup} key={group.label}><strong>{group.label}</strong>{WEATHER.map((label, index) => <Button key={label} size="sm" variant="secondary" aria-pressed={group.value === index} onClick={() => group.change(index)}>{index + 1} {label}</Button>)}{group.label === "TEXT-L" && <><label htmlFor="test-window-toggle">Test</label><button id="test-window-toggle" type="button" role="switch" aria-label="Test" aria-checked={showTestWindow} onClick={() => setShowTestWindow((previous) => !previous)} className={s.toggle}><span aria-hidden="true" /></button></>}</div>)}
      </div></div><div className={s.feedback}><span>입고 나갔다 왔다면</span><DraftButton variant="primary" onClick={() => router.push("/feedback")}>피드백 남기기</DraftButton></div>
    </section>


    <div className={s.weatherScroll}><section className={s.weatherRow} aria-label="날씨 정보"><WeatherCard index={0} value={left} /><span aria-hidden="true" className={s.arrow}>→</span><WeatherCard index={1} value={right} /><div className={s.summary}><strong>오늘 날씨 요약</strong><div className={s.tags}><Tag>{"{바람 강함}"}</Tag><Tag>{"{일교차 큼}"}</Tag></div><DraftButton variant="text">오늘 동선 바꾸기</DraftButton></div></section></div>
    <div className={s.route}><strong>{"{위치 및 동선}"}</strong><span>· 시점마다 날씨를 보고, 가장 추운 때와 가장 따뜻한 때를 위에 보여줘요</span></div>
    {showTestWindow && <aside className={s.seasonNotice} aria-labelledby="season-notice-title">
      <svg className={s.seasonNoticeIcon} aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B8561C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.3 3.9 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4m0 4h.01" />
      </svg>
      <div className={s.seasonNoticeContent}>
        <h2 id="season-notice-title" className={s.seasonNoticeTitle}>환절기 알림 · 주간 예보 기준</h2>
        <p>다음 주 화요일부터 아침 체감이 0° 아래로 내려가요. <strong>창고 리빙박스</strong>에 보관 중인 <strong>롱패딩</strong>을 이번 주말에 꺼내두세요.</p>
      </div>
      <div className={s.seasonNoticeActions}>
        <DraftButton>다시 시도</DraftButton>
      </div>
    </aside>}
    <div className={s.columns}><section aria-labelledby="recommendation-title">
      <div className={s.heading}><h2 id="recommendation-title">추천 조합</h2><DraftButton variant="text">핏 확인하기</DraftButton></div>
      <div className={s.clothes}>{[8, 5, 5, 2].map((level, index) => <div key={index}><div className={s.photo}>사진</div><p className={s.category}>{"{옷 구분}"}</p><h3>{"{옷 이름}"}</h3><div className={s.warmth}><WarmthBar level={level} /></div><p className={s.storage}>{"{옷장 위치}"}</p><div className={s.change}><DraftButton>바꾸기</DraftButton></div></div>)}</div>
      <div className={s.reason}><h3>추천 이유</h3><p>{"{LLM 추천 사유}"}</p></div>
      <div className={s.actions}><p>다른 옷을 입으셨나요? → <DraftButton variant="text" onClick={() => router.push("/wear/new")}>직접 기록하기</DraftButton></p><div><DraftButton>다른 조합 보기</DraftButton><DraftButton variant="outline">이걸로 입을게요</DraftButton></div></div>
    </section><div><section aria-labelledby="situation-title"><h2 id="situation-title">오늘 상황</h2>
      <div className={s.chips}>{SITUATIONS.map((item) => <Chip key={item} selected={situation === item} showCheck onClick={() => setSituation((previous) => previous === item ? null : item)}>{item}</Chip>)}</div>
      <p className={s.note}>기본값은 오늘 가는 장소의 실내/야외 설정으로 정해요.</p>
      <div className={s.health}><Toggle label="오늘은 몸이 안 좋아요" description={<>옵션을 켜면 오늘만 한 단계 따뜻하게 추천하고, 학습에서 제외해요.<br />끝 때까지 유지하고 다음 날 아침에 한 번 더 물어볼게요.</>} checked={unwell} onChange={setUnwell} /></div>
    </section><section className={s.bring} aria-labelledby="bring-title"><h2 id="bring-title">챙겨 가면 좋아요</h2>{[0, 1].map((item) => <div className={s.bringItem} key={item}><div><h3>{"{물품 이름}"}</h3><span>{"{옷장 위치}"}</span></div><p>{"{추천 사유}"}</p></div>)}</section></div></div>
  </main>;
}
