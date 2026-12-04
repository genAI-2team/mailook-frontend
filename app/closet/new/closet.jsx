
"use client";

import { getClosetErrorMessage } from "../getClosetErrorMessage";
import PhotoClassificationLoading from "../PhotoClassificationLoading";

import {
  classifyClothes,
  createClothes,
  createStorageLocation,
  getStorageLocations,
} from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertBox, Button, Chip, Input, Loading, Modal, PhotoUpload, Segmented,
  Select, Stepper, WarmthPicker, useToast,
} from "@/components/common";
import { cloToLevel, levelToClo } from "@/utils/warmth";
import {
  CLOTHES_CATEGORY,
  CLOTHES_CATEGORIES,
  DEFAULT_CATEGORY,
  DEFAULT_MATERIAL,
  DEFAULT_STORAGE_STATUS,
  MATERIAL_LABELS,
  STORAGE_STATUS_LABELS,
} from "@/constants";

const DEFAULT_WARMTH_LEVEL = 5;

const BREATHABILITY_OPTIONS = [
  { value: 1, label: "낮음" },
  { value: 2, label: "보통" },
  { value: 3, label: "높음" },
];
const NECK_COVER_OPTIONS = [
  { value: false, label: "드러남" },
  { value: true, label: "덮여짐" },
];
const LAYERABLE_OPTIONS = [
  { value: false, label: "단독으로 입음" },
  { value: true, label: "겹쳐 입기 가능" },
];
const CUSTOM_SUB_TYPE = "기타(직접 입력)";

const NO_STORAGE_LOCATION = { id: "", name: "지정 없음" };
const DEFAULT_STORAGE_LOCATIONS = [
  { id: "default-master-closet", name: "안방 옷장" },
  { id: "default-master-drawer", name: "안방 서랍 2칸" },
  { id: "default-small-room-closet", name: "작은방 옷장" },
  { id: "default-shoe-cabinet", name: "신발장" },
  { id: "default-storage-box", name: "창고 리빙박스" },
];

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_CLASSIFICATION_PHOTO_SIDE = 768;
const SMALL_CLASSIFICATION_PHOTO_BYTES = 160 * 1024;

