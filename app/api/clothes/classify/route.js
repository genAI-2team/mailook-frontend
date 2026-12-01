import { proxyBackend } from "../../../lib/backend-proxy.mjs";

export function POST(request) {
  return proxyBackend(request, "/api/clothes/classify", { timeoutMs: 60_000 });
}
