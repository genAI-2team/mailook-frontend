import { proxyBackend } from "../../../lib/backend-proxy.mjs";

async function proxyClothes(request, params) {
  const { clothesId } = await params;
  if (!/^[1-9]\d{0,18}$/.test(clothesId)) {
    return Response.json({ message: "옷 번호를 확인해 주세요." }, { status: 400 });
  }
  return proxyBackend(request, `/api/clothes/${clothesId}`);
}

export async function PUT(request, { params }) {
  return proxyClothes(request, params);
}

export async function GET(request, { params }) {
  return proxyClothes(request, params);
}

export async function DELETE(request, { params }) {
  return proxyClothes(request, params);
}
