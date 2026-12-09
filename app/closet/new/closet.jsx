"use client";

import ClothesForm, { CLASSIFIED_FIELDS, emptyClothesForm, toClothesInfo, toStorageLocationId } from "../ClothesForm";
import PhotoClassificationLoading from "../PhotoClassificationLoading";
import { listHref, readListQuery } from "../listQuery";

import { createClothes } from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { useLayoutEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BackLink, useToast } from "@/components/common";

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

  return <ClothesRegistration key={formVersion} />;
}

function ClothesRegistration() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { category, page } = readListQuery(searchParams);
  // 취소·뒤로는 보던 목록으로 돌아간다. 등록한 뒤에는 새 옷이 보이도록 전체 1쪽으로 간다.
  const backHref = listHref(category, page);
  const { user, isRestoring } = useAuth();
  const { showToast } = useToast();
  const [classifying, setClassifying] = useState(false);

  // 옷 등록 API 요청. 실패하면 throw해서 폼이 저장 버튼 위에 알린다.
  async function register({ form, occasions, photoFile, classification, pieceLocationIds }) {
    if (user?.userId == null) throw new Error("로그인한 뒤 옷을 등록해 주세요.");
    if (!photoFile) throw new Error("옷 사진을 첨부해 주세요.");

    const clothesInfo = toClothesInfo(form);
    // AI 값을 하나라도 고쳤으면 사용자가 수정한 옷으로 표시한다.
    const userEdited = !classification
      || CLASSIFIED_FIELDS.some((field) => clothesInfo[field] !== classification[field]);
    // 첫 번째 벌은 위에서 고른 위치, 두 번째 벌부터는 벌마다 고른 위치
    const storageLocations = [form.storageLocationId, ...(pieceLocationIds ?? [])]
      .map((id) => ({ storageLocationId: toStorageLocationId(id) }));

    await createClothes({
      ...clothesInfo,
      userEdited,
      storageStatus: form.storageStatus,
      tags: occasions,
      ...(pieceLocationIds ? { pieces: storageLocations } : storageLocations[0]),
    }, photoFile);

    showToast("옷을 등록했어요.");
    router.push("/closet");
  }

  return (
    <main inert={classifying} aria-busy={classifying}
      className="mx-auto flex w-full max-w-300 flex-1 flex-col gap-6 px-5 pt-8 pb-14 sm:px-10">
      <PhotoClassificationLoading open={classifying} />
      <header className="flex flex-col gap-2">
        <BackLink href={backHref}>내 옷장</BackLink>
        <h1 className="text-[28px] font-bold text-ink">옷 등록</h1>
      </header>
      <ClothesForm
        mode="create"
        initialValues={emptyClothesForm()}
        submitLabel="옷장에 저장"
        submitDisabled={isRestoring}
        onSubmit={register}
        onClassifyingChange={setClassifying}
        cancelHref={backHref}
      />
    </main>
  );
}
