import { proxyBackend } from "../../../../lib/backend-proxy.mjs";
export async function PATCH(request) {
  return proxyBackend(request, "/api/users/me/password");
}
