export function settingsChanged(current, applied, settingsReady) {
  const routeChanged = applied.todayPlaceIds != null && (
    current.todayPlaceIds.length !== applied.todayPlaceIds.length
    || current.todayPlaceIds.some((id) => !applied.todayPlaceIds.includes(id))
  );
  return current.situation !== applied.situation || routeChanged
    || (settingsReady && applied.unwell != null && current.unwell !== applied.unwell);
}
