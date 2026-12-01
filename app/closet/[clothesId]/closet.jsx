"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { classifyClothes, createStorageLocation, getClothesDetail, getStorageLocations } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import {
  AlertBox, Button, Chip, EmptyState, Input, Loading, Modal, PhotoUpload,
  Segmented, Select, Stepper, WarmthPicker,
} from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY, DEFAULT_MATERIAL, MATERIAL_LABELS, STORAGE_STATUS_LABELS } from "@/constants";
import { cloToLevel } from "@/utils/warmth";
import api from "@/api/client";

const CATEGORY_OPTIONS = Object.entries(CLOTHES_CATEGORIES).map(([value, { label }]) => ({ value, label }));
const MATERIAL_OPTIONS = Object.entries(MATERIAL_LABELS).map(([value, label]) => ({ value, label }));
const STATUS_OPTIONS = Object.entries(STORAGE_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const BREATHABILITY_OPTIONS = [
  { value: 1, label: "낮음" },
  { value: 2, label: "보통" },
  { value: 3, label: "높음" },
];
const NECK_OPTIONS = [
  { value: false, label: "드러남" },
  { value: true, label: "덮여짐" },
];
const OCCASION_OPTIONS = ["외출복", "출근용", "운동복", "격식 있는 자리"];
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

function readLocalPhoto(userId, photoKey) {
  if (userId == null || !photoKey) return null;
  try {
    const value = localStorage.getItem(`mailook:closet-photo:${userId}:${photoKey}`);
    return value?.startsWith("data:image/jpeg;base64,") ? value : null;
  } catch {
    return null;
  }
}

async function reclassifyLocalPhoto(photoUrl, clothesId, signal) {
  const response = await fetch(photoUrl, { signal });
  const form = new FormData();
  form.append("image", await response.blob(), "clothes.jpg");
  form.append("clothesId", String(clothesId));
  return await api.post("/api/clothes/classify", form, { baseURL: "", signal });
}

export default function Page() {
  const { clothesId } = useParams();
  const { user, isRestoring, authError } = useAuth();

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-4 px-5 py-8 sm:px-10">
      <Button href="/closet" variant="text" size="sm" className="w-fit">‹ 내 옷장</Button>
      <h1 className="text-[28px] font-bold">옷 정보 수정</h1>
      {isRestoring && <Loading variant="text" message="로그인 확인 중…" />}
      {!isRestoring && authError && <AlertBox message="로그인 상태를 확인하면 옷 정보를 볼 수 있어요." />}
      {!isRestoring && !authError && !user && (
        <EmptyState title="로그인하면 옷 정보를 볼 수 있어요" actionLabel="로그인" actionHref="/login" />
      )}
      {!isRestoring && !authError && user && (
        <ClothesDetail key={`${user.userId}-${clothesId}`} userId={user.userId} clothesId={clothesId} />
      )}
    </main>
  );
}

