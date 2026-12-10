"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import api from "@/api/client";
import { AlertBox, Button, EmptyState, Loading, Pagination, SeasonTag, WarmthBar } from "@/components/common";
import { CLOTHES_CATEGORIES } from "@/constants";
import { cloToLevel, isPartialWarmth } from "@/utils/warmth";
import s from "./Home.module.css";

// 한 줄 3장씩 두 줄. 6장을 넘을 때만 페이지를 나눈다.
const PAGE_SIZE = 6;

export default function ClothesChangePanel({ recommendationId, item, selectedIds, onClose, onSelect }) {
  const titleId = useId();
  const [candidates, setCandidates] = useState([]);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const originalClothesId = item.originalClothesId ?? item.clothesId;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        // 서버가 원래 추천 옷과 clo가 가까운 순서로 반환한다. 화면에서는 이 순서를 유지한다.
        const items = await api.get(`/home/recommendation/${recommendationId}/items/${originalClothesId}/alternatives`, { baseURL: "", signal: controller.signal });
        if (controller.signal.aborted) return;
        setCandidates(items.filter((candidate) => !selectedIds.includes(candidate.clothesId)));
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    load();
    return () => controller.abort();
  }, [recommendationId, originalClothesId, selectedIds, attempt]);

  return <section className={s.changeCandidates} aria-labelledby={titleId} aria-busy={status === "loading"}>
    <div className={s.changeCandidateHeading}>
      <h3 id={titleId}>{CLOTHES_CATEGORIES[item.category]?.label || "옷"} 바꾸기</h3>
      <p>원래 옷과 따뜻한 정도가 비슷한 순 · 보관 중인 옷 제외</p>
    </div>
      {status === "loading" && <Loading title="바꿔 입을 옷을 불러오고 있어요" message="같은 종류의 꺼내 입을 수 있는 옷을 확인하고 있어요." />}
      {status === "error" && <AlertBox title="옷을 불러오지 못했어요." message="잠시 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => { setStatus("loading"); setAttempt((value) => value + 1); }} />}
      {status === "ready" && (candidates.length ? <>
        <div className={s.changeCandidateGrid}>
          {candidates.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((candidate) => <button key={candidate.clothesId} type="button" className={s.changeCandidate} onClick={() => onSelect(candidate)} aria-label={`${candidate.name}(으)로 바꾸기`}>
            <span className={s.changeCandidatePhoto}>
              {candidate.imageUrl ? <Image src={candidate.imageUrl} alt="" fill sizes="(max-width: 767px) 75vw, 220px" /> : "사진 없음"}
            </span>
            <span className={s.changeCandidateName} title={candidate.name}>{candidate.name}</span>
            <span className={s.warmth}>{isPartialWarmth(candidate.category) ? <SeasonTag seasonUse={candidate.seasonUse} /> : candidate.clo != null && <WarmthBar level={cloToLevel(candidate.clo)} />}</span>
            <span className={s.storage}>{candidate.storageLocationName || "지정 없음"}</span>
          </button>)}
        </div>
        {candidates.length > PAGE_SIZE && <div className={s.changeCandidatePages}><Pagination page={page} totalPages={Math.ceil(candidates.length / PAGE_SIZE)} onChange={setPage} /></div>}
      </> : <div className={s.changeEmpty}><EmptyState title="바꿀 수 있는 옷이 없어요." description="같은 종류의 꺼내 입을 수 있는 다른 옷이 없어요." /></div>)}
    <div className={s.changeCandidateFooter}><Button variant="secondary" size="sm" pad="tight" onClick={onClose}>취소</Button></div>
  </section>;
}
