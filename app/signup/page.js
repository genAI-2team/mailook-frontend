import Signup from "./signup";
import { redirect } from "next/navigation";

export const metadata = { title: "MaiLook | 회원가입" };
// [2026-12-01] 이전 HOME 보완 주소로 접근해도 중간 계정 확인 화면 없이 장소 입력으로 보낸다.
export default async function Page({ searchParams }) {
  const params = await searchParams;
  if (params?.mode === "complete-places") redirect("/places?mode=complete-places");
  return <Signup />;
}
