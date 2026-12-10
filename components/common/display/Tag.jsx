// 작은 태그. 상황이나 분류처럼 짧게 붙이는 글자에 쓴다.
// tone: 기본 회색 / warm 따뜻한 쪽(가장 더운 때) / cold 추운 쪽(가장 추운 때).
const TONES = {
  default: "bg-bg-2 text-ink-2",
  warm: "bg-warm-bg text-warm",
  cold: "bg-cold-bg text-cold",
  brand: "bg-red-50 text-brand font-bold",
};

export default function Tag({ children, tone = "default" }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs ${TONES[tone] ?? TONES.default}`}>
      {children}
    </span>
  );
}
