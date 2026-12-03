"use client";

import { useEffect, useState } from "react";
import { getClothesPhoto } from "@/api/clothesApi";

export function useClothesPhoto(imageUrl) {
  const [loaded, setLoaded] = useState(null);
  const isProtectedPhoto = /^\/api\/clothes\/[1-9]\d*\/photo$/.test(imageUrl ?? "");

  useEffect(() => {
    if (!isProtectedPhoto) return;
    const controller = new AbortController();
    let objectUrl;

    async function loadPhoto() {
      try {
        const image = await getClothesPhoto(imageUrl, controller.signal);
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(image);
        setLoaded({ imageUrl, objectUrl });
      } catch {
        if (!controller.signal.aborted) setLoaded(null);
      }
    }

    void loadPhoto();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imageUrl, isProtectedPhoto]);

  if (!isProtectedPhoto) return imageUrl;
  return loaded?.imageUrl === imageUrl ? loaded.objectUrl : "/images/login-outfit.png";
}
