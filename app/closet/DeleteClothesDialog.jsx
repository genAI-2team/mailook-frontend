"use client";

import { getClosetErrorMessage } from "./getClosetErrorMessage";

import { useRef, useState } from "react";
import { deleteClothes } from "@/api/clothesApi";
import { AlertBox, ConfirmModal } from "@/components/common";

export default function DeleteClothesDialog({ clothesId, name, onCancel, onDeleted }) {
  const pending = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function confirmDelete() {
    if (pending.current) return;
    pending.current = true;
    setDeleting(true);
    setError("");
    try {
      await deleteClothes(clothesId);
    } catch (requestError) {
      setError(getClosetErrorMessage(requestError, "옷을 삭제하지 못했어요. 다시 시도해 주세요."));
      pending.current = false;
      setDeleting(false);
      return;
    }
    onDeleted();
  }

  return (
    <ConfirmModal
      open
      title={`'${name}'을(를) 삭제할까요?`}
      message={error ? <AlertBox message={error} /> : "여러 벌로 등록한 옷은 같은 묶음에 있는 옷도 함께 삭제돼요."}
      confirmLabel={deleting ? "삭제 중…" : "삭제"}
      danger
      onConfirm={confirmDelete}
      onCancel={() => { if (!pending.current) onCancel(); }}
    />
  );
}
