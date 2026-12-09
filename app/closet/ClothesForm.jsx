"use client";

import { getClosetErrorMessage } from "./getClosetErrorMessage";

import { classifyClothes, createStorageLocation, getStorageLocations } from "@/api/clothesApi";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertBox, Button, Chip, Input, Loading, Modal, PhotoUpload, Segmented, Select, Stepper, WarmthPicker,
} from "@/components/common";
import { cloToLevel, hasSeasonChoice, isPartialWarmth, levelToClo, partialWarmthChanges, SEASON_USE } from "@/utils/warmth";
import {
  CLOTHES_CATEGORIES,
  CLOTHES_CATEGORY,
  DEFAULT_CATEGORY,
  DEFAULT_MATERIAL,
  DEFAULT_STORAGE_STATUS,
  MATERIAL_LABELS,
  OccasionTag,
  STORAGE_STATUS_LABELS,
} from "@/constants";

// 옷 등록(/closet/new)과 옷 정보 수정(/closet/[clothesId])이 함께 쓰는 입력 폼.
// 두 화면의 차이(시작 값, 저장 요청, 삭제 버튼, 안내 문구)는 props로 받는다.

const DEFAULT_WARMTH_LEVEL = 5;

const CATEGORY_OPTIONS = Object.entries(CLOTHES_CATEGORIES).map(([value, { label }]) => ({ value, label }));
const MATERIAL_OPTIONS = Object.entries(MATERIAL_LABELS).map(([value, label]) => ({ value, label }));
const STATUS_OPTIONS = Object.entries(STORAGE_STATUS_LABELS).map(([value, label]) => ({ value, label }));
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
// 액세서리·양말·신발은 clo가 작아 따뜻한 정도 막대 대신 계절 용도를 고른다.
const SEASON_USE_OPTIONS = [
  { value: SEASON_USE.SUMMER, label: "여름용" },
  { value: SEASON_USE.NORMAL, label: "일반" },
  { value: SEASON_USE.WINTER, label: "방한용" },
];
const CUSTOM_SUB_TYPE = "기타(직접 입력)";
const NO_STORAGE_LOCATION = { value: "", label: "지정 없음" };

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_CLASSIFICATION_PHOTO_SIDE = 768;
const SMALL_CLASSIFICATION_PHOTO_BYTES = 160 * 1024;

// AI가 채우는 항목. 등록 때 사용자가 AI 값을 고쳤는지 비교할 때도 쓴다.
export const CLASSIFIED_FIELDS = [
  "name", "category", "subType", "material", "clo", "breathability", "neckCover", "layerable", "seasonUse",
];

function isUpperBodyCategory(category) {
  return category === CLOTHES_CATEGORY.TOP || category === CLOTHES_CATEGORY.ONE_PIECE;
}

// 등록 화면의 시작 값
export function emptyClothesForm() {
  return {
    name: "",
    category: DEFAULT_CATEGORY,
    subType: CLOTHES_CATEGORIES[DEFAULT_CATEGORY].types[0],
    material: DEFAULT_MATERIAL,
    warmth: DEFAULT_WARMTH_LEVEL,
    clo: null,
    breathability: BREATHABILITY_OPTIONS[0].value,
    neckCover: false,
    layerable: false,
    seasonUse: SEASON_USE.NORMAL,
    storageLocationId: NO_STORAGE_LOCATION.value,
    storageStatus: DEFAULT_STORAGE_STATUS,
    tags: [],
  };
}

// 수정 화면의 시작 값(서버에서 불러온 옷 정보)
export function clothesFormFromDetail(detail) {
  return {
    name: detail.name ?? "",
    category: detail.category,
    subType: detail.subType || CLOTHES_CATEGORIES[detail.category]?.types[0] || "",
    material: detail.material ?? DEFAULT_MATERIAL,
    warmth: detail.clo == null ? DEFAULT_WARMTH_LEVEL : cloToLevel(detail.clo),
    clo: detail.clo ?? null,
    breathability: detail.breathability ?? BREATHABILITY_OPTIONS[0].value,
    neckCover: detail.neckCover ?? false,
    layerable: detail.layerable ?? false,
    seasonUse: detail.seasonUse ?? SEASON_USE.NORMAL,
    storageLocationId: String(detail.storageLocationId ?? ""),
    storageStatus: detail.storageStatus ?? DEFAULT_STORAGE_STATUS,
    tags: detail.tags ?? [],
  };
}

