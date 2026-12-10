"use client";

import { useEffect, useState } from "react";
import api from "@/api/client";

export default function useHomeWeather(date, revision, placeIds) {
  const placeIdsParam = placeIds == null ? undefined : placeIds.join(",");
  const [result, setResult] = useState({ summary: null, status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get("/home/weather/today/summary", { baseURL: "", params: { date, placeIds: placeIdsParam }, signal: controller.signal })
      .then((summary) => {
        if (!summary || Array.isArray(summary) || typeof summary !== "object"
          || !("home" in summary) || !("peak" in summary)) throw new Error("Invalid weather summary response");
        if (!controller.signal.aborted) setResult({ summary, status: "ready" });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ summary: null, status: "error" });
      });
    return () => controller.abort();
  }, [date, revision, attempt, placeIdsParam]);
  return { ...result, retry: () => { setResult({ summary: null, status: "loading" }); setAttempt((value) => value + 1); } };
}
