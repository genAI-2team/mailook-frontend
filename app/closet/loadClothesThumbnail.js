import { getClothesPhoto } from "@/api/clothesApi";

export async function loadClothesThumbnail(imageUrl, signal, objectUrls) {
  if (!imageUrl || imageUrl === "/images/login-outfit.png") return null;
  if (!/^\/api\/clothes\/[1-9]\d*\/photo$/.test(imageUrl)) return imageUrl;

  try {
    const image = await getClothesPhoto(`${imageUrl}?thumbnail=true`, signal);
    if (signal.aborted) return null;
    const objectUrl = URL.createObjectURL(image);
    objectUrls.add(objectUrl);
    return objectUrl;
  } catch {
    return null;
  }
}