// 폼 값을 서버에 보내는 옷 정보로 바꾼다. 들고 다니는 물건은 보온·통풍이 없고,
// 목 부분·겹쳐 입기는 상의와 원피스만 정한다.
export function toClothesInfo(form) {
  const isCarryItem = form.category === CLOTHES_CATEGORY.CARRY_ITEM;
  const isUpperBody = isUpperBodyCategory(form.category);
  return {
    name: form.name,
    category: form.category,
    subType: form.subType,
    material: form.material,
    clo: isCarryItem ? null : form.clo ?? Number(levelToClo(form.warmth).toFixed(2)),
    breathability: isCarryItem ? null : form.breathability,
    neckCover: isUpperBody && form.neckCover,
    layerable: isUpperBody && form.layerable,
    seasonUse: isPartialWarmth(form.category) ? (form.seasonUse ?? SEASON_USE.NORMAL) : null,
  };
}

export function toStorageLocationId(value) {
  return value === "" || value == null ? null : Number(value);
}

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

const TEXT = {
  create: {
    infoTitle: "AI 분류 결과",
    idleMessage: "사진을 올리면 AI가 옷 정보를 채워줘요.",
    nameHint: "이 이름으로 저장 되어요.",
    warmthHint: "직접 조절할 수 있어요.",
    multipleHint: "똑같은 양말·티셔츠처럼 같은 옷을 여러 벌 가지고 있다면 한 번에 등록해요.",
    saveFallback: "옷을 등록하지 못했습니다.",
  },
  edit: {
    infoTitle: "옷 정보",
    idleMessage: "사진을 바꾸면 AI가 옷 정보를 다시 채워요.",
    nameHint: "옷장과 추천에 이 이름으로 보여요.",
    warmthHint: "따뜻한 정도를 직접 고칠 수 있어요.",
    multipleHint: "똑같은 양말·티셔츠처럼 같은 옷을 여러 벌 가지고 있다면 함께 관리해요.",
    saveFallback: "옷 정보를 저장하지 못했어요.",
  },
};

/**
 * @param mode "create" | "edit"
 * @param initialValues emptyClothesForm() 또는 clothesFormFromDetail(detail)
 * @param photoUrl 이미 저장된 사진 주소(수정)
 * @param currentLocationName 목록에 없는 현재 보관 위치의 이름(수정)
 * @param groupPieces 같은 옷 묶음의 모든 벌(수정, 상세 응답의 pieces). 2벌 이상이면 '여러 벌' 칸에 벌마다 위치를 채워 둔다.
 * @param currentClothesId 지금 수정 중인 벌의 ID(수정). 다른 벌 목록에서 이 벌을 뺄 때 쓴다.
 * @param onSubmit 저장 요청. { form, occasions, photoFile, classification, editedFields, groupPieceLocations, removedPieceIds, pieceLocationIds }를 받는다.
 *                 실패하면 throw한다. 에러 메시지는 폼이 저장 버튼 위에 보여준다.
 * @param onClassifyingChange AI 분류 중인지 페이지에 알린다(화면 잠금용).
 * @param onDelete 있으면 '이 옷 삭제' 버튼을 보여준다.
 */
