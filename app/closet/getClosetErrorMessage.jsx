export function getClosetErrorMessage(error, fallback) {
  const body = error?.response?.data;
  return body?.message || fallback;
}
