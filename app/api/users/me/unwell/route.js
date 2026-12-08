import { proxyBackend } from "@/app/lib/backend-proxy.mjs";

export async function PATCH(request) {
  return proxyBackend(request, "/api/users/me/unwell");
}
