// 2026-12-05 추가 - 핏 확인 이미지 생성 요청과 응답을 백엔드와 연결합니다.
import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

const backendPath = "/api/users/me/body-photo";

export function POST(request) {
  // 생성에 시간이 걸릴 수 있어 응답 스트림을 전달하고 대기 시간을 210초로 설정합니다.
  return proxyBackend(request, backendPath, { imageResponse: true, timeoutMs: 210_000 });
}
