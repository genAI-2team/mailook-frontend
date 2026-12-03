import { proxyBackend } from "../../../../lib/backend-proxy.mjs";

const methods = {
  photo: "GET",
  copy: "POST",
  reclassify: "POST",
  storage: "PATCH",
  tags: "PUT",
};

async function proxyOperation(request, { params }) {
  const { clothesId, operation } = await params;
  if (!/^[1-9]\d{0,18}$/.test(clothesId)) {
    return Response.json({ message: "옷 번호를 확인해 주세요." }, { status: 400 });
  }
  if (!Object.hasOwn(methods, operation) || methods[operation] !== request.method) {
    return new Response(null, { status: 404 });
  }
  return proxyBackend(request, `/api/clothes/${clothesId}/${operation}`, {
    imageResponse: operation === "photo",
    timeoutMs: operation === "reclassify" ? 60_000 : 15_000,
  });
}

export { proxyOperation as GET, proxyOperation as POST, proxyOperation as PATCH, proxyOperation as PUT };
