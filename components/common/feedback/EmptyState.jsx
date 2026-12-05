import Button from "../control/Button";
import { periodLines } from "./text";

// 목록이나 화면이 비었을 때. 연회색 둥근 상자에 (아이콘), 제목, 설명, 필요하면 이동 버튼 하나만 둔다.
// icon은 24px 선 아이콘을 넘기면 흰 원 안에 놓인다.
export default function EmptyState({ icon, title, description, actionLabel, actionHref }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-bg-1 px-8 py-14 text-center">
      {icon ? (
        <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full text-sub">
          {icon}
        </span>
      ) : null}
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {description ? <p className="max-w-md text-sm leading-relaxed text-sub">{periodLines(description)}</p> : null}
      {actionLabel && actionHref ? (
        <div className="mt-5">
          <Button href={actionHref}>{actionLabel}</Button>
        </div>
      ) : null}
    </div>
  );
}
