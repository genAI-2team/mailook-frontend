"use client";

import { useEffect, useState } from "react";
import api from "@/api/client";

export default function useHomeWeather(date, revision, placeIds) {
  const placeIdsParam = placeIds == null ? undefined : placeIds.join(",");
  const [result, setResult] = useState({ moments: [], status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get("/api/weather/today", { baseURL: "", params: { date, placeIds: placeIdsParam }, signal: controller.signal })
      .then((moments) => {
        if (!Array.isArray(moments)) throw new Error("Invalid weather response");
        if (!controller.signal.aborted) setResult({ moments, status: "ready" });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ moments: [], status: "error" });
      });
    return () => controller.abort();
  }, [date, revision, attempt, placeIdsParam]);
  return { ...result, retry: () => { setResult({ moments: [], status: "loading" }); setAttempt((value) => value + 1); } };
}