async function resizePhotoForClassification(file) {
  // GIF는 애니메이션을 유지한다.
  if (file.type === "image/gif" || typeof createImageBitmap !== "function") return file;

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const longestSide = Math.max(bitmap.width, bitmap.height);
    if (longestSide <= MAX_CLASSIFICATION_PHOTO_SIDE && file.size <= SMALL_CLASSIFICATION_PHOTO_BYTES) {
      return file;
    }

    const scale = Math.min(1, MAX_CLASSIFICATION_PHOTO_SIDE / longestSide);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return file;

    // 투명한 PNG가 JPEG에서 검은색 배경으로 바뀌지 않도록 흰색을 채운다.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const resized = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.78));
    return resized && resized.size < file.size ? resized : file;
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

export default function ClothesRegistrationPage() {
  const [formVersion, setFormVersion] = useState(0);

  // 2026-12-04 변경 후: 등록 페이지에 다시 들어오면 모든 입력을 초기화한다.
  useLayoutEffect(() => {
    function resetForm() {
      setFormVersion((version) => version + 1);
    }

    function handlePageShow(event) {
      if (event.persisted) resetForm();
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      resetForm();
    };
  }, []);

  return <ClothesRegistrationForm key={formVersion} />;
}

function ClothesRegistrationForm() {
  const router = useRouter();
  const { user, isRestoring } = useAuth();
  const { showToast } = useToast();
  const [saveError, setSaveError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [locationError, setLocationError] = useState("");

  // 이미지 관련 상태

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const classificationRequest = useRef(null);
  const [classifying, setClassifying] = useState(false);
  const [classification, setClassification] = useState(null);
  const [classificationError, setClassificationError] = useState("");
  const [ambiguousPhoto, setAmbiguousPhoto] = useState(false);

  useEffect(() => () => classificationRequest.current?.abort(), []);

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  // 옷 정보

  const [name, setName] = useState("");
  const nameInputRef = useRef(null);
  const nameError = name.length > 50 ? "옷 이름은 50자 이내로 입력해 주세요." : "";
  const [category, setCategory] = useState(DEFAULT_CATEGORY);
  const [subType, setSubType] = useState(CLOTHES_CATEGORIES[DEFAULT_CATEGORY].types[0]);
  const [material, setMaterial] = useState(DEFAULT_MATERIAL);
  const isCarryItem = category === CLOTHES_CATEGORY.CARRY_ITEM;
  const isUpperBody = category === CLOTHES_CATEGORY.TOP || category === CLOTHES_CATEGORY.ONE_PIECE;

  // 보온력, 통풍, 목 부분

  const [warmth, setWarmth] = useState(DEFAULT_WARMTH_LEVEL);
  const [breathability, setBreathability] = useState(BREATHABILITY_OPTIONS[0].value);
  const [neckCover, setNeckCover] = useState(NECK_COVER_OPTIONS[0].value);
  const [layerable, setLayerable] = useState(false);

  // 보관 위치 및 상태

  const [storageLocationId, setStorageLocationId] = useState(NO_STORAGE_LOCATION.id);
  const [storageStatus, setStorageStatus] = useState(DEFAULT_STORAGE_STATUS);

  const [locations, setLocations] = useState([]);
  const locationOptions = [
    ...locations.map(({ storageLocationId, name }) => ({ id: String(storageLocationId), name })),
    ...DEFAULT_STORAGE_LOCATIONS.filter((option) => !locations.some(({ name }) => name === option.name)),
    NO_STORAGE_LOCATION,
  ];
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [locationLoadError, setLocationLoadError] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const savingLocationRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function loadLocations() {
      try {
        const savedLocations = await getStorageLocations(signal);
        if (!signal.aborted) setLocations(savedLocations);
      } catch (error) {
        if (!signal.aborted) {
          setLocationLoadError(getClosetErrorMessage(error, "보관 위치를 불러오지 못했습니다."));
        }
      } finally {
        if (!signal.aborted) setLoadingLocations(false);
      }
    }
    loadLocations();
    return () => controller.abort();
  }, []);

  // 여러 벌 등록

  const [multiple, setMultiple] = useState(false);
  // null인 벌은 위에서 선택한 보관 위치를 따른다.
  const [pieces, setPieces] = useState([null]);

  // 저장 중 상태
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  // 이미지 선택 및 미리보기

  const handleImage = async (file) => {
    if (!file || savingRef.current) return;

    if (!PHOTO_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_BYTES) {
      setPhotoError("10MB 이하의 JPG, PNG, GIF 사진을 선택해 주세요.");
      return;
    }

    setImageFile(file);

    setPhotoError("");
    setImagePreview(URL.createObjectURL(file));

    classificationRequest.current?.abort();
    const request = new AbortController();
    classificationRequest.current = request;
    setClassifying(true);
    setClassification(null);
    setClassificationError("");
    setAmbiguousPhoto(false);

    try {
      const classificationPhoto = await resizePhotoForClassification(file);
      if (request.signal.aborted) return;
      const result = await classifyClothes(classificationPhoto, request.signal);
      if (request.signal.aborted) return;
      if (!result?.name || !result.subType || !Object.hasOwn(CLOTHES_CATEGORIES, result.category)
          || !Object.hasOwn(MATERIAL_LABELS, result.material)) {
        throw new Error("분류 결과의 필수 항목을 확인할 수 없습니다.");
      }

      setName(result.name);
      setCategory(result.category);
      setSubType(result.subType);
      setMaterial(result.material);
      setWarmth(result.clo == null ? DEFAULT_WARMTH_LEVEL : cloToLevel(result.clo));
      setBreathability(result.breathability ?? BREATHABILITY_OPTIONS[0].value);
      setNeckCover(Boolean(result.neckCover));
      setLayerable(Boolean(result.layerable));
      setClassification(result);
    } catch (error) {
      if (!request.signal.aborted) {
        const isAmbiguous = error.response?.status === 422;
        setAmbiguousPhoto(isAmbiguous);
        if (isAmbiguous) {
          setName("");
          setCategory(DEFAULT_CATEGORY);
          setSubType(CLOTHES_CATEGORIES[DEFAULT_CATEGORY].types[0]);
          setMaterial(DEFAULT_MATERIAL);
          setWarmth(DEFAULT_WARMTH_LEVEL);
          setBreathability(BREATHABILITY_OPTIONS[0].value);
          setNeckCover(NECK_COVER_OPTIONS[0].value);
          setLayerable(false);
        }
        setClassificationError(getClosetErrorMessage(error, "AI 분류에 실패했습니다."));
      }
    } finally {
      if (classificationRequest.current === request) {
        classificationRequest.current = null;
        if (!request.signal.aborted) setClassifying(false);
      }
    }
  };

  // 보관 위치 등록

  const handleAddLocation = async () => {
    const name = newLocation.trim();
    if (!name || savingLocationRef.current) return;

    setLocationError("");
    savingLocationRef.current = true;
    setSavingLocation(true);
    try {
      const location = await createStorageLocation(name);
      setLocations((previous) => [...previous, location]);
      const savedId = String(location.storageLocationId);
      const defaultLocation = DEFAULT_STORAGE_LOCATIONS.find((option) => option.name === location.name);
      setStorageLocationId(savedId);
      if (defaultLocation) {
        setPieces((previous) => previous.map((piece) => piece === defaultLocation.id ? savedId : piece));
      }
      setNewLocation("");
      setLocationOpen(false);
    } catch (error) {
      setLocationError(getClosetErrorMessage(error, "보관 위치를 추가하지 못했습니다."));
    } finally {
      savingLocationRef.current = false;
      setSavingLocation(false);
    }
  };

  // 옷 등록 API 요청

  const handleSave = async () => {

    if (savingRef.current || classificationRequest.current) return;
    setSaveError("");
    if (nameError) {
      nameInputRef.current?.focus();
      return;
    }
    if (user?.userId == null) {
      setSaveError("로그인한 뒤 옷을 등록해 주세요.");
      return;
    }

    if (!imageFile) {
      setSaveError("옷 사진을 첨부해 주세요.");
      return;
    }

    // 이름 필수 입력 확인
    if (!/\S/.test(name)) {
      setSaveError("옷 이름을 입력해 주세요.");
      return;
    }

    const locationIds = multiple
      ? [storageLocationId, ...pieces.map((locationId) => locationId ?? storageLocationId)]
      : [storageLocationId];

    // AI의 보온력 원본은 사용자가 화면의 단계를 바꾸기 전까지 유지한다.
    const clo = isCarryItem ? null
      : classification?.clo != null && warmth === cloToLevel(classification.clo)
        ? classification.clo
        : Number(levelToClo(warmth).toFixed(2));

    // 백엔드 DTO에 전달할 JSON 데이터
    const clothesData = {
      name,
      category: category,
      subType: subType,
      material: material,

      clo,

      breathability: isCarryItem ? null : breathability,

      neckCover: isUpperBody ? neckCover : false,
      layerable: isUpperBody ? layerable : false,

      storageStatus: storageStatus,
    };
    clothesData.userEdited = !classification || [
      "name", "category", "subType", "material", "clo", "breathability", "neckCover", "layerable",
    ].some((field) => clothesData[field] !== classification[field]);

    savingRef.current = true;
    setSaving(true);

    try {
      const resolvedIds = new Map();
      for (const id of new Set(locationIds)) {
        const defaultLocation = DEFAULT_STORAGE_LOCATIONS.find((option) => option.id === id);
        if (!defaultLocation) {
          resolvedIds.set(id, id === NO_STORAGE_LOCATION.id ? null : Number(id));
          continue;
        }

        const location = await createStorageLocation(defaultLocation.name);
        const savedId = String(location.storageLocationId);
        resolvedIds.set(id, location.storageLocationId);
        setLocations((previous) => [...previous, location]);
        setStorageLocationId((previous) => previous === id ? savedId : previous);
        setPieces((previous) => previous.map((piece) => piece === id ? savedId : piece));
      }

      const storageLocations = locationIds.map((id) => ({ storageLocationId: resolvedIds.get(id) }));
      await createClothes({
        ...clothesData,
        ...(multiple ? { pieces: storageLocations } : storageLocations[0]),
      }, imageFile);

      showToast("옷을 등록했어요.");

      // 등록 성공 후 내 옷장으로 이동
      router.push("/closet");

    } catch (error) {

      const fallback = (!error.isAxiosError && error.message) || "옷을 등록하지 못했습니다.";
      setSaveError(getClosetErrorMessage(error, fallback));

    } finally {

      savingRef.current = false;
      setSaving(false);

    }
  };

  const closeLocationModal = useCallback(() => {
    if (savingLocationRef.current) return;
    setNewLocation("");
    setLocationError("");
    setLocationOpen(false);
  }, []);

  const storageOptions = locationOptions.map(({ id, name }) => ({ value: id, label: name }));
  const categoryOptions = Object.entries(CLOTHES_CATEGORIES).map(([value, { label }]) => ({ value, label }));
  const materialOptions = Object.entries(MATERIAL_LABELS).map(([value, label]) => ({ value, label }));
  const statusOptions = Object.entries(STORAGE_STATUS_LABELS).map(([value, label]) => ({ value, label }));
  const listedSubTypes = CLOTHES_CATEGORIES[category].types;
  const subTypeOptions = [...listedSubTypes, CUSTOM_SUB_TYPE];

  let classificationMessage = "사진을 올리면 AI가 옷 정보를 채워줘요.";
  if (classifying) {
    classificationMessage = "AI가 사진을 분류하고 있어요…";
  } else if (classification) {
    classificationMessage = "AI가 채운 값을 확인하고 필요하면 고쳐주세요.";
  }

  function changeCategory(nextCategory) {
    setCategory(nextCategory);
    const types = CLOTHES_CATEGORIES[nextCategory].types;
    setSubType(nextCategory === CLOTHES_CATEGORY.CARRY_ITEM ? "" : (types[0] ?? ""));
    setMaterial(DEFAULT_MATERIAL);
    if (nextCategory !== CLOTHES_CATEGORY.TOP && nextCategory !== CLOTHES_CATEGORY.ONE_PIECE) {
      setNeckCover(false);
      setLayerable(false);
    }
  }

  function changeSubType(nextSubType) {
    setSubType(nextSubType === CUSTOM_SUB_TYPE ? "" : nextSubType);
    setMaterial(DEFAULT_MATERIAL);
  }

  function changePieceCount(count) {
    setPieces((previous) => {
      if (count > previous.length + 1) return [...previous, null];
      return previous.slice(0, count - 1);
    });
  }

  function changePieceLocation(index, locationId) {
    setPieces((previous) => previous.map((item, pieceIndex) =>
      pieceIndex === index ? locationId : item
    ));
  }

  function handleLocationKeyDown(event) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void handleAddLocation();
    }
  }

  function changeNewLocationName(event) {
    setNewLocation(event.target.value);
    if (locationError) setLocationError("");
  }

  return (
    <main inert={classifying} aria-busy={classifying}
      className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-5 px-6 py-8 md:px-10">
      <PhotoClassificationLoading open={classifying} />
      <Button onClick={() => router.push("/closet")} variant="text" className="w-fit">‹ 내 옷장</Button>
      <h1 className="text-[28px] font-bold text-ink">옷 등록</h1>

      <div className="grid gap-10 md:grid-cols-[38%_1fr]">
        {/* 사진 선택 및 분류 안내 */}
        <section className="flex flex-col gap-3">
          <PhotoUpload
            title="옷 사진 올리기"
            height="clamp(240px, 30vw, 440px)"
            previewUrl={imagePreview}
            onSelect={handleImage}
          />
          {photoError && <AlertBox message={photoError} />}
          {classificationError && (
            <AlertBox message={ambiguousPhoto
              ? <span className="whitespace-pre-line">{classificationError}</span>
              : `${classificationError} 옷 정보를 직접 입력해 등록할 수 있어요.`} />
          )}
          <p className="text-xs text-sub">쇼핑몰 상품 사진을 저장해서 올려도 돼요.</p>
        </section>

        <fieldset disabled={classifying} aria-busy={classifying} className="flex min-w-0 flex-col gap-5">
          <div>
            <h2 className="text-lg font-bold">AI 분류 결과</h2>
            <p role="status" className="mt-1 text-sm text-sub">
              {classificationMessage}
            </p>
          </div>
          <Input
            label="이름"
            ref={nameInputRef}
            value={name}
            error={nameError}
            onChange={(event) => setName(event.target.value)}
            placeholder="예: 울 터틀넥 니트"
            hint="옷장과 추천에 이 이름으로 보여요."
            required
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="분류" options={categoryOptions} value={category} onChange={changeCategory} />
            {isCarryItem ? (
              <Input label="종류" value={subType} onChange={(event) => setSubType(event.target.value)} placeholder="예: 우산, 핫팩" />
            ) : (
              <Select label="종류" options={subTypeOptions} value={listedSubTypes.includes(subType) ? subType : CUSTOM_SUB_TYPE} onChange={changeSubType} />
            )}
            <Select label="소재" options={materialOptions} value={material} onChange={setMaterial} />
          </div>

          {!isCarryItem && !listedSubTypes.includes(subType) && (
            <Input label="종류 직접 입력" value={subType} onChange={(event) => setSubType(event.target.value)} placeholder="예: 한복, 판초" />
          )}

          {!isCarryItem && (
            <>
              <WarmthPicker value={warmth} onChange={setWarmth} hint="직접 조절할 수 있어요." />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-[13px] font-medium">통풍</p>
                  <Segmented
                    label="통풍"
                    options={BREATHABILITY_OPTIONS}
                    value={breathability}
                    onChange={setBreathability}
                  />
                  <p className="mt-2 text-xs text-sub">
                    덥고 습한 날 추천에 써요.
                  </p>
                </div>
                {isUpperBody && (
                  <div>
                    <p className="mb-2 text-[13px] font-medium">목 부분</p>
                    <Segmented
                      label="목 부분"
                      options={NECK_COVER_OPTIONS}
                      value={neckCover}
                      onChange={setNeckCover}
                    />
                    <p className="mt-2 text-xs text-sub">
                      상의와 원피스만 정해요. 바람 부는 날 추천에 써요.
                    </p>
                  </div>
                )}
                {isUpperBody && (
                  <div>
                    <p className="mb-2 text-[13px] font-medium">겹쳐 입기</p>
                    <Segmented
                      label="겹쳐 입기"
                      options={LAYERABLE_OPTIONS}
                      value={layerable}
                      onChange={setLayerable}
                    />
                    <p className="mt-2 text-xs text-sub">
                      조끼·끈 원피스처럼 안에 다른 상의를 받쳐 입을 수 있으면 &apos;겹쳐 입기 가능&apos;
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          <div className="border-t border-line pt-5">
            <h2 className="text-lg font-bold">보관 위치</h2>
            <p className="mt-1 text-sm text-sub">추천받을 때 어디서 꺼내면 되는지 같이 알려드려요.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Select label="위치" options={storageOptions} value={storageLocationId} onChange={setStorageLocationId} />
              <Button variant="text" size="sm" className="self-start" onClick={() => setLocationOpen(true)} disabled={loadingLocations || saving}>
                ＋ 새 위치 만들기
              </Button>
              {loadingLocations && <Loading variant="text" message="보관 위치를 불러오는 중이에요." />}
              {locationLoadError && <AlertBox message={locationLoadError} />}
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium">지금 상태</p>
              <Segmented label="지금 상태" options={statusOptions} value={storageStatus} onChange={setStorageStatus} />
            </div>
          </div>

          <div className="rounded-xl bg-bg-1 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">같은 옷이 여러 벌인가요?</p>
                <p className="mt-1 text-xs text-sub">똑같은 양말·티셔츠처럼 같은 옷을 여러 벌 가지고 있다면 한 번에 등록해요.</p>
              </div>
              <Chip selected={multiple} onClick={() => setMultiple((current) => !current)}>
                여러 벌이에요
              </Chip>
            </div>
            {multiple && (
              <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
                <div role="group" aria-label="몇 벌인가요?" className="flex items-center gap-2">
                  <span className="text-sm text-sub">몇 벌인가요?</span>
                  <Stepper value={pieces.length + 1} min={2} unitLabel={`${pieces.length + 1}벌`}
                    decreaseLabel="한 벌 줄이기" increaseLabel="한 벌 추가"
                    onChange={changePieceCount} />
                </div>
                {pieces.map((piece, index) => (
                  <div key={index} className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-3">
                    <label htmlFor={`piece-location-${index}`} className="text-xs text-sub">
                      {index + 2}번째 벌
                    </label>
                    <Select
                      id={`piece-location-${index}`}
                      options={storageOptions}
                      value={piece ?? storageLocationId}
                      onChange={(locationId) => changePieceLocation(index, locationId)}
                    />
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
          <p className="text-xs text-sub">
            계절이 지나 보관해두었다면 &apos;보관 중&apos;으로 두세요. 바로 추천하지 않고, 필요한 시기가 오면 꺼내라고 알려드려요.
          </p>
          {saveError && <AlertBox message={saveError} />}
          <div className="flex justify-end gap-3 border-t border-line pt-5">
            <Button onClick={() => router.push("/closet")} variant="secondary">취소</Button>
            <Button onClick={handleSave} disabled={saving || loadingLocations || isRestoring}>
              {saving ? "저장 중…" : "옷장에 저장"}
            </Button>
          </div>
        </fieldset>
      </div>

      <Modal
        open={locationOpen}
        title="새 보관 위치 만들기"
        onClose={closeLocationModal}
        footer={
          <>
            <Button variant="secondary" onClick={closeLocationModal} disabled={savingLocation}>취소</Button>
            <Button onClick={handleAddLocation} disabled={savingLocation || !newLocation.trim()}>
              {savingLocation ? "만드는 중…" : "만들기"}
            </Button>
          </>
        }
      >
        <div>
          <Input
            label="위치 이름"
            value={newLocation}
            onChange={changeNewLocationName}
            onKeyDown={handleLocationKeyDown}
            placeholder="예: 베란다 수납함"
            hint={
              <>
                만들면 이 옷의 위치로 바로 골라줘요.
                <br />
                이름 바꾸기·삭제는 보관 위치 관리에서 할 수 있어요.
              </>
            }
            error={locationError}
            disabled={savingLocation}
            required
          />
        </div>
      </Modal>
    </main>
  );
}

// 2026-12-04 변경 전
//
// [-14 +14]
// import { useCallback, useEffect, useRef, useState } from "react";
// 2026-12-04 변경 전 끝
