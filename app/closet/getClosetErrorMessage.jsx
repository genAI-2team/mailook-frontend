export function getClosetErrorMessage(error, fallback) {
  const body = error?.response?.data;
  return body?.error?.message || body?.message || fallback;
}
