"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getAllWearRecords } from "@/api/wearRecordApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, BackLink, Button, Chip, EmptyState, Loading, Pagination } from "@/components/common";
import { WEAR_FEEDBACK_LABELS } from "@/constants";
import { isFeedbackOpen } from "@/utils/feedbackWindow";

const FIRST_DATE = "0001-01-01";
// 서버는 최근 3개월을 최대 100건 한 번에 준다. 화면에서 10건씩 나눠 보여준다.
const PAGE_SIZE = 10;

// 필터와 페이지는 주소(?filter=&page=)에 둔다. 새로고침해도 같은 화면이 나온다.
function historyHref(filter, page) {
  const params = new URLSearchParams();
  if (filter !== "ALL") params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/wear/history?${query}` : "/wear/history";
}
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

const INNER_LABELS = { THIN: "얇은 내의", THICK: "두꺼운 내의" };

// 그날 입은 내의. 예: "얇은 내의(상의) · 두꺼운 내의(하의)", 상·하의가 같으면 "얇은 내의(상·하의)".
// 상의·하의 모두 안 입었으면(NONE 또는 값 없음) 빈 문자열이다.
function innerText(record) {
  const top = INNER_LABELS[record.innerTopLevel];
  const bottom = INNER_LABELS[record.innerBottomLevel];
  if (top && top === bottom) return `${top}(상·하의)`;
  return [top && `${top}(상의)`, bottom && `${bottom}(하의)`].filter(Boolean).join(" · ");
}

function WearHistoryRow({ record }) {
  const names = (record.clothes ?? []).map((item) => item.name).filter(Boolean).join(", ");
  const inner = innerText(record);
  const feedback = WEAR_FEEDBACK_LABELS[record.feedbackPreference ?? "NONE"];
  const hasFeedback = (record.feedbackPreference ?? "NONE") !== "NONE";
  // 피드백이 없고 최근 3일 안의 기록이면 여기서 바로 피드백하러 간다. 홈의 피드백은 오늘 기록만 본다.
  const canFeedback = !hasFeedback && record.wearRecordId != null && isFeedbackOpen(record.wornDate);

  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-b border-line px-1 py-4 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:gap-x-4">
      <div className="flex flex-col gap-0.5">
        <time dateTime={record.wornDate} className="text-[15px] font-bold text-ink">
          {dateLabel.format(new Date(`${record.wornDate}T00:00:00Z`))}
        </time>
        {record.feelsLike != null && <p className="text-xs text-sub">체감 {record.feelsLike}°</p>}
      </div>
      <div className="col-span-2 row-start-2 flex min-w-0 flex-col gap-1 sm:col-span-1 sm:row-auto">
        <p className="wrap-break-word text-sm leading-normal text-ink">{names}</p>
        {/* 내의는 옷장에 없는 값이라 옷 이름 아래 한 줄로 따로 보여준다. 안 입은 날은 줄을 두지 않는다. */}
        {inner ? <p className="text-xs text-ink-2">{inner}</p> : null}
        {/* 추천·직접 구분은 보여주지 않는다. 피드백 메모가 있을 때만 한 줄 붙인다. */}
        {record.feedbackMemo ? <p className="wrap-break-word text-xs text-sub">{record.feedbackMemo}</p> : null}
      </div>
      <div className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto">
        {canFeedback ? (
          <Button href={`/feedback?wearRecordId=${record.wearRecordId}&date=${record.wornDate}`} variant="primary" size="sm" className="px-3!">
            피드백 남기기
          </Button>
        ) : (
          <span className={`rounded-md bg-bg-2 px-2.5 py-1 text-xs font-bold whitespace-nowrap ${hasFeedback ? "text-brand-dark" : "text-sub"}`}>
            {feedback}
          </span>
        )}
      </div>
    </li>
  );
}

function WearHistoryList({ filter, page }) {
  const router = useRouter();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  function changeFilter(nextFilter) {
    if (nextFilter === filter) return;
    // 필터를 바꾸면 1페이지로 돌아간다.
    router.replace(historyHref(nextFilter, 1), { scroll: false });
  }

  function changePage(nextPage) {
    if (nextPage === page) return;
    router.replace(historyHref(filter, nextPage));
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

  // 입은 옷이 하나도 없는 기록은 보여줄 내용이 없어 목록에서 뺀다.
  const records = result.records.filter((record) => (record.clothes ?? []).length > 0);
  const visibleRecords = filter === "ALL"
    ? records
    : records.filter((record) => (record.feedbackPreference ?? "NONE") === filter);

  // 주소의 페이지가 범위를 넘으면(필터 결과가 줄어든 경우 등) 마지막 페이지를 보여준다.
  const totalPages = Math.ceil(visibleRecords.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const pageRecords = visibleRecords.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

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
        <>
          <ul aria-label="착용 기록 목록" className="flex flex-col gap-2.5">
            {pageRecords.map((record) => <WearHistoryRow key={record.wearRecordId} record={record} />)}
          </ul>
          {totalPages > 1 ? (
            <div className="flex justify-center pt-10">
              <Pagination page={currentPage} totalPages={totalPages} onChange={changePage} />
            </div>
          ) : null}
        </>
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
  const pageParam = Number.parseInt(searchParams.get("page") ?? "", 10);
  const page = Number.isInteger(pageParam) && pageParam >= 1 ? pageParam : 1;
  const { user, isRestoring, authError } = useAuth();
  let content;

  if (isRestoring) {
    content = <Loading variant="text" message="로그인 확인 중…" />;
  } else if (authError) {
    content = <AlertBox message="로그인 상태를 확인해 주세요." />;
  } else if (user) {
    content = <WearHistoryList key={user.userId} filter={filter} page={page} />;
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
