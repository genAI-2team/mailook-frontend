"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/common";

export default function HomeButton({ href = "/" }) {
  const router = useRouter();

  return (
    <Button variant="text" onClick={() => router.push(href)}>
      <span aria-hidden="true">‹</span> 오늘의 옷차림
    </Button>
  );
}
