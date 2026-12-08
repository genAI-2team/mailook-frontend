"use client";

import { useEffect, useState } from "react";
import api from "@/api/client";
import { Button } from "@/components/common";
import s from "./Home.module.css";

export default function RecommendationReason() {
  const [result, setResult] = useState({ status: "loading", reason: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    api.get("/home/recommendation", { baseURL: "", signal: controller.signal })
      .then((recommendation) => {
        if (controller.signal.aborted) return;
        setResult({ status: "success", reason: recommendation?.reason?.trim() || "" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: "error", reason: "" });
      });

    return () => controller.abort();
  }, [attempt]);

  return <div className={s.reason} aria-busy={result.status === "loading"}>
    <h3>추천 이유</h3>
    <p role="status">
      {result.status === "loading" ? "추천 이유를 불러오고 있어요."
        : result.status === "error" ? "추천 이유를 불러오지 못했어요. 잠시 후 다시 시도해 주세요."
          : result.reason || "아직 오늘의 추천 이유가 없어요."}
    </p>
    {result.status === "error" && <Button variant="text" onClick={() => {
      setResult({ status: "loading", reason: "" });
      setAttempt((previous) => previous + 1);
    }}>다시 시도</Button>}
  </div>;
}