function ClothesDetail({ userId, clothesId }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDetail() {
      const [detail, locations] = await Promise.allSettled([
        getClothesDetail(clothesId, controller.signal),
        getStorageLocations(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      if (detail.status === "rejected") {
        setResult({
          error: detail.reason?.response?.data?.message
            || detail.reason?.response?.data?.error?.message || "옷 정보를 불러오지 못했어요.",
        });
        return;
      }

      setResult({
        detail: detail.value,
        localPhoto: readLocalPhoto(userId, detail.value.photoKey),
        locations: locations.status === "fulfilled" ? locations.value : [],
        locationError: locations.status === "rejected" ? "보관 위치 목록을 불러오지 못했어요." : "",
      });
    }

    void loadDetail();
    return () => controller.abort();
  }, [userId, clothesId, attempt]);

  if (!result) return <Loading variant="text" message="옷 정보를 불러오는 중…" />;
  if (result.error) {
    return (
      <AlertBox title={result.error} actionLabel="다시 시도" onAction={() => {
        setResult(null);
        setAttempt((previous) => previous + 1);
      }} />
    );
  }

  return <ClothesEditForm detail={result.detail} localPhoto={result.localPhoto}
    initialLocations={result.locations} locationError={result.locationError} />;
}

function ClothesEditForm({ detail, localPhoto, initialLocations, locationError }) {
  const [form, setForm] = useState({
    name: detail.name ?? "",
    category: detail.category,
    subType: detail.subType || CLOTHES_CATEGORIES[detail.category]?.types[0] || "",
    material: detail.material ?? DEFAULT_MATERIAL,
    warmth: detail.clo == null ? 5 : cloToLevel(detail.clo),
    breathability: detail.breathability ?? 1,
    neckCover: detail.neckCover ?? false,
    storageLocationId: String(detail.storageLocationId ?? ""),
    storageStatus: detail.storageStatus,
  });
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoError, setPhotoError] = useState("");
  const classificationRequest = useRef(null);
  const [classifying, setClassifying] = useState(false);
  const [classificationError, setClassificationError] = useState("");
  const [classified, setClassified] = useState(false);
  const [occasions, setOccasions] = useState([]);
  const [hasMultiplePieces, setHasMultiplePieces] = useState(false);
  const [pieceLocations, setPieceLocations] = useState([null]);
  const [locations, setLocations] = useState(initialLocations);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationName, setLocationName] = useState("");
  const [createLocationError, setCreateLocationError] = useState("");
  const [savingLocation, setSavingLocation] = useState(false);
  const categoryTypes = [...(CLOTHES_CATEGORIES[form.category]?.types ?? []), "기타"];
  const typeOptions = form.subType && !categoryTypes.includes(form.subType)
    ? [form.subType, ...categoryTypes]
    : categoryTypes;
  const locationOptions = [
    { value: "", label: "지정 없음" },
    ...locations.map(({ storageLocationId, name }) => ({ value: String(storageLocationId), label: name })),
  ];
  if (detail.storageLocationId != null && !locations.some((location) => location.storageLocationId === detail.storageLocationId)) {
    locationOptions.push({ value: String(detail.storageLocationId), label: detail.storageLocationName ?? "현재 보관 위치" });
  }

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  useEffect(() => () => classificationRequest.current?.abort(), []);

  function updateField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function selectPhoto(file) {
    if (!PHOTO_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_BYTES) {
      setPhotoError("10MB 이하의 JPG, PNG, GIF 사진을 선택해 주세요.");
      return;
    }
    setPhotoError("");
    setPhotoPreview(URL.createObjectURL(file));
    await classifyPhoto((signal) => classifyClothes(file, signal));
  }

  async function classifyPhoto(requestClassification) {
    classificationRequest.current?.abort();
    const request = new AbortController();
    classificationRequest.current = request;
    setClassifying(true);
    setClassified(false);
    setClassificationError("");

    try {
      const result = await requestClassification(request.signal);
      if (request.signal.aborted) return;
      if (!result?.name || !result.subType || !Object.hasOwn(CLOTHES_CATEGORIES, result.category)
          || !Object.hasOwn(MATERIAL_LABELS, result.material)) {
        throw new Error("분류 결과의 필수 항목을 확인할 수 없어요.");
      }
      // AI 분류값만 바꾸고 보관 위치와 상태는 현재 폼에서 그대로 가져온다.
      setForm((previous) => ({
        ...previous,
        name: result.name,
        category: result.category,
        subType: result.subType,
        material: result.material,
        warmth: result.clo == null ? 5 : cloToLevel(result.clo),
        breathability: result.breathability ?? 1,
        neckCover: result.neckCover ?? false,
      }));
      setClassified(true);
    } catch (error) {
      if (!request.signal.aborted) {
        setClassificationError(error.response?.data?.message || "AI 분류에 실패했어요.");
      }
    } finally {
      if (classificationRequest.current === request) {
        classificationRequest.current = null;
        if (!request.signal.aborted) setClassifying(false);
      }
    }
  }

  function toggleOccasion(occasion) {
    setOccasions((previous) => previous.includes(occasion)
      ? previous.filter((value) => value !== occasion)
      : [...previous, occasion]);
  }

  const closeLocationModal = useCallback(() => {
    if (savingLocation) return;
    setLocationName("");
    setCreateLocationError("");
    setLocationOpen(false);
  }, [savingLocation]);

  async function addLocation(event) {
    event.preventDefault();
    const name = locationName.trim();
    if (!name || savingLocation) return;

    setSavingLocation(true);
    setCreateLocationError("");
    try {
      const location = await createStorageLocation(name);
      setLocations((previous) => [...previous, location]);
      updateField("storageLocationId", String(location.storageLocationId));
      setLocationName("");
      setLocationOpen(false);
    } catch (error) {
      setCreateLocationError(error.response?.data?.message || "보관 위치를 만들지 못했어요.");
    } finally {
      setSavingLocation(false);
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-[38%_minmax(0,1fr)] md:gap-12">
      <section aria-label="옷 사진" className="flex flex-col gap-3">
        <PhotoUpload
          title={`${detail.name} 사진`}
          description="사진을 선택하거나 끌어다 놓으세요."
          height="clamp(240px, 32vw, 420px)"
          previewUrl={photoPreview || localPhoto || detail.imageUrl}
          onSelect={selectPhoto}
          changeLabel="사진 바꾸기"
        />
        {localPhoto && !photoPreview && (
          <Button variant="secondary" disabled={classifying}
            onClick={() => classifyPhoto((signal) => reclassifyLocalPhoto(localPhoto, detail.clothesId, signal))}>
            저장된 사진으로 다시 분류
          </Button>
        )}
        {detail.photoKey && !localPhoto && !photoPreview && (
          <p className="text-xs text-sub">이 브라우저에 저장된 사진이 없어요. 사진을 다시 선택해 주세요.</p>
        )}
        <p role="status" className="text-xs text-sub">
          {classifying ? "AI가 새 사진을 분류하고 있어요…"
            : classified ? "AI가 채운 옷 정보를 확인하고 필요하면 고쳐주세요."
              : "사진을 바꾸면 AI가 옷 정보를 다시 채워줘요."}
        </p>
        {photoError && <AlertBox message={photoError} />}
        {classificationError && <AlertBox message={classificationError} />}
      </section>

      <div className="flex min-w-0 flex-col gap-6">
        <fieldset aria-labelledby="clothes-info" aria-busy={classifying} disabled={classifying}
          className="flex min-w-0 flex-col gap-4">
          <h2 id="clothes-info" className="font-bold">옷 정보</h2>
          <Input label="이름" hint="옷장과 추천에 이 이름으로 보여요." value={form.name} maxLength={50}
            onChange={(event) => updateField("name", event.target.value)} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Select label="분류" options={CATEGORY_OPTIONS} value={form.category} onChange={(category) => {
              setForm((previous) => ({ ...previous, category, subType: CLOTHES_CATEGORIES[category].types[0] }));
            }} />
            <Select label="종류" options={typeOptions} value={form.subType}
              onChange={(value) => updateField("subType", value)} />
            <Select label="소재" options={MATERIAL_OPTIONS} value={form.material}
              onChange={(value) => updateField("material", value)} />
          </div>
          {form.category !== CLOTHES_CATEGORY.CARRY_ITEM && (
            <WarmthPicker value={form.warmth} onChange={(value) => updateField("warmth", value)}
              hint="따뜻한 정도를 직접 고칠 수 있어요." />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {form.category !== CLOTHES_CATEGORY.CARRY_ITEM && (
              <div>
                <p className="mb-2 text-[13px] font-medium">통풍</p>
                <Segmented label="통풍" options={BREATHABILITY_OPTIONS} value={form.breathability}
                  onChange={(value) => updateField("breathability", value)} />
                <p className="mt-2 text-xs text-sub">덥고 습한 날 추천에 써요.</p>
              </div>
            )}
            <div className="sm:col-start-2">
              <p className="mb-2 text-[13px] font-medium">목 부분</p>
              {form.category === CLOTHES_CATEGORY.TOP ? (
                <Segmented label="목 부분" options={NECK_OPTIONS} value={form.neckCover}
                  onChange={(value) => updateField("neckCover", value)} />
              ) : (
                <p className="flex min-h-10 items-center rounded-[10px] bg-bg-2 px-3 text-sm text-sub">
                  상의만 정해요
                </p>
              )}
              <p className="mt-2 text-xs text-sub">
                {form.category === CLOTHES_CATEGORY.TOP
                  ? "바람 부는 날 추천에 써요."
                  : "상의의 목이 드러나는지 덮이는지로 바람 부는 날 추천에 써요."}
              </p>
            </div>
          </div>
        </fieldset>

        <section aria-labelledby="clothes-occasion" className="border-t border-line pt-5">
          <h2 id="clothes-occasion" className="font-bold">어울리는 상황 <span className="text-xs font-normal text-sub">여러 개 선택</span></h2>
          <div role="group" aria-labelledby="clothes-occasion" className="mt-2 flex flex-wrap gap-2">
            {OCCASION_OPTIONS.map((occasion) => (
              <Chip key={occasion} selected={occasions.includes(occasion)} showCheck onClick={() => toggleOccasion(occasion)}>
                {occasion}
              </Chip>
            ))}
          </div>
          <p className="mt-2 text-xs text-sub">아무것도 고르지 않으면 일상복으로 봐요.</p>
        </section>

        <section aria-labelledby="clothes-storage" className="flex flex-col gap-3 border-t border-line pt-5">
          <h2 id="clothes-storage" className="font-bold">보관</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Select label="위치" options={locationOptions} value={form.storageLocationId}
                onChange={(value) => updateField("storageLocationId", value)} />
              <Button variant="text" size="sm" onClick={() => setLocationOpen(true)}>＋ 새 위치 만들기</Button>
              {locationError && <p role="alert" className="text-xs text-error">{locationError}</p>}
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium">지금 상태</p>
              <Segmented label="지금 상태" options={STATUS_OPTIONS} value={form.storageStatus}
                onChange={(value) => updateField("storageStatus", value)} />
            </div>
          </div>
          <div className="rounded-xl bg-bg-1 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">같은 옷이 여러 벌인가요?</p>
                <p className="mt-1 text-xs text-sub">똑같은 양말·티셔츠처럼 같은 옷을 여러 벌 가지고 있다면 함께 관리해요.</p>
              </div>
              <Chip selected={hasMultiplePieces} onClick={() => setHasMultiplePieces((previous) => !previous)}>
                여러 벌이에요
              </Chip>
            </div>
            {hasMultiplePieces && (
              <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
                <div role="group" aria-label="몇 벌인가요?" className="flex items-center gap-2">
                  <span className="text-sm">몇 벌인가요?</span>
                  <Stepper value={pieceLocations.length + 1} min={2} unitLabel={`${pieceLocations.length + 1}벌`}
                    decreaseLabel="한 벌 줄이기" increaseLabel="한 벌 추가"
                    onChange={(count) => setPieceLocations((previous) =>
                      count > previous.length + 1 ? [...previous, null] : previous.slice(0, count - 1)
                    )} />
                </div>
                {pieceLocations.map((locationId, index) => (
                  <div key={index} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
                    <label htmlFor={`edit-piece-location-${index}`} className="text-sm">
                      {index + 2}번째 벌
                    </label>
                    <Select id={`edit-piece-location-${index}`} options={locationOptions}
                      value={locationId ?? form.storageLocationId}
                      onChange={(value) => setPieceLocations((previous) =>
                        previous.map((location, pieceIndex) => pieceIndex === index ? value : location)
                      )} />
                  </div>
                ))}
                <p className="text-xs text-sub">
                  첫 번째 벌은 위에서 고른 위치예요.
                  <br />
                  벌마다 위치를 따로 정할 수 있고, 옷장에서는 한 장으로 묶어 보여줘요.
                </p>
              </div>
            )}
          </div>
        </section>

        <div className="border-t border-line pt-4">
          <div className="flex flex-wrap justify-between gap-3">
            <span className="self-center px-2 text-sm font-bold text-error">이 옷 삭제</span>
            <div className="flex gap-2">
              <Button href="/closet" variant="secondary">취소</Button>
              <Button disabled>저장</Button>
            </div>
          </div>
          <p className="mt-2 text-xs text-sub">옷 정보 저장과 삭제는 아직 연결되지 않았어요.</p>
        </div>
      </div>

      <Modal
        open={locationOpen}
        title="새 보관 위치 만들기"
        onClose={closeLocationModal}
        footer={
          <>
            <Button variant="secondary" disabled={savingLocation} onClick={closeLocationModal}>취소</Button>
            <Button type="submit" form="edit-storage-location" disabled={savingLocation || !locationName.trim()}>
              {savingLocation ? "만드는 중…" : "만들기"}
            </Button>
          </>
        }
      >
        <form id="edit-storage-location" onSubmit={addLocation}>
          <Input label="위치 이름" value={locationName} placeholder="예: 베란다 수납함"
            onChange={(event) => setLocationName(event.target.value)} error={createLocationError} disabled={savingLocation} required />
        </form>
      </Modal>
    </div>
  );
}
