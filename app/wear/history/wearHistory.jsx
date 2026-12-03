"use client";

import { useEffect, useState } from "react";
import { getWearRecords } from "@/api/wearRecordApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, Button, Chip, EmptyState, Loading, Tag } from "@/components/common";
import { WEAR_FEEDBACK_LABELS } from "@/constants";

const FIRST_DATE = "0001-01-01";
const FILTERS = [["ALL", "전체"], ...Object.entries(WEAR_FEEDBACK_LABELS)];
const seoulDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });
const dateLabel = new Intl.DateTimeFormat("ko-KR", {
  month: "long", day: "numeric", weekday: "short", timeZone: "UTC",
});

function WearHistoryRow({ record }) {
  const names = (record.clothes ?? []).map((item) => item.name).filter(Boolean).join(", ");
  const origin = record.recommendationId == null ? "직접 기록" : "추천 기록";
  const feedback = WEAR_FEEDBACK_LABELS[record.feedbackPreference ?? "NONE"];

  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-b border-line py-4 sm:grid-cols-[minmax(7rem,9rem)_minmax(0,1fr)_auto] sm:gap-x-4">
      <div>
        <time dateTime={record.wornDate} className="text-sm font-bold text-ink">
          {dateLabel.format(new Date(`${record.wornDate}T00:00:00Z`))}
        </time>
        {record.feelsLike != null && <p className="mt-1 text-xs text-sub">체감 {record.feelsLike}°</p>}
      </div>
      <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:row-auto">
        <p className="wrap-break-word text-sm text-ink">{names || "옷 정보 없음"}</p>
        <p className="mt-1 wrap-break-word text-xs text-sub">
          {origin}{record.feedbackMemo && ` · ${record.feedbackMemo}`}
        </p>
      </div>
      <div className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto">
        <Tag>{feedback}</Tag>
      </div>
    </li>
  );
}

function WearHistoryList() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    const request = new AbortController();
    async function loadHistory() {
      try {
        const rows = await getWearRecords(FIRST_DATE, seoulDate.format(new Date()), request.signal);
        if (!request.signal.aborted) setResult({ records: rows });
      } catch (error) {
        if (!request.signal.aborted) {
          const body = error.response?.data;
          setResult({ error: body?.error?.message || body?.message || "착용 기록을 불러오지 못했어요." });
        }
      }
    }
    void loadHistory();
    return () => request.abort();
  }, [attempt]);

  function retry() {
    setResult(null);
    setAttempt((previous) => previous + 1);
  }

  if (!result) return <Loading variant="text" message="착용 기록을 불러오는 중…" />;
  if (result.error) return <AlertBox message={result.error} actionLabel="다시 시도" onAction={retry} />;

  const { records } = result;
  const visibleRecords = filter === "ALL"
    ? records
    : records.filter((record) => (record.feedbackPreference ?? "NONE") === filter);

  return (
    <>
      <div role="group" aria-label="피드백 필터" className="mb-3 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <Chip key={value} selected={filter === value} onClick={() => setFilter(value)}>{label}</Chip>
        ))}
      </div>
      {visibleRecords.length > 0 ? (
        <ul aria-label="착용 기록 목록">
          {visibleRecords.map((record) => <WearHistoryRow key={record.wearRecordId} record={record} />)}
        </ul>
      ) : (
        <EmptyState title={filter === "ALL" ? "아직 착용 기록이 없어요" : "이 피드백에 해당하는 기록이 없어요"} />
      )}
    </>
  );
}

export default function WearHistoryPage() {
  const { user, isRestoring, authError } = useAuth();
  let content;

  if (isRestoring) {
    content = <Loading variant="text" message="로그인 확인 중…" />;
  } else if (authError) {
    content = <AlertBox message="로그인 상태를 확인해 주세요." />;
  } else if (user) {
    content = <WearHistoryList key={user.userId} />;
  } else {
    content = (
      <div className="flex flex-col items-center bg-bg-1 pb-6">
        <EmptyState title="로그인하면 착용 기록을 볼 수 있어요" />
        <Button href="/login">로그인</Button>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-240 flex-1 flex-col gap-5 px-5 py-8 sm:px-10">
      <Button href="/closet" variant="text" size="sm" className="w-fit">‹ 내 옷장</Button>
      <div>
        <h1 className="text-[28px] font-bold text-ink">착용 기록</h1>
        <p className="mt-1 text-sm text-sub">무엇을 입었고 어땠는지 날짜별로 볼 수 있어요.</p>
      </div>
      {content}
    </main>
  );
}
