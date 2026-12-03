import { proxyBackend } from "../../lib/backend-proxy.mjs";

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const detailId = params.get("detailId");
  if (detailId !== null) {
    if (!/^[1-9]\d{0,18}$/.test(detailId)) {
      return Response.json({ message: "옷 번호를 확인해 주세요." }, { status: 400 });
    }
    return proxyBackend(request, `/api/clothes/${detailId}`);
  }

  return proxyBackend(request, "/api/clothes");
}

export async function POST(request) {
  return proxyBackend(request, "/api/clothes");
}
