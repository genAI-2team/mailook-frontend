import s from "./Home.module.css";

export default function BringItems({ recommendation }) {
  const items = recommendation?.items?.filter((item) => item.role === "BRING") || [];

  return <section className={s.bring} aria-labelledby="bring-items-title">
    <h2 id="bring-items-title">챙겨 가면 좋아요</h2>
    {items.map((item) => <article className={s.bringItem} key={item.clothesId}>
      <div><h3>{item.name}</h3><span>{item.storageLocationName || "지정 없음"}</span></div>
      <p>{item.reason || "등록된 추천 사유가 없어요."}</p>
    </article>)}
    {items.length === 0 && <p className={s.note}>{recommendation ? "추가로 챙길 아이템이 없어요." : "추천을 받으면 챙길 아이템과 이유를 여기에 보여드려요."}</p>}
  </section>;
}
