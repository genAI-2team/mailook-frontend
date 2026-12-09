"use client";

import { getClosetErrorMessage } from "../getClosetErrorMessage";
import ClothesForm, { clothesFormFromDetail, toClothesInfo, toStorageLocationId } from "../ClothesForm";
import DeleteClothesDialog from "../DeleteClothesDialog";
import PhotoClassificationLoading from "../PhotoClassificationLoading";
import { listHref, readListQuery } from "../listQuery";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getClothesDetail, updateClothes } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, BackLink, Button, EmptyState, Loading } from "@/components/common";

export default function ClothesDetailPage() {
  const router = useRouter();
  const { clothesId } = useParams();
  const searchParams = useSearchParams();
  const { category, page } = readListQuery(searchParams);
  // 취소·뒤로·저장·삭제 뒤에는 보던 목록(카테고리·페이지)으로 돌아간다.
  const backHref = listHref(category, page);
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
      backHref={backHref} setClassifying={setClassifying} />;
  }

  return (
    <main inert={classifying} aria-busy={classifying}
      className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-5 pt-8 pb-12 sm:px-10">
      <PhotoClassificationLoading open={classifying} />
      <header className="flex flex-col gap-2">
        <BackLink href={backHref}>내 옷장</BackLink>
        <h1 className="text-[28px] font-bold text-ink">옷 정보 수정</h1>
      </header>
      {content}
    </main>
  );
}

function ClothesDetail({ clothesId, backHref, setClassifying }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDetail() {
      try {
        const detail = await getClothesDetail(clothesId, controller.signal);
        if (!controller.signal.aborted) setResult({ detail });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({ error: getClosetErrorMessage(error, "옷 정보를 불러오지 못했어요.") });
        }
      }
    }

    void loadDetail();
    return () => controller.abort();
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

  return <ClothesEdit detail={result.detail} backHref={backHref} setClassifying={setClassifying} />;
}

function ClothesEdit({ detail, backHref, setClassifying }) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);

  // 바뀐 값만 보낸다. 실패하면 throw해서 폼이 저장 버튼 위에 알린다.
  async function save({ form, occasions, photoFile, classification, editedFields, groupPieceLocations, removedPieceIds, pieceLocationIds }) {
    const clothesInfo = toClothesInfo(form);
    const changes = { tags: occasions };
    if (photoFile && classification && !detail.userEdited && editedFields.size === 0) {
      // 사진만 바꾸고 AI 값을 그대로 받았으면 분류 결과로 저장한다.
      changes.photoClassification = clothesInfo;
    } else if (!photoFile || classification || editedFields.size > 0) {
      Object.assign(changes, clothesInfo);
    }
    // 보관 위치·상태는 바뀌지 않았어도 늘 보낸다. 서버는 받은 값으로 저장하고, 위치 null은 지정 없음이다.
    changes.storageLocationId = toStorageLocationId(form.storageLocationId);
    changes.storageStatus = form.storageStatus;
    // 같은 묶음의 다른 벌 위치. 벌마다 따로 저장된다.
    if (groupPieceLocations) {
      changes.groupPieces = groupPieceLocations.map(({ clothesId, storageLocationId }) => ({
        clothesId,
        storageLocationId: toStorageLocationId(storageLocationId),
      }));
    }
    // '몇 벌'을 줄여서 뺀, 이미 있던 벌.
    if (removedPieceIds?.length) {
      changes.removedPieceIds = removedPieceIds;
    }
    if (pieceLocationIds) {
      changes.pieces = pieceLocationIds.map((id) => ({ storageLocationId: toStorageLocationId(id) }));
    }

    await updateClothes(detail.clothesId, changes, photoFile);
    router.push(backHref);
  }

  return (
    <>
      <ClothesForm
        mode="edit"
        initialValues={clothesFormFromDetail(detail)}
        photoUrl={detail.imageUrl ?? ""}
        photoTitle={`${detail.name} 사진`}
        currentLocationName={detail.storageLocationName}
        groupPieces={detail.pieces ?? []}
        currentClothesId={detail.clothesId}
        submitLabel="저장"
        onSubmit={save}
        onClassifyingChange={setClassifying}
        onDelete={() => setDeleteOpen(true)}
        cancelHref={backHref}
      />
      {deleteOpen && (
        <DeleteClothesDialog
          clothesId={detail.clothesId}
          name={detail.name}
          onCancel={() => setDeleteOpen(false)}
          onDeleted={() => router.replace(backHref)}
        />
      )}
    </>
  );
}
