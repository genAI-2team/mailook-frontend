"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getAllWearRecords } from "@/api/wearRecordApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, BackLink, Button, Chip, EmptyState, Loading } from "@/components/common";
import { WEAR_FEEDBACK_LABELS } from "@/constants";

const FIRST_DATE = "0001-01-01";
const FILTERS = [["ALL", "전체"], ...Object.entries(WEAR_FEEDBACK_LABELS)];
const seoulDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });
const CALENDAR_ICON = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="5" width="16" height="15" rx="2" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </svg>
);
const FILTER_VALUES = FILTERS.map(([value]) => value);
const dateLabel = new Intl.DateTimeFormat("ko-KR", {
  month: "long", day: "numeric", weekday: "short", timeZone: "UTC",
});

function WearHistoryRow({ record }) {
  const names = (record.clothes ?? []).map((item) => item.name).filter(Boolean).join(", ");
  const origin = record.recommendationId == null ? "직접 기록" : "추천 기록";
  const feedback = WEAR_FEEDBACK_LABELS[record.feedbackPreference ?? "NONE"];
  const hasFeedback = (record.feedbackPreference ?? "NONE") !== "NONE";

  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-b border-line px-1 py-4 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:gap-x-4">
      <div className="flex flex-col gap-0.5">
        <time dateTime={record.wornDate} className="text-[15px] font-bold text-ink">
          {dateLabel.format(new Date(`${record.wornDate}T00:00:00Z`))}
        </time>
        {record.feelsLike != null && <p className="text-xs text-sub">체감 {record.feelsLike}°</p>}
      </div>
      <div className="col-span-2 row-start-2 flex min-w-0 flex-col gap-1 sm:col-span-1 sm:row-auto">
        <p className="wrap-break-word text-sm leading-normal text-ink">{names || "옷 정보 없음"}</p>
        <p className="wrap-break-word text-xs text-sub">
          {origin}{record.feedbackMemo && ` · ${record.feedbackMemo}`}
        </p>
      </div>
      <div className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto">
        <span className={`rounded-md bg-bg-2 px-2.5 py-1 text-xs font-bold whitespace-nowrap ${hasFeedback ? "text-brand-dark" : "text-sub"}`}>
          {feedback}
        </span>
      </div>
    </li>
  );
}

function WearHistoryList({ filter }) {
  const router = useRouter();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  function changeFilter(nextFilter) {
    if (nextFilter === filter) return;
    router.replace(nextFilter === "ALL" ? "/wear/history" : `/wear/history?filter=${nextFilter}`, { scroll: false });
  }

  useEffect(() => {
    const request = new AbortController();
    async function loadHistory() {
      try {
        const rows = await getAllWearRecords(FIRST_DATE, seoulDate.format(new Date()), request.signal);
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

  if (records.length === 0) {
    return (
      <EmptyState
        icon={CALENDAR_ICON}
        title="아직 착용 기록이 없어요"
        description={"홈에서 '이걸로 입을게요'를 누르면 그날 입은 옷이 여기에 쌓여요. 저녁에 피드백까지 남기면 어땠는지도 같이 보여요."}
        actionLabel="오늘의 옷차림 보기"
        actionHref="/"
      />
    );
  }

  return (
    <>
      <div role="group" aria-label="피드백 필터" className="flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <Chip key={value} selected={filter === value} onClick={() => changeFilter(value)}>{label}</Chip>
        ))}
      </div>
      {visibleRecords.length > 0 ? (
        <ul aria-label="착용 기록 목록" className="flex flex-col gap-2.5">
          {visibleRecords.map((record) => <WearHistoryRow key={record.wearRecordId} record={record} />)}
        </ul>
      ) : (
        <EmptyState title="이 피드백에 해당하는 기록이 없어요" description="다른 필터를 골라 보세요." />
      )}
    </>
  );
}

export default function WearHistoryPage() {
  const searchParams = useSearchParams();
  const filterParam = searchParams.get("filter");
  const filter = FILTER_VALUES.includes(filterParam) ? filterParam : "ALL";
  const { user, isRestoring, authError } = useAuth();
  let content;

  if (isRestoring) {
    content = <Loading variant="text" message="로그인 확인 중…" />;
  } else if (authError) {
    content = <AlertBox message="로그인 상태를 확인해 주세요." />;
  } else if (user) {
    content = <WearHistoryList key={user.userId} filter={filter} />;
  } else {
    content = (
      <div className="flex flex-col items-center bg-bg-1 pb-6">
        <EmptyState title="로그인하면 착용 기록을 볼 수 있어요" />
        <Button href="/login">로그인</Button>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col px-5 pt-8 pb-12 sm:px-10">
      <div className="flex w-full max-w-240 flex-col gap-6">
        <header className="flex flex-col gap-2">
          <BackLink href="/closet">내 옷장</BackLink>
          <h1 className="text-[28px] font-bold text-ink">착용 기록</h1>
          <p className="text-sm text-sub">무엇을 입었고 어땠는지 날짜별로 볼 수 있어요.</p>
        </header>
        {content}
      </div>
    </main>
  );
}
