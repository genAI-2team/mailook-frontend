"use client";

import { getClosetErrorMessage } from "../getClosetErrorMessage";
import PhotoClassificationLoading from "../PhotoClassificationLoading";

import { useParams, useRouter } from "next/navigation";
import { Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import { classifyClothes, createStorageLocation, getClothesDetail, getStorageLocations, updateClothes } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import {
  AlertBox, Button, Chip, EmptyState, Input, Loading, Modal, PhotoUpload,
  Segmented, Select, Stepper, WarmthPicker,
} from "@/components/common";
import { CLOTHES_CATEGORIES, CLOTHES_CATEGORY, DEFAULT_MATERIAL, MATERIAL_LABELS, OccasionTag, STORAGE_STATUS_LABELS } from "@/constants";
import { cloToLevel, levelToClo } from "@/utils/warmth";
import DeleteClothesDialog from "../DeleteClothesDialog";
import { loadClothesThumbnail } from "../loadClothesThumbnail";

// 공통 상수를 선택지 배열로 바꾼다. value는 코드 값, label은 화면에 보이는 이름이다.
// 카테고리는 세부 종류도 갖고 있으므로 표시 이름(label)만 꺼낸다.
const CATEGORY_OPTIONS = Object.entries(CLOTHES_CATEGORIES).map(([value, { label }]) => ({ value, label }));
// 소재와 보관 상태는 공통 상수의 표시 이름을 그대로 사용한다.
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
const LAYERABLE_OPTIONS = [
  { value: false, label: "단독으로 입음" },
  { value: true, label: "겹쳐 입기 가능" },
];
const CUSTOM_SUB_TYPE = "기타(직접 입력)";
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export default function ClothesDetailPage() {
  const router = useRouter();
  const { clothesId } = useParams();
  const { user, isRestoring, authError } = useAuth();
  const [classifying, setClassifying] = useState(false);
  let content;

  if (isRestoring) {
    content = <Loading variant="text" message="로그인 확인 중…" />;
  } else if (authError) {
    content = <AlertBox message="로그인 상태를 확인하면 옷 정보를 볼 수 있어요." />;
  } else if (!user) {
    content = (
      <div className="flex flex-col items-center bg-bg-1 pb-12">
        <EmptyState title="로그인하면 옷 정보를 볼 수 있어요" />
        <Button onClick={() => router.push("/login")}>로그인</Button>
      </div>
    );
  } else {
    content = <ClothesDetail key={`${user.userId}-${clothesId}`} clothesId={clothesId}
      classifying={classifying} setClassifying={setClassifying} />;
  }

  return (
    <main inert={classifying} aria-busy={classifying}
      className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-4 px-5 py-8 sm:px-10">
      <PhotoClassificationLoading open={classifying} />
      <Button onClick={() => router.push("/closet")} variant="text" size="sm" className="w-fit">‹ 내 옷장</Button>
      <h1 className="text-[28px] font-bold">옷 정보 수정</h1>
      {content}
    </main>
  );
}

function ClothesDetail({ clothesId, classifying, setClassifying }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const objectUrls = new Set();

    async function loadDetail() {
      const [detail, locations] = await Promise.allSettled([
        getClothesDetail(clothesId, controller.signal),
        getStorageLocations(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      if (detail.status === "rejected") {
        setResult({
          error: getClosetErrorMessage(detail.reason, "옷 정보를 불러오지 못했어요."),
        });
        return;
      }

      setResult({
        detail: detail.value,
        thumbnail: loadClothesThumbnail(detail.value.imageUrl, signal, objectUrls),
        locations: locations.status === "fulfilled" ? locations.value : [],
        locationError: locations.status === "rejected" ? "보관 위치 목록을 불러오지 못했어요." : "",
      });
    }

    void loadDetail();
    return () => {
      controller.abort();
      for (const objectUrl of objectUrls) URL.revokeObjectURL(objectUrl);
    };
  }, [clothesId, attempt]);

  function retryLoadingDetail() {
    setResult(null);
    setAttempt((previous) => previous + 1);
  }

  if (!result) return <Loading variant="text" message="옷 정보를 불러오는 중…" />;
  if (result.error) {
    return (
      <AlertBox title={result.error} actionLabel="다시 시도" onAction={retryLoadingDetail} />
    );
  }

  return <ClothesEditForm detail={result.detail} thumbnail={result.thumbnail}
    initialLocations={result.locations} locationError={result.locationError}
    classifying={classifying} setClassifying={setClassifying} />;
}

function SavedPhotoUpload({ thumbnail, ...uploadProps }) {
  const previewUrl = use(thumbnail);
  return <PhotoUpload {...uploadProps} previewUrl={previewUrl} />;
}

function ClothesEditForm({ detail, thumbnail, initialLocations, locationError, classifying, setClassifying }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: detail.name ?? "",
    category: detail.category,
    subType: detail.subType || CLOTHES_CATEGORIES[detail.category]?.types[0] || "",
    material: detail.material ?? DEFAULT_MATERIAL,
    warmth: detail.clo == null ? 5 : cloToLevel(detail.clo),
    clo: detail.clo,
    breathability: detail.breathability ?? 1,
    neckCover: detail.neckCover ?? false,
    layerable: detail.layerable ?? false,
    storageLocationId: String(detail.storageLocationId ?? ""),
    storageStatus: detail.storageStatus,
  });
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const classificationRequest = useRef(null);
  const manuallyEditedFields = useRef(new Set());
  const initialForm = useRef(form);
  const nameInputRef = useRef(null);
  const nameError = form.name.length > 50 ? "옷 이름은 50자 이내로 입력해 주세요." : "";
  const hasName = /\S/.test(form.name);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [classificationError, setClassificationError] = useState("");
  const [classification, setClassification] = useState(null);
  const [occasions, setOccasions] = useState(detail.tags ?? []);
  const [hasMultiplePieces, setHasMultiplePieces] = useState(false);
  const [pieceLocations, setPieceLocations] = useState([null]);
  const [locations, setLocations] = useState(initialLocations);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationName, setLocationName] = useState("");
  const [createLocationError, setCreateLocationError] = useState("");
  const [savingLocation, setSavingLocation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const isUpperBody = form.category === CLOTHES_CATEGORY.TOP || form.category === CLOTHES_CATEGORY.ONE_PIECE;
  const isCarryItem = form.category === CLOTHES_CATEGORY.CARRY_ITEM;
  const isWearable = !isCarryItem;
  const listedSubTypes = CLOTHES_CATEGORIES[form.category]?.types ?? [];
  const typeOptions = [...listedSubTypes, CUSTOM_SUB_TYPE];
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

  useEffect(() => () => {
    classificationRequest.current?.abort();
    setClassifying(false);
  }, [setClassifying]);

  function updateField(field, value) {
    if (field !== "storageLocationId" && field !== "storageStatus") {
      manuallyEditedFields.current.add(field);
    }
    if (field === "subType") manuallyEditedFields.current.add("category");
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function saveChanges() {
    if (saving || classifying) return;
    if (nameError) {
      nameInputRef.current?.focus();
      return;
    }
    if (!hasName) return;
    const clothesInfo = {
      name: form.name,
      category: form.category,
      subType: form.subType,
      material: form.material,
      clo: isWearable ? form.clo ?? levelToClo(form.warmth) : null,
      breathability: isWearable ? form.breathability : null,
      neckCover: isUpperBody && form.neckCover,
      layerable: isUpperBody && form.layerable,
    };
    const changes = { tags: occasions };
    if (photoFile && classification && !detail.userEdited && manuallyEditedFields.current.size === 0) {
      changes.photoClassification = clothesInfo;
    } else if (!photoFile || classification || manuallyEditedFields.current.size > 0) {
      Object.assign(changes, clothesInfo);
    }
    if (form.storageLocationId !== String(detail.storageLocationId ?? "")) {
      changes.storageLocationId = form.storageLocationId === "" ? null : Number(form.storageLocationId);
    }
    if (form.storageStatus !== detail.storageStatus) {
      changes.storageStatus = form.storageStatus;
    }
    if (hasMultiplePieces) {
      changes.pieces = pieceLocations.map((locationId) => {
        const value = locationId ?? form.storageLocationId;
        return { storageLocationId: value === "" || value == null ? null : Number(value) };
      });
    }

    setSaving(true);
    setSaveError("");
    try {
      await updateClothes(detail.clothesId, changes, photoFile);
      router.push("/closet");
    } catch (error) {
      setSaveError(getClosetErrorMessage(error, "옷 정보를 저장하지 못했어요."));
    } finally {
      setSaving(false);
    }
  }

  function changeCategory(category) {
    const types = CLOTHES_CATEGORIES[category].types;
    const upper = category === CLOTHES_CATEGORY.TOP || category === CLOTHES_CATEGORY.ONE_PIECE;
    manuallyEditedFields.current.add("category");
    manuallyEditedFields.current.add("subType");
    setForm((previous) => ({
      ...previous,
      category,
      subType: category === CLOTHES_CATEGORY.CARRY_ITEM ? "" : (types[0] ?? ""),
      neckCover: upper ? previous.neckCover : false,
      layerable: upper ? previous.layerable : false,
    }));
  }

  function changeSubType(value) {
    updateField("subType", value === CUSTOM_SUB_TYPE ? "" : value);
  }

  function changePieceCount(count) {
    setPieceLocations((previous) => {
      if (count > previous.length + 1) return [...previous, null];
      return previous.slice(0, count - 1);
    });
  }

  function changePieceLocation(index, value) {
    setPieceLocations((previous) => previous.map((location, pieceIndex) =>
      pieceIndex === index ? value : location
    ));
  }

  async function selectPhoto(file) {
    if (saving) return;
    if (!PHOTO_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_BYTES) {
      setPhotoError("10MB 이하의 JPG, PNG, GIF 사진을 선택해 주세요.");
      return;
    }
    setPhotoError("");
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    classificationRequest.current?.abort();
    if (classification) {
      const editedFields = manuallyEditedFields.current;
      const originalFields = Object.fromEntries(
        Object.entries(initialForm.current).filter(([field]) => (
          field !== "storageLocationId" && field !== "storageStatus" && !editedFields.has(field)
        )),
      );
      setForm((previous) => ({ ...previous, ...originalFields }));
    }
    setClassification(null);
    setClassificationError("");
    const request = new AbortController();
    classificationRequest.current = request;
    setClassifying(true);

    try {
      const result = await classifyClothes(file, request.signal);
      if (request.signal.aborted) return;
      if (!result?.name || !result.subType || !Object.hasOwn(CLOTHES_CATEGORIES, result.category)
          || !Object.hasOwn(MATERIAL_LABELS, result.material)) {
        throw new Error("분류 결과의 필수 항목을 확인할 수 없어요.");
      }
      const classifiedFields = {
        name: result.name,
        category: result.category,
        subType: result.subType,
        material: result.material,
        warmth: result.clo == null ? 5 : cloToLevel(result.clo),
        clo: result.clo,
        breathability: result.breathability ?? 1,
        neckCover: Boolean(result.neckCover),
        layerable: Boolean(result.layerable),
      };
      const editedFields = manuallyEditedFields.current;
      const changes = Object.fromEntries(
        Object.entries(classifiedFields).filter(([field]) => !editedFields.has(field)),
      );
      setForm((previous) => ({ ...previous, ...changes }));
      setClassification(result);
    } catch (error) {
      if (!request.signal.aborted) {
        setClassificationError(getClosetErrorMessage(error, "AI 분류에 실패했어요."));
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

  async function addLocation() {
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
      setCreateLocationError(getClosetErrorMessage(error, "보관 위치를 만들지 못했어요."));
    } finally {
      setSavingLocation(false);
    }
  }

  function handleLocationKeyDown(event) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void addLocation();
    }
  }

  let classificationMessage = "사진을 바꾸면 AI가 다시 분류해요. 직접 고친 값은 그대로 둬요.";
  if (classifying) {
    classificationMessage = "AI가 사진을 분류하고 있어요…";
  } else if (classification) {
    classificationMessage = "AI가 채운 값을 확인하고 필요하면 고쳐주세요.";
  }

  const uploadProps = {
    title: `${detail.name} 사진`,
    description: "사진을 선택하거나 끌어다 놓으세요.",
    height: "clamp(240px, 32vw, 420px)",
    onSelect: selectPhoto,
    changeLabel: "사진 바꾸기",
  };

  return (
    <div className="grid gap-8 md:grid-cols-[38%_minmax(0,1fr)] md:gap-12">
      <section aria-label="옷 사진" className="flex flex-col gap-3">
        {photoPreview ? (
          <PhotoUpload {...uploadProps} previewUrl={photoPreview} />
        ) : (
          <Suspense fallback={<PhotoUpload {...uploadProps} />}>
            <SavedPhotoUpload {...uploadProps} thumbnail={thumbnail} />
          </Suspense>
        )}
        <p role="status" className="text-xs text-sub">
          {classificationMessage}
        </p>
        {photoError && <AlertBox message={photoError} />}
        {classificationError && <AlertBox message={classificationError} />}
      </section>

      <div className="flex min-w-0 flex-col gap-6">
        <fieldset aria-labelledby="clothes-info" aria-busy={classifying} disabled={classifying}
          className="flex min-w-0 flex-col gap-4">
          <h2 id="clothes-info" className="font-bold">옷 정보</h2>
          <Input label="이름" hint="옷장과 추천에 이 이름으로 보여요." value={form.name}
            ref={nameInputRef} error={nameError}
            onChange={(event) => updateField("name", event.target.value)} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Select label="분류" options={CATEGORY_OPTIONS} value={form.category} onChange={changeCategory} />
            {isCarryItem ? (
              <Input label="종류" value={form.subType} placeholder="예: 우산, 핫팩"
                onChange={(event) => updateField("subType", event.target.value)} />
            ) : (
              <Select label="종류" options={typeOptions}
                value={listedSubTypes.includes(form.subType) ? form.subType : CUSTOM_SUB_TYPE}
                onChange={changeSubType} />
            )}
            <Select label="소재" options={MATERIAL_OPTIONS} value={form.material}
              onChange={(value) => updateField("material", value)} />
          </div>
          {!isCarryItem && !listedSubTypes.includes(form.subType) && (
            <Input label="종류 직접 입력" value={form.subType} placeholder="예: 한복, 판초"
              onChange={(event) => updateField("subType", event.target.value)} />
          )}
          {isWearable && (
            <WarmthPicker value={form.warmth}
              onChange={(warmth) => {
                updateField("warmth", warmth);
                updateField("clo", levelToClo(warmth));
              }}
              hint="따뜻한 정도를 직접 고칠 수 있어요." />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {isWearable && (
              <div>
                <p className="mb-2 text-[13px] font-medium">통풍</p>
                <Segmented label="통풍" options={BREATHABILITY_OPTIONS} value={form.breathability}
                  onChange={(value) => updateField("breathability", value)} />
                <p className="mt-2 text-xs text-sub">덥고 습한 날 추천에 써요.</p>
              </div>
            )}
            {isUpperBody && (
              <div>
                <p className="mb-2 text-[13px] font-medium">목 부분</p>
                <Segmented label="목 부분" options={NECK_OPTIONS} value={form.neckCover}
                  onChange={(value) => updateField("neckCover", value)} />
                <p className="mt-2 text-xs text-sub">상의와 원피스만 정해요. 바람 부는 날 추천에 써요.</p>
              </div>
            )}
            {isUpperBody && (
              <div>
                <p className="mb-2 text-[13px] font-medium">겹쳐 입기</p>
                <Segmented label="겹쳐 입기" options={LAYERABLE_OPTIONS} value={form.layerable}
                  onChange={(value) => updateField("layerable", value)} />
                <p className="mt-2 text-xs text-sub">조끼·끈 원피스처럼 안에 다른 상의를 받쳐 입을 수 있으면 &apos;겹쳐 입기 가능&apos;</p>
              </div>
            )}
          </div>
        </fieldset>

        <section aria-labelledby="clothes-occasion" className="border-t border-line pt-5">
          <h2 id="clothes-occasion" className="font-bold">어울리는 상황 <span className="text-xs font-normal text-sub">여러 개 선택</span></h2>
          <div role="group" aria-labelledby="clothes-occasion" className="mt-2 flex flex-wrap gap-2">
            {Object.entries(OccasionTag).map(([occasion, label]) => (
              <Chip key={occasion} selected={occasions.includes(occasion)} showCheck onClick={() => toggleOccasion(occasion)}>
                {label}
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
                    onChange={changePieceCount} />
                </div>
                {pieceLocations.map((locationId, index) => (
                  <div key={index} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
                    <label htmlFor={`edit-piece-location-${index}`} className="text-sm">
                      {index + 2}번째 벌
                    </label>
                    <Select id={`edit-piece-location-${index}`} options={locationOptions}
                      value={locationId ?? form.storageLocationId}
                      onChange={(value) => changePieceLocation(index, value)} />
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
            <Button variant="danger" disabled={saving || classifying}
              onClick={() => setDeleteOpen(true)}>이 옷 삭제</Button>
            <div className="flex gap-2">
              <Button onClick={() => router.push("/closet")} variant="secondary">취소</Button>
              <Button onClick={saveChanges} disabled={saving || classifying || (!nameError && !hasName)}>
                {saving ? "저장 중…" : "저장"}
              </Button>
            </div>
          </div>
          {saveError && <AlertBox message={saveError} />}
        </div>
      </div>

      {deleteOpen && (
        <DeleteClothesDialog
          clothesId={detail.clothesId}
          name={detail.name}
          onCancel={() => setDeleteOpen(false)}
          onDeleted={() => router.replace("/closet")}
        />
      )}
      <Modal
        open={locationOpen}
        title="새 보관 위치 만들기"
        onClose={closeLocationModal}
        footer={
          <>
            <Button variant="secondary" disabled={savingLocation} onClick={closeLocationModal}>취소</Button>
            <Button onClick={addLocation} disabled={savingLocation || !locationName.trim()}>
              {savingLocation ? "만드는 중…" : "만들기"}
            </Button>
          </>
        }
      >
        <div>
          <Input label="위치 이름" value={locationName} placeholder="예: 베란다 수납함"
            onChange={(event) => setLocationName(event.target.value)} onKeyDown={handleLocationKeyDown}
            error={createLocationError} disabled={savingLocation} required />
        </div>
      </Modal>
    </div>
  );
}

// 2026-12-04 변경 전
//
// [-16 +15,0]
// import { getDisplayPhotoUrl, isLocalPhotoUrl, readLocalPhoto } from "@/utils/closetPhoto";
//
// [-62 +61]
//     content = <ClothesDetail key={`${user.userId}-${clothesId}`} userId={user.userId} clothesId={clothesId}
//
// [-77 +76]
// function ClothesDetail({ userId, clothesId, classifying, setClassifying }) {
//
// [-99 +97,0]
//         localPhoto: readLocalPhoto(userId, detail.value.imageUrl),
//
// [-107 +105]
//   }, [userId, clothesId, attempt]);
//
// [-121 +119]
//   return <ClothesEditForm detail={result.detail} localPhoto={result.localPhoto}
//
// [-126 +124]
// function ClothesEditForm({ detail, localPhoto, initialLocations, locationError, classifying, setClassifying }) {
//
// [-166 +164]
//   const isSavedPhotoMissing = isLocalPhotoUrl(detail.imageUrl) && !localPhoto && !photoPreview;
//
// [-388 +386]
//           previewUrl={photoPreview || localPhoto || getDisplayPhotoUrl(savedPhotoUrl)}
//
// [-392,3 +389,0]
//         {isSavedPhotoMissing && (
//           <p className="text-xs text-sub">이 브라우저에 저장된 사진이 없어요. 사진을 다시 선택해 주세요.</p>
//         )}
// 2026-12-04 변경 전 끝
