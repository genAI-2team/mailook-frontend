"use client";

import { BackLink } from "@/components/common";

export default function ProductSearchPage() {
  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-5 pt-8 pb-12 sm:px-10">
      <header className="flex flex-col gap-2">
        <BackLink href="/closet/new">옷 등록</BackLink>
        <h1 className="text-[28px] font-bold text-ink">상품 검색</h1>
      </header>
    </main>
  );
}
