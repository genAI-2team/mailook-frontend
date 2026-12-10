"use client";

// 2026-12-07 추가 - 추천 없이 오늘 입은 옷을 옷장에서 직접 골라 착용 기록을 남긴다.
// 하루 1개이고 피드백 전이면 덮어쓴다. 오늘 기록이 있으면 그 옷·상황·내의를 미리 채운다.
import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getClothes } from "@/api/clothesApi";
import { createWearRecord } from "@/api/wearRecordApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, BackLink, Button, Chip, EmptyState, Loading, SeasonTag, WarmthBar, useToast } from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY } from "@/constants";
import { cloToLevel, isPartialWarmth } from "@/utils/warmth";

// 옷장과 같은 대분류. 소지품은 챙겨 가는 물건이라 입은 옷으로 고르지 않는다(서버도 400).
const WEAR_CATEGORIES = [
  CLOTHES_CATEGORY.OUTER,
  CLOTHES_CATEGORY.TOP,
  CLOTHES_CATEGORY.BOTTOM,
  CLOTHES_CATEGORY.ONE_PIECE,
  CLOTHES_CATEGORY.SHOES,
  CLOTHES_CATEGORY.SOCKS,
  CLOTHES_CATEGORY.ACCESSORY,
];

const SITUATION_OPTIONS = [
  { value: "INDOOR", label: "실내 위주" },
  { value: "OUTDOOR", label: "야외 활동" },
  { value: "MOVING", label: "이동 많음" },
  { value: "FORMAL", label: "격식 있는 자리" },
];

const INNER_OPTIONS = [
  { value: "NONE", label: "안 입음" },
  { value: "THIN", label: "얇은 내의" },
  { value: "THICK", label: "두꺼운 내의" },
];

// 서버는 한 번에 50벌까지 준다. 고를 때는 옷장 전체가 필요해 끝까지 받는다.
const PAGE_SIZE = 50;
const MAX_CLOTHES = 20;

async function loadAllClothes(signal) {
  const all = [];
  for (let page = 1; ; page += 1) {
    const result = await getClothes({ page, size: PAGE_SIZE, signal });
    const items = Array.isArray(result?.items) ? result.items : [];
    all.push(...items);
    if (items.length < PAGE_SIZE || all.length >= (result?.total ?? 0)) return all;
  }
}

function categoryLabel(category) {
  return CLOTHES_CATEGORIES[category]?.label ?? category;
}

function ClothesPickCard({ item, picked, onToggle }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={picked}
        onClick={onToggle}
        className={`flex w-full cursor-pointer flex-col gap-1.5 rounded-xl bg-white p-2.5 text-left text-ink ${
          picked ? "border-2 border-brand" : "border border-line hover:border-brand"
        }`}
      >
        <span className="relative block aspect-5/4 w-full overflow-hidden rounded-lg bg-line">
          {item.imageUrl ? (
            <Image src={item.imageUrl} alt="" fill sizes="(min-width: 1024px) 180px, 45vw" className="object-cover" />
          ) : null}
        </span>
        <span className="truncate text-sm font-medium">{item.name}</span>
        {/* 따뜻함 줄은 모든 카드에서 같은 높이로 둔다. */}
        <span className="flex h-5 items-center">
          {isPartialWarmth(item.category)
            ? <SeasonTag seasonUse={item.seasonUse} />
            : item.clo != null && <WarmthBar level={cloToLevel(item.clo)} />}
        </span>
        <span className="truncate text-xs text-sub">{item.storageLocationName ?? "지정 없음"}</span>
      </button>
    </li>
  );
}

function OptionChips({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Chip key={option.value} selected={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </Chip>
      ))}
    </div>
  );
}

