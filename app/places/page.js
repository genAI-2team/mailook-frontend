// [변경 후 — 2026-11-28] 회원가입 기본 정보 화면을 /places로 이동한다.
import Places from "./places";
import PlaceUpdate from "./pupdate/pupdate";
export const metadata = { title: "MaiLook | 장소·일정" };
// [2026-12-10] 장소 설정 뒤 돌아갈 곳. 같은 사이트 경로(/로 시작, //는 제외)만 받고 아니면 메인이다.
function safeReturnTo(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params?.returnTo);
  // 기존 회원의 HOME 보완 등록은 저장/취소 후 returnTo(기본 메인)로 이동한다.
  if (params?.mode === "complete-places") return <Places returnToHome returnTo={returnTo} />;
  return params?.mode === "signup" ? <Places /> : <PlaceUpdate returnTo={returnTo} />;
}

// [변경 전 — 2026-11-28] 기존 /places 기본 페이지
// import { Button } from "@/components/common";
// 
// export default function Page() {
//   return (
//     <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-4 px-10 py-8">
//       <h1 className="text-[28px] font-bold text-ink">3-1 장소·일정 설정</h1>
//       <div className="flex flex-wrap gap-3">
//         <Button href="/profile" variant="secondary">
//           ‹ 내 성향
//         </Button>
//       </div>
//     </main>
//   );
// }
// 

// [변경 전 — 2026-11-28] 기존 /signup/info 진입점
// import Info from "./info";
// 
// export const metadata = { title: "MaiLook | 기본 정보" };
// export default Info;
// 
