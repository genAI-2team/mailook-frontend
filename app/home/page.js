import { Suspense } from "react";
import { connection } from "next/server";
import HomePreview from "./HomePreview";
import { Loading } from "@/components/common";
import styles from "./Home.module.css";
import { RECOMMEND_STEPS } from "./loadingSteps";

// 공통 디자인 및 컴포넌트 미지정: 비활성 버튼, TEXT-L/R 테스트 버튼 10개,
// 테두리 있는 버튼의 hover. 일반 버튼 디자인 적용에서 이 세 항목은 제외.
// 날씨 요약: 첫 항목은 바람 강함 / 바람 약함 / 잔잔함.
// 두 번째 항목은 일교차가 크면 '일교차 큼', 아니면 습도 높음 / 습도 낮음.
// 일교차가 크면 습도는 표시하지 않음. 수치 기준, 습도 보통의 표시 여부,
// 동선 중 어떤 장소·시간의 값을 사용할지는 미정.
// 모든 데이터는 표시용이며 DB·백엔드·LLM과 연결하지 않음.
async function HomeContent() {
  await connection();
  const parts = Object.fromEntries(new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric", weekday: "long",
  }).formatToParts(new Date()).map(({type, value}) => [type, value]));
  const dateLabel = parts.month + "월 " + parts.day + "일 " + parts.weekday;
  const dateTime = parts.year + "-" + parts.month.padStart(2,"0") + "-" + parts.day.padStart(2,"0");
  return <HomePreview dateLabel={dateLabel} dateTime={dateTime} />;
}
export default function HomePage() {
  return (
    <Suspense fallback={
      <main className={styles.main}>
        <div className={styles.columns}>
          <div className={styles.recommendationLoading}>
            <Loading
              variant="cards"
              overlay
              count={8}
              steps={RECOMMEND_STEPS}
              message="날씨와 내 옷장을 함께 보고 있어요."
            />
          </div>
        </div>
      </main>
    }>
      <HomeContent />
    </Suspense>
  );
}

