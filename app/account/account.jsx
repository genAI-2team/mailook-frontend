"use client";

// 인증된 회원의 계정 수정 및 탈퇴 화면.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertBox, Button, ConfirmModal, Input, Loading } from "@/components/common";
import { SIGNUP_LIMITS } from "@/constants";
// [변경 후 — 2026-11-28] 탈퇴 버튼 클릭 시 서버에서 현재 회원 정보를 다시 조회한다.
import { getCurrentUser } from "@/api/auth";
import { updateNickname, changePassword, withdrawAccount } from "@/api/account";
import { useAuth } from "../context/AuthContext";
import styles from "./account.module.css";

function AccountForm({ user, logout, updateAccount }) {
  const router = useRouter();
  const [nickname, setNickname] = useState(user.nickname ?? "");
  const [nicknameError, setNicknameError] = useState("");
  // 현재 비밀번호는 입력 상태에만 보관한다. 저장소·Context·로그에 기록하지 않는다.
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordErrors, setPasswordErrors] = useState({});
  const [nicknameNotice, setNicknameNotice] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  // [신규 — 2026-11-28] Context의 닉네임이나 고정 문자열로 회원 상태를 추정하지 않는다.
  const [withdrawalUser, setWithdrawalUser] = useState(null);
  const [withdrawalLoading, setWithdrawalLoading] = useState(false);
  const [withdrawalError, setWithdrawalError] = useState("");
  const [busy, setBusy] = useState(false);
  const errorMessage = (error) => error.response?.data?.message || "요청에 실패했습니다. 다시 시도해 주세요.";

  async function handleOpenWithdrawal() {
    if (withdrawalLoading) return;
    setWithdrawalLoading(true);
    setWithdrawalError("");
    setWithdrawalUser(null);
    try {
      const currentUser = await getCurrentUser();
      // 기존 회원 조회 API로 로그인 상태를 확인한다. 최종 활성 상태는 탈퇴 API에서도 검사한다.
      if (!currentUser?.userId) {
        setWithdrawalError("회원 정보를 확인할 수 없습니다. 다시 로그인해 주세요.");
        return;
      }
      setWithdrawalUser(currentUser);
      setWithdrawalOpen(true);
    } catch {
      setWithdrawalError("회원 상태를 조회하지 못했습니다. 로그인 상태와 연결을 확인한 후 다시 시도해 주세요.");
    } finally {
      setWithdrawalLoading(false);
    }
  }

  // 닉네임 저장 이벤트: 비밀번호 검증이나 탈퇴 이벤트와 독립적으로 실행한다.
  async function handleSaveNickname(event) {
    event.preventDefault();
    if (busy) return;
    const value = nickname.trim();
    if (!new RegExp(`^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9]{1,${SIGNUP_LIMITS.NICKNAME}}$`).test(value)) {
      setNicknameError(`닉네임은 공백·특수문자 없이 한글·영문·숫자 ${SIGNUP_LIMITS.NICKNAME}자 이내로 입력해 주세요.`);
      setNicknameNotice("");
      return;
    }
    setNicknameError("");
    setNickname(value);
    setBusy(true);
    setNicknameNotice("");
    try {
      const result = await updateNickname(value);
      updateAccount(result);
      setNicknameNotice("닉네임이 저장되었습니다.");
    } catch (error) {
      setNicknameError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    if (busy) return;
    const errors = {};
    if (!currentPassword) errors.current = "현재 비밀번호를 입력해 주세요.";
    if (!new RegExp(`^(?=[A-Za-z0-9]{2,${SIGNUP_LIMITS.PASSWORD}}$)(?=.*[0-9])[A-Za-z][A-Za-z0-9]*$`).test(newPassword)) {
      errors.next = "새 비밀번호는 영문자로 시작하는 영문·숫자 조합 2~20자로 입력해 주세요.";
    }
    if (!confirmation) errors.confirmation = "새 비밀번호 확인을 입력해 주세요.";
    else if (newPassword !== confirmation) errors.confirmation = "새 비밀번호가 서로 일치하지 않습니다.";
    setPasswordErrors(errors);
    setPasswordNotice("");
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      await changePassword({ currentPassword, newPassword, confirmation });
      setPasswordNotice("비밀번호가 변경되었습니다.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
    } catch (error) {
      const message = errorMessage(error);
      if (message.includes("현재 비밀번호")) setPasswordErrors({ current: message });
      else setPasswordNotice(message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmWithdrawal() {
    if (busy) return;
    setBusy(true);
    setWithdrawalError("");
    try {
      await withdrawAccount();
      logout();
      router.replace("/login");
    } catch (error) {
      setWithdrawalOpen(false);
      setWithdrawalError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className={styles.section} aria-labelledby="account-information">
        <h2 id="account-information">계정 정보</h2>
        <Input label="이메일" value={user.email ?? ""} readOnly className={styles.email} hint="이메일은 로그인 아이디라 바꿀 수 없어요." />
        <form onSubmit={handleSaveNickname} noValidate className={styles.nicknameForm}>
          <Input label="닉네임" value={nickname} maxLength={SIGNUP_LIMITS.NICKNAME} autoComplete="nickname" error={nicknameError} onChange={(event) => { setNickname(event.target.value); setNicknameNotice(""); }} />
          <Button type="submit" data-event-id="saveNickname" disabled={busy}>저장</Button>
        </form>
        {nicknameNotice && <p role="status" className={styles.notice}>{nicknameNotice}</p>}
      </section>

      <section className={styles.section} aria-labelledby="account-password">
        <h2 id="account-password">비밀번호 변경</h2>
        <form onSubmit={handleChangePassword} noValidate className={styles.passwordForm}>
          <Input label="현재 비밀번호" type="password" value={currentPassword} autoComplete="current-password" error={passwordErrors.current} onChange={(event) => setCurrentPassword(event.target.value)} />
          <div className={styles.passwordPair}>
            <Input label="새 비밀번호" type="password" value={newPassword} maxLength={SIGNUP_LIMITS.PASSWORD} autoComplete="new-password" error={passwordErrors.next} onChange={(event) => { setNewPassword(event.target.value.replace(/[^A-Za-z0-9]/g, "")); setPasswordNotice(""); }} />
            <Input label="새 비밀번호 확인" type="password" value={confirmation} maxLength={SIGNUP_LIMITS.PASSWORD} autoComplete="new-password" error={passwordErrors.confirmation} onChange={(event) => { setConfirmation(event.target.value.replace(/[^A-Za-z0-9]/g, "")); setPasswordNotice(""); }} />
          </div>
          <p className={styles.hint}>영문자로 시작 · 영문·숫자 조합 · 2~{SIGNUP_LIMITS.PASSWORD}자</p>
          {passwordNotice && <p role="status" className={styles.notice}>{passwordNotice}</p>}
          <div className={styles.actions}><Button type="submit" data-event-id="changePassword" disabled={busy}>비밀번호 변경</Button></div>
        </form>
      </section>

      <section className={styles.withdrawal} aria-labelledby="account-withdrawal">
        <div><h2 id="account-withdrawal">회원 탈퇴</h2><p className={styles.hint}>탈퇴하면 다시 로그인할 수 없어요.</p></div>
        {/* [변경 전 — 2026-11-28]
        <Button variant="outline" className={styles.danger} onClick={() => setWithdrawalOpen(true)}>탈퇴하기</Button>
        */}
        {/* [변경 후 — 2026-11-28] DB 조회 응답을 받은 다음 확인창을 연다. */}
        <Button variant="outline" data-event-id="openWithdrawal" className={styles.danger} disabled={withdrawalLoading || busy} onClick={handleOpenWithdrawal}>{withdrawalLoading ? "회원 정보 조회 중…" : "탈퇴하기"}</Button>
      </section>
      {withdrawalError && <p role="alert" className={styles.notice}>{withdrawalError}</p>}
      {/* [변경 전 — 2026-11-28] 확인창에서 현재 회원 상태 대신 탈퇴 예정 값을 고정 표시했다.
        <dt>회원 상태 (users.status)</dt><dd>WITHDRAWN</dd>
        <dt>탈퇴 일시 (users.withdrawn_at)</dt><dd>탈퇴 요청이 처리되는 현재 시각</dd>
      */}
      {/* [변경 후 — 2026-11-28] 서버가 반환한 현재 상태와 탈퇴 일시를 표시한다. */}
      <ConfirmModal open={withdrawalOpen} title="회원 탈퇴 확인" danger confirmLabel={busy ? "처리 중…" : "탈퇴하기"} onCancel={() => { if (!busy) setWithdrawalOpen(false); }} onConfirm={handleConfirmWithdrawal}
        message={<div className={styles.modalMessage}><p>{withdrawalUser?.nickname}님, 정말 탈퇴하시겠습니까?</p><p>확인하면 회원 상태가 WITHDRAWN으로 변경되고 탈퇴 일시가 기록됩니다. 이후 로그인 화면으로 이동합니다.</p></div>} />
    </>
  );
}

export default function Account() {
  const { user, isRestoring, authError, retryRestore, logout, updateAccount } = useAuth();
  return (
    <main className={styles.page} data-screen-id="account">
      <div className={styles.content}>
        <header className={styles.heading}><h1>내 계정</h1><p>로그인 정보와 비밀번호를 관리해요.</p></header>
        {isRestoring ? <Loading variant="text" title="회원 정보를 불러오고 있습니다." />
          : authError ? <AlertBox title="회원 정보를 불러오지 못했습니다." message={authError} actionLabel="다시 시도" onAction={retryRestore} />
            : user ? <AccountForm key={user.userId ?? user.email} user={user} logout={logout} updateAccount={updateAccount} />
              : <div className={styles.loginRequired}><p>로그인 후 내 계정을 확인할 수 있습니다.</p><Button href="/login">로그인</Button></div>}
      </div>
    </main>
  );
}
