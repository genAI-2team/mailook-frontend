import styles from "./page.module.css";

import SituationChips from "./SituationChips";
import CategoryChips from "./CategoryChips";
import { Button, WarmthBar } from "@/components/common";
import HomeButton from "./HomeButton";

const clothes = [
  ["면 티셔츠", "서랍장 2칸", 2],
];

export default function Page() {
  return (
    <main className={styles.page}>
      <HomeButton href="/" />
      <h1>오늘 입은 옷 직접 기록하기</h1>
      <p className={styles.description}>추천과 다른 옷을 입었다면 여기서 골라 주세요. 저녁에 피드백을 남길 수 있어요.</p>
      <div className={styles.layout}>
        <section aria-label="옷 목록">
          <CategoryChips />
          <div className={styles.cards}>
            {clothes.map(([name, location, level], cardIndex) => (
              <div key={name} className={`${styles.card} ${cardIndex === 2 ? styles.selected : ""}`}>
                <div className={styles.photo}>옷장 화면 나오면 수정</div>
                <p className={styles.name}>{cardIndex === 2 ? "✓ " : ""}{name}</p>
                <div className={styles.warmth}><WarmthBar level={level} /></div>
                <p className={styles.location}>{location}</p>
              </div>
            ))}
          </div>
        </section>
        <aside className={styles.summary}>
          <h2>오늘 입은 조합</h2>
          <div className={styles.outfit}>
            {Array.from({ length: 3 }, (_, index) => (
              <div className={styles.row} key={index}><p><span>{"{분류}"}</span> · 선택된 코디 카드와 내용이 일치해야 함</p><Button variant="text" className={styles.remove}>빼기</Button></div>
            ))}
          </div>
          <div className={styles.notice}>
            <h3>{"{분석}"}</h3>
            <p>보온 계산 결과예요.<br />그래도 입은 그대로 기록해 주세요.<br />저녁 피드백과 함께 내 성향 학습에 쓰여요.</p>
          </div>
          <div className={styles.situation}>
            <h3>오늘 상황</h3>
            <SituationChips />
            <p className={styles.hint}>홈에서 고른 오늘 상황이 먼저 골라져 있어요.</p>
          </div>
          <Button variant="primary" size="md" className={styles.save}>오늘 이걸 입었어요</Button>
          <p className={styles.footnote}>하루에 기록은 하나예요.<br />이미 고른 추천이 있으면 이 기록으로 바뀌어요.<br />피드백을 남긴 뒤에는 바꿀 수 없어요.</p>
        </aside>
      </div>
    </main>
  );
}
