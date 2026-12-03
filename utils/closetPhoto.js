const LOCAL_PHOTO_PREFIX = "local-storage:";

export function toLocalPhotoUrl(photoKey) {
  return LOCAL_PHOTO_PREFIX + photoKey;
}

export function isLocalPhotoUrl(imageUrl) {
  return Boolean(imageUrl?.startsWith(LOCAL_PHOTO_PREFIX));
}

export function readLocalPhoto(userId, imageUrl) {
  if (userId == null || !isLocalPhotoUrl(imageUrl)) return null;
  const photoKey = imageUrl.slice(LOCAL_PHOTO_PREFIX.length);
  try {
    const value = localStorage.getItem(`mailook:closet-photo:${userId}:${photoKey}`);
    return value?.startsWith("data:image/jpeg;base64,") ? value : null;
  } catch {
    return null;
  }
}

export function getDisplayPhotoUrl(imageUrl) {
  return isLocalPhotoUrl(imageUrl) ? "/images/login-outfit.png" : imageUrl;
}
