import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

export async function GET(request) {
  return proxyBackend(request, "/api/preferences/me/histories");
}
