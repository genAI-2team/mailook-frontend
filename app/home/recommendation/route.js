import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

export function GET(request) {
  return proxyBackend(request, "/api/recommendations/today");
}