export default function WearNew() {
  const router = useRouter();
  const { readTodayWearRecord, rememberTodayWearRecord } = useAuth();
  const { showToast } = useToast();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState(CLOTHES_CATEGORY.TOP);
  const [pickedIds, setPickedIds] = useState([]);
  const [situation, setSituation] = useState(null);
  const [innerTop, setInnerTop] = useState("NONE");
  const [innerBottom, setInnerBottom] = useState("NONE");
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // 옷장과 오늘 기록을 같이 불러온다. 오늘 기록이 있으면 그 값으로 미리 채운다.
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([loadAllClothes(controller.signal),readTodayWearRecord()])
      .then(([clothes, today]) => {
        const wearable = clothes.filter((item) => WEAR_CATEGORIES.includes(item.category));
        if (today) {
          const known = new Set(wearable.map((item) => item.clothesId));
          setPickedIds((today.clothes ?? []).map((item) => item.clothesId).filter((id) => known.has(id)));
          setSituation(today.situation ?? null);
          setInnerTop(today.innerTopLevel ?? "NONE");
          setInnerBottom(today.innerBottomLevel ?? "NONE");
          setLocked(Boolean(today.feedbackDone));
        }
        setResult({ clothes: wearable });
      })
      .catch((error) => {
        if (error.code === "ERR_CANCELED") return;
        setResult({ error: error.message || "옷장을 불러오지 못했어요." });
      });
    return () => controller.abort();
    }, [attempt, readTodayWearRecord]);

  function toggle(clothesId) {
    if (locked) return;
    setMessage("");
    if (pickedIds.includes(clothesId)) {
      setPickedIds(pickedIds.filter((id) => id !== clothesId));
    } else if (pickedIds.length >= MAX_CLOTHES) {
      setMessage(`옷은 ${MAX_CLOTHES}벌까지 고를 수 있어요.`);
    } else {
      setPickedIds([...pickedIds, clothesId]);
    }
  }

  async function save() {
    if (saving || locked) return;
    if (pickedIds.length === 0) {
      setMessage("오늘 입은 옷을 골라 주세요.");
      return;
    }
    if (!situation) {
      setMessage("오늘 상황을 골라 주세요.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const saved = await createWearRecord({
  clothesIds: pickedIds,
  situation,
  innerTopLevel: innerTop,
  innerBottomLevel: innerBottom,
});

rememberTodayWearRecord({
  ...saved,
  recommendationId: null,
  situation,
  innerTopLevel: innerTop,
  innerBottomLevel: innerBottom,
  feedbackDone: false,
  clothes: pickedIds
    .map((id) =>
      result.clothes.find((item) => item.clothesId === id)
    )
    .filter(Boolean),
});
      showToast("오늘 입은 옷을 기록했어요.");
      router.push("/");
    } catch (error) {
      setMessage(error.message || "착용 기록을 저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  let body;
  if (!result) {
    body = <Loading message="옷장을 불러오는 중이에요." />;
  } else if (result.error) {
    body = (
      <AlertBox
        message={result.error}
        actionLabel="다시 시도"
        onAction={() => {
          setResult(null);
          setAttempt((previous) => previous + 1);
        }}
      />
    );
  } else if (result.clothes.length === 0) {
    body = (
      <EmptyState
        title="옷장에 옷이 없어요"
        description="옷을 먼저 등록하면 여기서 오늘 입은 옷을 고를 수 있어요."
        actionLabel="옷 등록하기"
        actionHref="/closet/new"
      />
    );
  } else {
    const shown = result.clothes.filter((item) => item.category === category);
    const picked = pickedIds
      .map((id) => result.clothes.find((item) => item.clothesId === id))
      .filter(Boolean);

    body = (
      <div className="flex flex-wrap items-start gap-x-16 gap-y-8">
        <section aria-label="내 옷장에서 고르기" className="flex min-w-0 flex-[2_1_560px] flex-col gap-4">
          <div role="group" aria-label="종류" className="flex flex-wrap gap-2">
            {WEAR_CATEGORIES.map((value) => (
              <Chip key={value} selected={category === value} onClick={() => setCategory(value)}>
                {categoryLabel(value)}
              </Chip>
            ))}
          </div>
          <p className="text-xs text-sub">우산·손난로 같은 소지품은 챙겨 가는 물건이라 여기서 고르지 않아요.</p>
          {shown.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {shown.map((item) => (
                <ClothesPickCard key={item.clothesId} item={item}
                  picked={pickedIds.includes(item.clothesId)} onToggle={() => toggle(item.clothesId)} />
              ))}
            </ul>
          ) : (
            <EmptyState title={`${categoryLabel(category)}에 등록한 옷이 없어요`} />
          )}
        </section>

        <aside aria-label="오늘 입은 조합" className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 rounded-2xl bg-bg-2 p-5">
          <h2 className="text-[17px] font-bold">오늘 입은 조합</h2>
          {picked.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {picked.map((item) => (
                <li key={item.clothesId} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="text-sub">{categoryLabel(item.category)}</span> · {item.name}
                  </span>
                  <Button variant="muted" size="sm" disabled={locked}
                    onClick={() => toggle(item.clothesId)} aria-label={`${item.name} 빼기`}>
                    빼기
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-sub">왼쪽에서 오늘 입은 옷을 골라 주세요.</p>
          )}

          <div className="flex flex-col gap-2 border-t border-line pt-3.5">
            <span className="text-sm font-bold">오늘 상황</span>
            <OptionChips label="오늘 상황" options={SITUATION_OPTIONS} value={situation} onChange={setSituation} />
          </div>

          <div className="flex flex-col gap-2.5 border-t border-line pt-3.5">
            <span className="text-sm font-bold">오늘 입은 내의</span>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-ink-2">상의 안</span>
              <OptionChips label="상의 안 내의" options={INNER_OPTIONS} value={innerTop} onChange={setInnerTop} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-ink-2">하의 안</span>
              <OptionChips label="하의 안 내의" options={INNER_OPTIONS} value={innerBottom} onChange={setInnerBottom} />
            </div>
            <span className="text-xs text-sub">내의는 옷장에 없어도 돼요. 입은 두께만 고르면 피드백 계산에 더해요.</span>
          </div>

          {locked ? <AlertBox message="오늘은 피드백을 남겨서 착용 기록을 바꿀 수 없어요." /> : null}
          <Button onClick={save} disabled={saving || locked || pickedIds.length === 0}>
            {saving ? "저장 중…" : "오늘 이걸 입었어요"}
          </Button>
          {message ? <p role="alert" className="text-sm text-error">{message}</p> : null}
          <p className="text-xs leading-normal text-sub">
            하루에 기록은 하나예요.
            <br />
            이미 고른 추천이 있으면 이 기록으로 바뀌어요.
            <br />
            피드백을 남긴 뒤에는 바꿀 수 없어요.
          </p>
        </aside>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-5 pt-8 pb-12 sm:px-10">
      <header className="flex flex-col gap-2">
        <BackLink href="/">오늘의 옷차림</BackLink>
        <h1 className="text-[28px] font-bold text-ink">오늘 입은 옷 직접 기록하기</h1>
        <p className="text-sm text-sub">추천과 다른 옷을 입었다면 여기서 골라 주세요. 저녁에 피드백을 남길 수 있어요.</p>
      </header>
      {body}
    </main>
  );
}
