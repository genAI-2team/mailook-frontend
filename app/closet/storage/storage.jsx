"use client";

import { getClosetErrorMessage } from "../getClosetErrorMessage";
import { listHref, readListQuery } from "../listQuery";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createStorageLocation,
  deleteStorageLocation,
  getStorageLocationSummary,
  renameStorageLocation,
} from "@/api/clothesApi";
import { useAuth } from "@/app/context/AuthContext";
import { AlertBox, BackLink, Button, ConfirmModal, EmptyState, Input, Loading, Modal } from "@/components/common";

const MAX_NAME_LENGTH = 30;

export default function StorageLocationsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { category, page } = readListQuery(searchParams);
  const { user, isRestoring, authError } = useAuth();

  return (
    <main className="mx-auto flex w-full max-w-300 flex-1 flex-col px-5 pt-8 pb-12 sm:px-10">
      <div className="flex w-full max-w-180 flex-col gap-6">
      <header className="flex flex-col gap-2">
      <BackLink href={listHref(category, page)}>내 옷장</BackLink>
        <h1 className="text-[28px] font-bold text-ink">보관 위치 관리</h1>
        <p className="text-sm text-sub">추천할 때 옷을 어디서 꺼내면 되는지 함께 알려드려요.</p>
      </header>
      {isRestoring && <Loading variant="text" message="로그인 확인 중…" />}
      {!isRestoring && authError && <AlertBox message="로그인 상태를 확인해 주세요." />}
      {!isRestoring && !authError && !user && (
        <div className="flex flex-col items-center bg-bg-1 pb-6">
          <EmptyState title="로그인하면 보관 위치를 관리할 수 있어요" />
          <Button onClick={() => router.push("/login")}>로그인</Button>
        </div>
      )}
      {!isRestoring && !authError && user && <StorageLocations key={user.userId} />}
      </div>
    </main>
  );
}

function StorageLocations() {
  const [locations, setLocations] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [renameName, setRenameName] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    const request = new AbortController();
    async function loadLocations() {
      try {
        const rows = await getStorageLocationSummary(request.signal);
        if (!request.signal.aborted) {
          setLocations(rows);
          setLoadError("");
        }
      } catch (error) {
        if (!request.signal.aborted) {
          setLoadError(getClosetErrorMessage(error, "보관 위치를 불러오지 못했어요."));
        }
      }
    }
    void loadLocations();
    return () => request.abort();
  }, [reload]);

  async function saveChange(change, onSuccess) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setActionError("");
    try {
      await change();
      onSuccess();
      setReload((previous) => previous + 1);
    } catch (error) {
      setActionError(getClosetErrorMessage(error, "변경 내용을 저장하지 못했어요."));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function addLocation() {
    const name = newName.trim();
    if (!name) return;
    return saveChange(() => createStorageLocation(name), () => {
      setNewName("");
    });
  }

  function openRename(location) {
    setActionError("");
    setRenameName(location.name);
    setRenaming(location);
  }

  const closeRename = useCallback(() => {
    if (savingRef.current) return;
    setRenaming(null);
    setActionError("");
  }, []);

  function saveName() {
    const name = renameName.trim();
    if (!renaming || !name) return;
    return saveChange(() => renameStorageLocation(renaming.storageLocationId, name), () => setRenaming(null));
  }

  function openDelete(location) {
    setActionError("");
    setDeleting(location);
  }

  function closeDelete() {
    if (savingRef.current) return;
    setDeleting(null);
    setActionError("");
  }

  function deleteLocation() {
    if (!deleting) return;
    return saveChange(() => deleteStorageLocation(deleting.storageLocationId), () => setDeleting(null));
  }

  function submitOnEnter(event, save) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      void save();
    }
  }

  return (
    <section aria-label="보관 위치 목록" className="flex flex-col gap-1 border-t border-line pt-6">
      {loadError && (
        <AlertBox message={loadError} actionLabel="다시 시도" onAction={() => setReload((previous) => previous + 1)} />
      )}
      {!locations && !loadError && <Loading variant="text" message="보관 위치를 불러오는 중…" />}
      {locations && (
        <>
          <ul className="divide-y divide-line-2 border-b border-line-2">
            {locations.map((location) => (
              <li key={location.storageLocationId ?? "unassigned"} className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-2">
                <div>
                  <h2 className="text-[15px] font-medium text-ink">
                    {location.storageLocationId == null ? "지정 없음" : location.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-sub">
                    {location.clothesCount > 0 ? `옷 ${location.clothesCount}벌` : "비어 있음"}
                  </p>
                </div>
                {location.storageLocationId == null ? (
                  <span className="text-xs text-sub">기본 항목</span>
                ) : (
                  <div className="flex items-center gap-1">
                    <Button variant="text" size="list" disabled={saving} onClick={() => openRename(location)}>이름 바꾸기</Button>
                    <Button variant="danger" size="list" disabled={saving} onClick={() => openDelete(location)}>삭제</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <Input aria-label="새 보관 위치 이름" placeholder="새 위치 이름 (예: 베란다 수납함)"
              value={newName} maxLength={MAX_NAME_LENGTH} disabled={saving}
              onChange={(event) => setNewName(event.target.value)}
              onKeyDown={(event) => submitOnEnter(event, addLocation)}
              error={!renaming && !deleting ? actionError : ""} />
            <Button disabled={saving || !newName.trim()} onClick={addLocation}>
              {saving && !renaming && !deleting ? "추가 중…" : "추가"}
            </Button>
          </div>
        </>
      )}

      <Modal open={Boolean(renaming)} title="보관 위치 이름 바꾸기" onClose={closeRename}
        footer={
          <>
            <Button variant="secondary" disabled={saving} onClick={closeRename}>취소</Button>
            <Button disabled={saving || !renameName.trim()} onClick={saveName}>{saving ? "저장 중…" : "저장"}</Button>
          </>
        }>
        <Input label="위치 이름" value={renameName} maxLength={MAX_NAME_LENGTH}
          disabled={saving} onChange={(event) => setRenameName(event.target.value)}
          onKeyDown={(event) => submitOnEnter(event, saveName)}
          error={renaming ? actionError : ""} />
      </Modal>

      {deleting && (
        <ConfirmModal open title={`'${deleting.storageLocationId == null ? "지정 없음" : deleting.name}'을(를) 삭제할까요?`}
          message={
            <>
              <p>들어 있던 옷 {deleting.clothesCount}벌은 &apos;지정 없음&apos;으로 바뀌어요.</p>
              {actionError && <AlertBox message={actionError} />}
            </>
          }
          confirmLabel={saving ? "삭제 중…" : "삭제"} danger onConfirm={deleteLocation} onCancel={closeDelete} />
      )}
    </section>
  );
}