export default function ClothesForm({
  mode,
  initialValues,
  photoUrl = "",
  photoTitle = "옷 사진 올리기",
  currentLocationName,
  groupPieces = [],
  currentClothesId,
  submitLabel,
  submitDisabled = false,
  onSubmit,
  onClassifyingChange,
  onDelete,
}) {
  const isEdit = mode === "edit";
  const text = TEXT[isEdit ? "edit" : "create"];
  const router = useRouter();
  const pieceId = useId();

  // 폼 값. AI가 다시 분류할 때 되돌릴 기준으로 시작 값을 따로 둔다.
  const [initialForm] = useState(() => {
    const fields = { ...initialValues };
    delete fields.tags;
    return fields;
  });
  const [form, setForm] = useState(initialForm);
  const [occasions, setOccasions] = useState(initialValues.tags ?? []);
  // 사용자가 직접 고친 항목. 사진을 새로 올려 AI 값으로 덮어쓰면 비운다.
  const editedFields = useRef(new Set());

  const isCarryItem = form.category === CLOTHES_CATEGORY.CARRY_ITEM;
  const isUpperBody = isUpperBodyCategory(form.category);
  const listedSubTypes = CLOTHES_CATEGORIES[form.category]?.types ?? [];
  const subTypeOptions = [...listedSubTypes, CUSTOM_SUB_TYPE];

  // 이름
  const nameInputRef = useRef(null);
  // 저장을 눌렀는데 이름이 비어 있으면 이름 칸 아래에 빨간 글씨로 알린다(입력하면 사라짐).
  const [nameRequired, setNameRequired] = useState(false);
  const hasName = /\S/.test(form.name);
  const nameError = form.name.length > 50 ? "옷 이름은 50자 이내로 입력해 주세요."
    : nameRequired && !hasName ? "옷 이름을 입력해 주세요." : "";

  // 사진과 AI 분류
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoError, setPhotoError] = useState("");
  const classificationRequest = useRef(null);
  const [classifying, setClassifying] = useState(false);
  const [classification, setClassification] = useState(null);
  const [classificationError, setClassificationError] = useState("");
  const [ambiguousPhoto, setAmbiguousPhoto] = useState(false);

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  useEffect(() => () => {
    classificationRequest.current?.abort();
    onClassifyingChange?.(false);
  }, [onClassifyingChange]);

  function changeClassifying(value) {
    setClassifying(value);
    onClassifyingChange?.(value);
  }

  // 보관 위치
  const [locations, setLocations] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [locationLoadError, setLocationLoadError] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);
  const [newLocation, setNewLocation] = useState("");
  const [createLocationError, setCreateLocationError] = useState("");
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
          setLocationLoadError(getClosetErrorMessage(error, "보관 위치를 불러오지 못했어요."));
        }
      } finally {
        if (!signal.aborted) setLoadingLocations(false);
      }
    }
    void loadLocations();
    return () => controller.abort();
  }, []);

  const locationOptions = [
    NO_STORAGE_LOCATION,
    ...locations.map(({ storageLocationId, name }) => ({ value: String(storageLocationId), label: name })),
  ];
  // 수정 중인 옷의 위치가 목록에 없으면(불러오기 실패 등) 현재 위치를 선택지에 남긴다.
  if (initialForm.storageLocationId !== NO_STORAGE_LOCATION.value
      && !locationOptions.some((option) => option.value === initialForm.storageLocationId)) {
    locationOptions.push({ value: initialForm.storageLocationId, label: currentLocationName ?? "현재 보관 위치" });
  }

  // 여러 벌. 1번째 벌은 위의 '위치'이고, rows는 2번째 벌부터다.
  // 수정에서는 같은 묶음의 다른 벌이 clothesId와 저장된 위치로 미리 채워진다. 새로 늘린 벌은 clothesId가 없다.
  // storageLocationId가 null인 새 벌은 위에서 고른 위치를 따른다.
  const initialRows = (isEdit ? groupPieces : [])
    .filter((piece) => piece.clothesId !== currentClothesId)
    .map((piece) => ({
      clothesId: piece.clothesId,
      storageLocationId: piece.storageLocationId == null ? NO_STORAGE_LOCATION.value : String(piece.storageLocationId),
    }));
  const [rows, setRows] = useState(initialRows);
  const multiple = rows.length > 0;
  // 묶음의 처음 벌(태그가 붙은 대표)은 여기서 뺄 수 없다. 다른 벌을 수정 중이면 대표까지 최소 2벌이다.
  const groupRootId = isEdit ? groupPieces[0]?.clothesId : null;
  const minCount = rows.some((row) => row.clothesId === groupRootId) ? 2 : 1;

  // 저장
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState("");

  function updateFields(changes) {
    for (const field of Object.keys(changes)) {
      if (field !== "storageLocationId" && field !== "storageStatus") editedFields.current.add(field);
    }
    if ("subType" in changes) editedFields.current.add("category");
    setForm((previous) => ({ ...previous, ...changes }));
  }

  function changeCategory(category) {
    const types = CLOTHES_CATEGORIES[category].types;
    const upper = isUpperBodyCategory(category);
    editedFields.current.add("category");
    editedFields.current.add("subType");
    setForm((previous) => {
      const subType = category === CLOTHES_CATEGORY.CARRY_ITEM ? "" : (types[0] ?? "");
      return {
        ...previous,
        category,
        subType,
        neckCover: upper ? previous.neckCover : false,
        layerable: upper ? previous.layerable : false,
        // 양말·신발·액세서리로 바꾸면 보온값도 새 종류의 기준값으로 맞춘다.
        ...partialWarmthChanges(category, subType, previous.seasonUse),
      };
    });
  }

  function changeSubType(value) {
    const subType = value === CUSTOM_SUB_TYPE ? "" : value;
    updateFields({ subType, ...partialWarmthChanges(form.category, subType, form.seasonUse) });
  }

  function changeWarmth(warmth) {
    updateFields({ warmth, clo: Number(levelToClo(warmth).toFixed(2)) });
  }

  // 양말·신발·액세서리는 계절 용도를 바꾸면 보온값(clo)도 그 기준값으로 바꾼다.
  function changeSeasonUse(seasonUse) {
    updateFields(partialWarmthChanges(form.category, form.subType, seasonUse));
  }

  function toggleOccasion(occasion) {
    setOccasions((previous) => previous.includes(occasion)
      ? previous.filter((value) => value !== occasion)
      : [...previous, occasion]);
  }

  async function selectPhoto(file) {
    if (!file || savingRef.current) return;

    // 형식과 크기를 나눠서 무엇이 잘못됐는지 알려 준다.
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoError("지원하지 않는 사진 형식이에요. JPG, PNG, GIF, WEBP 파일만 올릴 수 있어요.");
      return;
    }
    if (file.size === 0) {
      setPhotoError("빈 파일이에요. 다른 사진을 골라 주세요.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("사진이 너무 커요. 10MB 이하의 사진을 올려 주세요.");
      return;
    }

    setPhotoError("");
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));

    classificationRequest.current?.abort();
    setClassification(null);
    setClassificationError("");
    setAmbiguousPhoto(false);

    const request = new AbortController();
    classificationRequest.current = request;
    changeClassifying(true);

    try {
      const classificationPhoto = await resizePhotoForClassification(file);
      if (request.signal.aborted) return;
      const result = await classifyClothes(classificationPhoto, request.signal);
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
        warmth: result.clo == null ? DEFAULT_WARMTH_LEVEL : cloToLevel(result.clo),
        clo: result.clo ?? null,
        breathability: result.breathability ?? BREATHABILITY_OPTIONS[0].value,
        neckCover: Boolean(result.neckCover),
        layerable: Boolean(result.layerable),
        seasonUse: result.seasonUse ?? SEASON_USE.NORMAL,
      };
      // 사진을 새로 올리면 직접 고친 값도 전부 새 AI 값으로 덮어쓴다.
      editedFields.current.clear();
      setForm((previous) => ({ ...previous, ...classifiedFields }));
      setClassification(result);
    } catch (error) {
      if (!request.signal.aborted) {
        const isAmbiguous = error.response?.status === 422;
        setAmbiguousPhoto(isAmbiguous);
        // 옷으로 알아보기 어려운 사진이면 이전 사진의 값이 남지 않게 시작 값으로 되돌린다.
        if (isAmbiguous) {
          editedFields.current.clear();
          const restored = Object.fromEntries(
            CLASSIFIED_FIELDS.concat("warmth").map((field) => [field, initialForm[field]]),
          );
          setForm((previous) => ({ ...previous, ...restored }));
        }
        setClassificationError(getClosetErrorMessage(error, "AI 분류에 실패했어요."));
      }
    } finally {
      if (classificationRequest.current === request) {
        classificationRequest.current = null;
        if (!request.signal.aborted) changeClassifying(false);
      }
    }
  }

  async function save() {
    if (savingRef.current || classificationRequest.current) return;
    setSaveError("");
    if (nameError || !hasName) {
      setNameRequired(true);
      nameInputRef.current?.focus();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      await onSubmit({
        form,
        occasions,
        photoFile,
        classification,
        editedFields: editedFields.current,
        // 이미 있던 다른 벌의 위치(수정). 바뀌지 않았어도 늘 보낸다.
        groupPieceLocations: isEdit
          ? rows.filter((row) => row.clothesId != null)
            .map(({ clothesId, storageLocationId }) => ({ clothesId, storageLocationId }))
          : null,
        // 줄여서 뺀, 이미 있던 벌(수정).
        removedPieceIds: initialRows
          .filter((initial) => !rows.some((row) => row.clothesId === initial.clothesId))
          .map((initial) => initial.clothesId),
        // 새로 늘린 벌의 보관 위치. 없으면 null.
        pieceLocationIds: rows.some((row) => row.clothesId == null)
          ? rows.filter((row) => row.clothesId == null).map((row) => row.storageLocationId ?? form.storageLocationId)
          : null,
      });
    } catch (error) {
      const fallback = (!error.isAxiosError && error.message) || text.saveFallback;
      setSaveError(getClosetErrorMessage(error, fallback));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // 벌 수를 바꾼다. 늘리면 맨 뒤에 새 벌을 붙이고, 줄이면 맨 뒤 벌부터 뺀다(이미 있던 벌이면 저장할 때 지운다).
  // 1벌로 줄이면 '여러 벌' 칸이 닫힌다.
  function changePieceCount(count) {
    const next = Math.max(count, minCount) - 1;
    setRows((previous) => {
      if (next > previous.length) {
        return [...previous, ...Array.from({ length: next - previous.length }, () => ({ storageLocationId: null }))];
      }
      return previous.slice(0, next);
    });
  }

  function toggleMultiple() {
    changePieceCount(multiple ? 1 : 2);
  }

  function changePieceLocation(index, storageLocationId) {
    setRows((previous) => previous.map((row, rowIndex) =>
      rowIndex === index ? { ...row, storageLocationId } : row
    ));
  }

  async function addLocation() {
    const name = newLocation.trim();
    if (!name || savingLocationRef.current) return;

    setCreateLocationError("");
    savingLocationRef.current = true;
    setSavingLocation(true);
    try {
      const location = await createStorageLocation(name);
      setLocations((previous) => [...previous, location]);
      updateFields({ storageLocationId: String(location.storageLocationId) });
      setNewLocation("");
      setLocationOpen(false);
    } catch (error) {
      setCreateLocationError(getClosetErrorMessage(error, "보관 위치를 만들지 못했어요."));
    } finally {
      savingLocationRef.current = false;
      setSavingLocation(false);
    }
  }

  // React Compiler가 메모이제이션을 맡으므로 useCallback 없이 둔다.
  function closeLocationModal() {
    if (savingLocationRef.current) return;
    setNewLocation("");
    setCreateLocationError("");
    setLocationOpen(false);
  }

  function handleLocationKeyDown(event) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void addLocation();
    }
  }

  function changeNewLocationName(event) {
    setNewLocation(event.target.value);
    if (createLocationError) setCreateLocationError("");
  }

  let classificationMessage = text.idleMessage;
  if (classifying) {
    classificationMessage = "AI가 사진을 분류하고 있어요…";
  } else if (classification) {
    classificationMessage = "AI가 채운 값을 확인하고 필요하면 고쳐주세요.";
  }

  let classificationAlert = null;
  if (classificationError) {
    if (ambiguousPhoto) {
      classificationAlert = <span className="whitespace-pre-line">{classificationError}</span>;
    } else if (isEdit) {
      classificationAlert = classificationError;
    } else {
      classificationAlert = `${classificationError} 옷 정보를 직접 입력해 등록할 수 있어요.`;
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-16">
      {/* 사진 선택 및 분류 안내 */}
      <section aria-label="옷 사진" className="flex flex-col gap-3">
        <PhotoUpload
          title={photoTitle}
          height="clamp(240px, 32vw, 420px)"
          previewUrl={photoPreview || photoUrl}
          onSelect={selectPhoto}
          {...(isEdit ? { changeLabel: "사진 바꾸기" } : {})}
        />
        {photoError && <AlertBox message={photoError} />}
        {classificationAlert && <AlertBox message={classificationAlert} />}
        <p className="text-xs text-sub">쇼핑몰 상품 사진을 저장해서 올려도 돼요.</p>
      </section>

      <fieldset disabled={classifying} aria-busy={classifying} className="flex min-w-0 flex-col gap-4">
        <div>
          <h2 className="text-[17px] font-bold">{text.infoTitle}</h2>
          <p role="status" className="mt-1 text-[13px] text-sub">
            {classificationMessage}
          </p>
        </div>
        <Input
          label="이름"
          ref={nameInputRef}
          value={form.name}
          error={nameError}
          onChange={(event) => updateFields({ name: event.target.value })}
          placeholder="예: 울 터틀넥 니트"
          hint={text.nameHint}
          required
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="분류" options={CATEGORY_OPTIONS} value={form.category} onChange={changeCategory} />
          {isCarryItem ? (
            <Input label="종류" value={form.subType} placeholder="예: 우산, 핫팩"
              onChange={(event) => updateFields({ subType: event.target.value })} />
          ) : (
            <Select label="종류" options={subTypeOptions}
              value={listedSubTypes.includes(form.subType) ? form.subType : CUSTOM_SUB_TYPE}
              onChange={changeSubType} />
          )}
          <Select label="소재" options={MATERIAL_OPTIONS} value={form.material}
            onChange={(material) => updateFields({ material })} />
        </div>

        {!isCarryItem && !listedSubTypes.includes(form.subType) && (
          <Input label="종류 직접 입력" value={form.subType} placeholder="예: 한복, 판초"
            onChange={(event) => updateFields({ subType: event.target.value })} />
        )}

        {!isCarryItem && (
          <>
            {isPartialWarmth(form.category) ? (hasSeasonChoice(form.subType) && (
              <div className="py-2">
                <p className="mb-1.5 text-[13px] font-medium">보온</p>
                <Segmented label="보온" options={SEASON_USE_OPTIONS} value={form.seasonUse}
                  onChange={changeSeasonUse} />
                <p className="mt-1.5 text-xs text-sub">
                  액세서리·양말·신발은 두께 대신 쓰임새로 구분해요. 장갑·울 머플러·털 부츠는 방한용, 샌들·밀짚모자·페이크삭스는 여름용이에요.
                </p>
              </div>
            )) : (
              <WarmthPicker value={form.warmth} onChange={changeWarmth} hint={text.warmthHint} />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[13px] font-medium">통풍</p>
                <Segmented label="통풍" options={BREATHABILITY_OPTIONS} value={form.breathability}
                  onChange={(breathability) => updateFields({ breathability })} />
                <p className="mt-1.5 text-xs text-sub">덥고 습한 날 추천에 써요.</p>
              </div>
              {isUpperBody && (
                <div>
                  <p className="mb-1.5 text-[13px] font-medium">목 부분</p>
                  <Segmented label="목 부분" options={NECK_COVER_OPTIONS} value={form.neckCover}
                    onChange={(neckCover) => updateFields({ neckCover })} />
                  <p className="mt-1.5 text-xs text-sub">상의와 원피스만 정해요. 바람 부는 날 추천에 써요.</p>
                </div>
              )}
              {isUpperBody && (
                <div>
                  <p className="mb-1.5 text-[13px] font-medium">겹쳐 입기</p>
                  <Segmented label="겹쳐 입기" options={LAYERABLE_OPTIONS} value={form.layerable}
                    onChange={(layerable) => updateFields({ layerable })} />
                  <p className="mt-1.5 text-xs text-sub">다른 옷과 겹쳐 입을 수 있는지 여부예요.</p>
                </div>
              )}
            </div>
          </>
        )}

        <section aria-labelledby="clothes-occasion" className="mt-3 flex flex-col gap-2.5 border-t border-line-2 pt-6">
          <div className="flex items-baseline gap-2">
            <h2 id="clothes-occasion" className="text-[17px] font-bold">어울리는 상황</h2>
            <span className="text-xs text-sub">선택 · 여러 개</span>
          </div>
          <div role="group" aria-labelledby="clothes-occasion" className="flex flex-wrap gap-2">
            {Object.entries(OccasionTag).map(([occasion, label]) => (
              <Chip key={occasion} selected={occasions.includes(occasion)} showCheck onClick={() => toggleOccasion(occasion)}>
                {label}
              </Chip>
            ))}
          </div>
          <p className="text-xs text-sub">아무것도 고르지 않으면 &apos;일상&apos;으로 봐요. AI가 자동으로 붙이지 않고, 추천 때 참고만 해요.</p>
        </section>

        <div className="mt-3 border-t border-line-2 pt-6">
          <h2 className="text-[17px] font-bold">보관 위치</h2>
          <p className="mt-1 text-[13px] text-sub">추천받을 때 어디서 꺼내면 되는지 같이 알려드려요.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col">
            <Select label="위치" options={locationOptions} value={form.storageLocationId}
              onChange={(storageLocationId) => updateFields({ storageLocationId })} />
            <Button variant="text" size="sm" pad="none" className="min-h-9 self-start"
              onClick={() => setLocationOpen(true)} disabled={loadingLocations || saving}>
              + 새 위치 만들기
            </Button>
            {loadingLocations && <Loading variant="text" message="보관 위치를 불러오는 중이에요." />}
            {locationLoadError && <AlertBox message={locationLoadError} />}
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium">지금 상태</p>
            <Segmented label="지금 상태" options={STATUS_OPTIONS} value={form.storageStatus}
              onChange={(storageStatus) => updateFields({ storageStatus })} />
            <p className="mt-1.5 text-xs text-sub">&apos;보관 중&apos;이라면 추천에서 제외하고, 입을 계절이 될 때 알려드려요.</p>
          </div>
        </div>

        <div className="rounded-xl bg-bg-1 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">같은 옷이 여러 벌인가요?</p>
              <p className="mt-1 text-xs text-sub">{text.multipleHint}</p>
            </div>
            <Chip selected={multiple} onClick={toggleMultiple}>
              여러 벌이에요
            </Chip>
          </div>
          {multiple && (
            <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
              <div role="group" aria-label="몇 벌인가요?" className="flex items-center gap-2">
                <span className="text-sm text-sub">몇 벌인가요?</span>
                <Stepper value={rows.length + 1} min={minCount} unitLabel={`${rows.length + 1}벌`}
                  decreaseLabel="한 벌 줄이기" increaseLabel="한 벌 추가"
                  onChange={changePieceCount} />
              </div>
              {rows.map((row, index) => (
                <div key={row.clothesId ?? `new-${index}`} className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-3">
                  <label htmlFor={`${pieceId}-${index}`} className="text-xs text-sub">
                    {index + 2}번째 벌
                  </label>
                  <Select
                    id={`${pieceId}-${index}`}
                    options={locationOptions}
                    value={row.storageLocationId ?? form.storageLocationId}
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

        {saveError && <AlertBox message={saveError} />}
        <div className="flex flex-wrap items-center gap-3 border-t border-line-2 pt-5">
          {onDelete && (
            <Button variant="danger" pad="none" disabled={saving} onClick={onDelete}>이 옷 삭제</Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button onClick={() => router.push("/closet")} variant="secondary">취소</Button>
            <Button onClick={save} disabled={saving || loadingLocations || submitDisabled}>
              {saving ? "저장 중…" : submitLabel}
            </Button>
          </div>
        </div>
      </fieldset>

      <Modal
        open={locationOpen}
        title="새 보관 위치 만들기"
        onClose={closeLocationModal}
        footer={
          <>
            <Button variant="secondary" onClick={closeLocationModal} disabled={savingLocation}>취소</Button>
            <Button onClick={addLocation} disabled={savingLocation || !newLocation.trim()}>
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
            error={createLocationError}
            disabled={savingLocation}
            required
          />
        </div>
      </Modal>
    </div>
  );
}
