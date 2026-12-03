import { proxyBackend } from "../../../lib/backend-proxy.mjs";

async function proxyLocation(request, params) {
  const { storageLocationId } = await params;
  if (!/^[1-9]\d{0,18}$/.test(storageLocationId)) {
    return Response.json({ message: "보관 위치 요청을 확인해 주세요." }, { status: 400 });
  }
  return proxyBackend(request, `/api/storage-locations/${storageLocationId}`);
}

export async function PUT(request, { params }) {
  return proxyLocation(request, params);
}

export async function DELETE(request, { params }) {
  return proxyLocation(request, params);
}
