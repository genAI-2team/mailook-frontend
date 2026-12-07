import { proxyBackend } from "../../lib/backend-proxy.mjs";

export function GET(request) {
  return proxyBackend(request, "/api/wear-records");
}

export function POST(request) {
  return proxyBackend(request, "/api/wear-records");
}
