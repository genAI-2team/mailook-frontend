import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

export async function POST(request, { params }) {
  const { recommendationId } = await params;
  if (!/^[1-9]\d*$/.test(recommendationId) || !Number.isSafeInteger(Number(recommendationId))) {
    return Response.json({ message: "추천 ID가 올바르지 않습니다." }, { status: 400 });
  }
  return proxyBackend(request, `/api/recommendations/${recommendationId}/wear-record`);
}
