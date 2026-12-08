"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip, Toggle, Tag, WarmthBar } from "@/components/common";
import s from "./Home.module.css";
import RecommendationReason from "./RecommendationReason";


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
  const left = 0;
  const right = 2;
  const [situation, setSituation] = useState("실내 위주");
  const [unwell, setUnwell] = useState(false);


  return <main className={s.main}>

    <section className={s.header} aria-labelledby="today-outfit-title"><div>
      <time dateTime={dateTime} className={s.date}>{dateLabel}</time>
      <div className={s.titleRow}><h1 id="today-outfit-title">오늘의 옷차림</h1>
      </div></div><div className={s.feedback}><span>입고 나갔다 왔다면</span><DraftButton variant="primary" onClick={() => router.push("/feedback")}>피드백 남기기</DraftButton></div>
    </section>


    <div className={s.weatherScroll}><section className={s.weatherRow} aria-label="날씨 정보"><WeatherCard index={0} value={left} /><span aria-hidden="true" className={s.arrow}>→</span><WeatherCard index={1} value={right} /><div className={s.summary}><strong>오늘 날씨 요약</strong><div className={s.tags}><Tag>{"{바람 강함}"}</Tag><Tag>{"{일교차 큼}"}</Tag></div><DraftButton variant="text">오늘 동선 바꾸기</DraftButton></div></section></div>
    <div className={s.route}><strong>{"{위치 및 동선}"}</strong><span>· 시점마다 날씨를 보고, 가장 추운 때와 가장 따뜻한 때를 위에 보여줘요</span></div>
    <div className={s.columns}><section aria-labelledby="recommendation-title">
      <div className={s.heading}><h2 id="recommendation-title">추천 조합</h2><DraftButton variant="text">핏 확인하기</DraftButton></div>
      <div className={s.clothes}>{[8, 5, 5, 2].map((level, index) => <div key={index}><div className={s.photo}>사진</div><p className={s.category}>{"{옷 구분}"}</p><h3>{"{옷 이름}"}</h3><div className={s.warmth}><WarmthBar level={level} /></div><p className={s.storage}>{"{옷장 위치}"}</p><div className={s.change}><DraftButton>바꾸기</DraftButton></div></div>)}</div>
      <RecommendationReason />
      <div className={s.actions}><p>다른 옷을 입으셨나요? → <DraftButton variant="text" onClick={() => router.push("/wear/new")}>직접 기록하기</DraftButton></p><div><DraftButton>다른 조합 보기</DraftButton><DraftButton variant="outline">이걸로 입을게요</DraftButton></div></div>
    </section><div><section aria-labelledby="situation-title"><h2 id="situation-title">오늘 상황</h2>
      <div className={s.chips}>{SITUATIONS.map((item) => <Chip key={item} selected={situation === item} showCheck onClick={() => setSituation((previous) => previous === item ? null : item)}>{item}</Chip>)}</div>
      <p className={s.note}>기본값은 오늘 가는 장소의 실내/야외 설정으로 정해요.</p>
      <div className={s.health}><Toggle label="오늘은 몸이 안 좋아요" description={<>옵션을 켜면 오늘만 한 단계 따뜻하게 추천하고, 학습에서 제외해요.<br />끝 때까지 유지하고 다음 날 아침에 한 번 더 물어볼게요.</>} checked={unwell} onChange={setUnwell} /></div>
    </section><section className={s.bring} aria-labelledby="bring-title"><h2 id="bring-title">챙겨 가면 좋아요</h2>{[0, 1].map((item) => <div className={s.bringItem} key={item}><div><h3>{"{물품 이름}"}</h3><span>{"{옷장 위치}"}</span></div><p>{"{추천 사유}"}</p></div>)}</section></div></div>
  </main>;
}
