"use client";

// 집, 성향 설정을 하지 않은 유저를 구분하기 위하여 useState 추가
import { useEffect, useState } from "react";
// [추가 — 2026-11-30] 화면 이동, 공통 인증 상태, 대기·오류 표시 컴포넌트를 사용한다.
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./context/AuthContext";
import { AlertBox, Loading, useToast } from "@/components/common";
import { getMyPlaces } from "@/api/placeEditor";
import { getUserSetting } from "@/api/userSetting";
import { getPreference } from "@/api/preference";
import { takeSummaryNotice } from "./lib/preferenceSummary";
import { logExecution } from "./lib/logger";
import Footer from "@/components/common/layout/Footer";
import Header from "@/components/common/layout/Header";
import { isSignupPath } from "@/components/common/layout/nav";

// 로그인·회원가입은 헤더 없이 두고, 나머지 화면은 헤더와 푸터로 감싼다.
// 닉네임은 로그인 담당의 GET /api/users/me로 붙인다.
// 성향 정리가 끝나면 다음 화면을 열 때 summarizedAt을 비교해 토스트를 띄운다.
export default function AppShell({ children }) {
  const pathname = usePathname() || "/";
  // [추가 1] AuthProvider가 복원한 로그인 상태를 받아 모든 화면에서 공통으로 검사한다.
  // user: 로그인 회원 / isRestoring: 서버 인증 확인 중 / authError: 확인 중 통신 오류.
  // retryRestore: 오류 안내의 '다시 시도' 버튼에서 인증 확인을 다시 실행한다.
  const router = useRouter();
  const { showToast } = useToast();
  const { user, isRestoring, authError, retryRestore } = useAuth();
  // [추가 2] 로그인과 계정 생성만 공개한다. '/'를 포함한 나머지는 보호 화면이다.
  // /signup/preference는 계정 생성 후 발급된 JWT가 있어야 하므로 공개 목록에 넣지 않는다.
  // 추가: 현재 접속한 화면이 홈일 때, 집과 성향의 설정 여부를 검사
  const isPublicScreen = pathname === "/login" || pathname === "/signup";
  const isHomeScreen = pathname === "/" || pathname === "/home";
  const [isCheckingSetup, setIsCheckingSetup] = useState(true);
  const [setupError, setSetupError] = useState("");

  // [추가 3] 복원이 끝나고 오류도 없는데 회원이 없으면 비로그인으로 판단한다.
  // replace는 현재 보호 화면을 로그인 화면으로 교체해 뒤로가기로 다시 진입하는 것을 줄인다.
  // useEffect는 화면 렌더링 후 실행되므로 아래 '추가 5'에서 children도 별도로 숨긴다.
  useEffect(() => {
    if (!isPublicScreen && !isRestoring && !authError && !user) {
      router.replace("/login");
    }
  }, [isPublicScreen, isRestoring, authError, user, router]);

  // 홈 진입 시 집과 성향 설정 여부 검사
useEffect(() => {
  if (!isHomeScreen || isRestoring || authError || !user?.userId) {
    return;
  }

  let cancelled = false;

  async function checkSetup() {
    setIsCheckingSetup(true);
    setSetupError("");

    try {
      // 1. 내 집이 등록되어 있는지 확인
      const places = await getMyPlaces({ userId: user.userId });
      if (cancelled) return;

      const hasHome = places.some((place) => place.placeType === "HOME");

      if (!hasHome) {
      router.replace("/places?mode=complete-places");
      return;
      }

      // 2. 내 성향을 저장했는지 확인
      const setting = await getUserSetting();
      if (cancelled) return;

      if (!setting) {
        router.replace("/signup/preference");
        return;
      }

      // 3. 둘 다 설정했다면 홈 표시 허용
      setIsCheckingSetup(false);
    } catch {
      if (cancelled) return;

      setSetupError("설정 정보를 확인하지 못했습니다. 새로고침해 주세요.");
      setIsCheckingSetup(false);
    }
  }

  checkSetup();

  return () => {
    cancelled = true;
  };
}, [isHomeScreen, isRestoring, authError, user?.userId, router]);

  useEffect(() => {
    if (isPublicScreen || !user?.userId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const preference = await getPreference();
        if (cancelled) return;
        if (takeSummaryNotice(user.userId, preference?.summarizedAt)) {
          showToast("체질 정리가 끝났어요", { href: "/profile", duration: 6000 });
        }
      } catch {
        // 성향이 없거나 조회가 실패하면 안내를 띄우지 않는다.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isPublicScreen, pathname, showToast, user?.userId]);

  useEffect(() => {
    logExecution(`ROUTE AppShell: 현재 화면 ${pathname}`);
    function logClick(event) {
      const element = event.target instanceof Element ? event.target.closest("button, a, input, select, textarea, [role='button'], [data-event-id]") : null;
      if (!element) return;
      const screenId = element.closest("[data-screen-id]")?.getAttribute("data-screen-id") || pathname;
      const eventId = element.getAttribute("data-event-id") || element.id || element.getAttribute("name") || element.tagName.toLowerCase();
      logExecution(`UI screenId=${screenId} event=click eventId=${eventId}`);
    }
    document.addEventListener("click", logClick, true);
    return () => document.removeEventListener("click", logClick, true);
  }, [pathname]);
  // [추가 4] 공개 화면은 로그인 복원 결과와 관계없이 표시한다.
  if (isPublicScreen) {
    return children;
  }

  // [추가 5] 복원 중 또는 로그인 화면으로 이동 중에는 대기 안내만 표시한다.
  // children을 반환하지 않아 보호 화면이 먼저 보이거나 내부 useEffect가 실행되지 않게 한다.
  if (isRestoring || (!authError && !user)) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <Loading variant="text" title={isRestoring ? "로그인 정보를 확인하고 있습니다." : "로그인 화면으로 이동하고 있습니다."} />
      </main>
    );
  }

  // [추가 6] 서버 장애는 비로그인으로 단정하지 않는다. 보호 화면 대신 재시도 안내를 표시한다.
  // 토큰 보존과 실제 재조회는 기존 AuthContext가 처리한다.
  if (authError) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <AlertBox title="로그인 상태를 확인하지 못했습니다." message={authError} actionLabel="다시 시도" onAction={retryRestore} />
      </main>
    );
  }


  // 홈 설정 조회에 실패했을 때
if (isHomeScreen && setupError) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <AlertBox
        title="설정 정보를 확인하지 못했습니다."
        message={setupError}
      />
    </main>
  );
}

// 집과 성향 설정을 검사하거나 설정 화면으로 이동 중일 때
if (isHomeScreen && isCheckingSetup) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <Loading
        variant="text"
        title="집과 성향 설정을 확인하고 있습니다."
      />
    </main>
  );
}
  
  // [변경 7] 가입 경로의 헤더 생략은 인증 검사 이후에 적용한다.
  // 기존에는 가입 경로 전체를 먼저 반환했으나, 이제 성향 입력도 인증을 통과해야 표시된다.
  if (isSignupPath(pathname)) {
    return children;
  }

  // [설명 8] 인증 확인을 통과한 일반 화면은 기존 헤더·본문·푸터 구조로 표시한다.
  // 이 코드는 화면 접근을 제어한다. API 직접 호출의 인증·소유권 검사는 백엔드가 담당한다.
  return (
    <>
      <Header />
      <div className="flex flex-1 flex-col">{children}</div>
      <Footer />
    </>
  );
}
