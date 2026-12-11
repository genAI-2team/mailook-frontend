// 추천처럼 결과를 기다리는 자리. 스피너 대신 내용 칸 크기의 스켈레톤을 보여 준다.
// variant로 어떤 칸을 흉내 낼지 정한다. title, message는 스켈레톤 위에 두는 안내 두 줄이다.
// steps를 넘기면 title 대신 단계별로 바뀌는 제목을 쓴다(StepTitle). count는 스켈레톤 카드 수다. overlay를 켜면 안내를 스켈레톤 가운데에 겹친다. 스켈레톤은 흐리게 누르고 안내 위에 작은 스피너를 둔다.
import StepTitle from "./StepTitle";

export default function Loading({ variant = "cards", title, message, steps, overlay = false, count = 3 }) {
  const titleClass = `${overlay ? "text-base" : "text-sm"} font-bold text-ink`;
  const text = title || steps || message ? (
    <div>
      {steps ? <StepTitle steps={steps} className={titleClass} /> : title ? <p className={titleClass}>{title}</p> : null}
      {message ? <p className="text-[13px] text-sub">{message}</p> : null}
    </div>
  ) : null;
  const cards = variant === "cards" ? (
    <div className={`flex flex-wrap gap-x-4 gap-y-5${overlay ? " motion-safe:animate-pulse" : ""}`} aria-hidden="true">
      {Array.from({ length: count }, (_, item) => (
        <div key={item} className="w-40">
          <div className="aspect-square w-full rounded-xl bg-line-2" />
          <div className="mt-2 h-3.5 w-4/5 rounded-full bg-line-2" />
          <div className="mt-1.5 h-2 w-3/5 rounded-full bg-line-2" />
        </div>
      ))}
    </div>
  ) : null;

  if (overlay && cards) {
    return (
      <div aria-busy="true" className="relative w-fit">
        {cards}
        {/* 가운데는 거의 흰색, 바깥으로 갈수록 스켈레톤이 비친다. */}
        <div aria-hidden="true" className="absolute -inset-2 backdrop-blur-[2px]"
          style={{ background: "radial-gradient(ellipse 55% 60% at 50% 45%, rgb(255 255 255 / 0.92) 0%, rgb(255 255 255 / 0.7) 55%, rgb(255 255 255 / 0.45) 100%)" }} />
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
          <span aria-hidden="true" className="size-7 rounded-full border-[3px] border-line border-t-brand motion-safe:animate-spin" />
          {text}
        </div>
      </div>
    );
  }

  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      {text}
      {cards}
    </div>
  );
}
