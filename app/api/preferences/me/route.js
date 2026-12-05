import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

async function preference(request) {
  return proxyBackend(request, "/api/preferences/me");
}

export const GET = preference;
export const PATCH = preference;
