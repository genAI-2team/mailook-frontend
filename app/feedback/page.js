import { Suspense } from "react";
import Feedback from "./feedback";

export const metadata = { title: "mAILOOK | 체감 피드백" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-300 flex-1 px-10 pt-8 pb-12">
          <p className="text-sm text-sub">불러오는 중…</p>
        </main>
      }
    >
      <Feedback />
    </Suspense>
  );
}
