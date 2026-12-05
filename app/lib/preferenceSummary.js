"use client";

import { useEffect, useRef } from "react";
import { getPreference } from "@/api/preference";

const POLL_MS = 4000;
const WAIT_MS = 2 * 60 * 1000;
const STORAGE_PREFIX = "mailook:preference-summarized-at:";

function timeOf(value) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

// previous가 비어 있고 next만 있으면 처음 정리된 것으로 본다.
export function isLaterSummarizedAt(next, previous) {
  const nextTime = timeOf(next);
  if (nextTime == null) return false;
  const previousTime = timeOf(previous);
  if (previousTime == null) return true;
  return nextTime > previousTime;
}

// 이 브라우저에서 처음 본 summarizedAt은 기준만 저장한다. 그 다음부터 더 늦으면 안내한다.
export function takeSummaryNotice(userId, summarizedAt) {
  if (userId == null) return false;
  const next = summarizedAt || "";
  const key = `${STORAGE_PREFIX}${userId}`;
  const previous = localStorage.getItem(key);
  if (previous === null) {
    localStorage.setItem(key, next);
    return false;
  }
  if (!isLaterSummarizedAt(next, previous)) return false;
  localStorage.setItem(key, next);
  return true;
}

// 문구가 떠 있는 동안만 다시 조회한다. 정리가 끝나면 onDone, 2분이 지나거나 시각이 그대로면 onStop.
export function useSummarizingPoll(enabled, baseline, onDone, onStop) {
  const onDoneRef = useRef(onDone);
  const onStopRef = useRef(onStop);

  // 최신 콜백은 렌더가 끝난 뒤에 넣는다. 렌더 중에 ref를 바꾸면 react-hooks/refs 규칙에 걸린다.
  useEffect(() => {
    onDoneRef.current = onDone;
    onStopRef.current = onStop;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    const started = Date.now();

    async function look() {
      if (stopped) return;
      if (Date.now() - started >= WAIT_MS) {
        stopped = true;
        onStopRef.current();
        return;
      }
      try {
        const preference = await getPreference();
        if (stopped) return;
        if (preference?.summarizing) return;
        stopped = true;
        if (isLaterSummarizedAt(preference?.summarizedAt, baseline)) onDoneRef.current(preference);
        else onStopRef.current();
      } catch {
        // 다음 간격에 다시 본다. 2분이 지나면 잠금만 푼다.
      }
    }

    const timer = setInterval(() => {
      void look();
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [enabled, baseline]);
}
