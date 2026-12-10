import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

export function GET(request) {
  return proxyBackend(request, "/api/recommendations/today");
}

export async function POST(request) {
  const { recommendationId, situation, unwell, todayPlaceIds } = await request.json();
  if (todayPlaceIds != null && (!Array.isArray(todayPlaceIds) || todayPlaceIds.length === 0
      || new Set(todayPlaceIds).size !== todayPlaceIds.length
      || !todayPlaceIds.every((id) => Number.isSafeInteger(id) && id > 0))) {
    return Response.json({ message: "오늘 갈 활동 장소를 한 곳 이상 선택해 주세요." }, { status: 400 });
  }
  if (recommendationId != null && (!Number.isSafeInteger(recommendationId) || recommendationId <= 0)) {
    return Response.json({ message: "추천 ID가 올바르지 않습니다." }, { status: 400 });
  }
  // [2026-12-10] 추천 ID가 있으면 '다른 조합 보기'라서 regenerate로 보낸다(이전 조합과 다른 옷을 고르게 함).
  // 전에는 화면이 todayPlaceIds를 늘 함께 보내서 항상 새로 생성으로 가, 같은 조합이 반복됐다. 동선이 바뀐 경우는 화면이 ID를 빼고 보낸다.
  const create = recommendationId == null;
  const path = create ? "/api/recommendations"
    : `/api/recommendations/${recommendationId}/regenerate`;
  const forwarded = new Request(request.url, {
    method: "POST", headers: request.headers,
    body: JSON.stringify(create ? { situation, unwell, todayPlaceIds } : {}),
  });
  return proxyBackend(forwarded, path, { timeoutMs: 175000 });
}
