import { proxyBackend } from "../../../lib/backend-proxy.mjs";

async function forward(request, context) {
  const { placeId } = await context.params;
  if (!/^\d+$/.test(placeId)) return Response.json({ message: "잘못된 장소입니다." }, { status: 400 });
  return proxyBackend(request, `/api/places/${placeId}`);
}
export const PUT = forward;
export const DELETE = forward;
