import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

export async function GET(request, { params }) {
  const { recommendationId, clothesId } = await params;
  if (![recommendationId, clothesId].every((id) => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)))) {
    return Response.json({ message: "추천 또는 옷 ID가 올바르지 않습니다." }, { status: 400 });
  }
  return proxyBackend(request, `/api/recommendations/${recommendationId}/items/${clothesId}/alternatives`);
}
