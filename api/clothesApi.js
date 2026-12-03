import api from "@/api/client";

export async function getClothes({ category, storageStatus, signal } = {}) {
  return await api.get("/api/clothes", {
    baseURL: "",
    params: { category, storageStatus },
    signal,
  });
}

export async function getClothesDetail(clothesId, signal) {
  return await api.get(`/api/clothes/${clothesId}`, { baseURL: "", signal });
}

export async function getClothesPhoto(imageUrl, signal) {
  return await api.get(imageUrl, { baseURL: "", responseType: "blob", signal });
}

export async function classifyClothes(image, signal) {
  const form = new FormData();
  form.append("image", image);
  return await api.post("/api/clothes/classify", form, { baseURL: "", signal });
}

export async function updateClothes(clothesId, changes, image) {
  const data = image ? clothesForm(changes, image) : changes;
  return await api.put(`/api/clothes/${clothesId}`, data, { baseURL: "" });
}

export async function updateClothesStorage(clothesId, changes) {
  return await api.patch(`/api/clothes/${clothesId}/storage`, changes, { baseURL: "" });
}

export async function reclassifyClothes(clothesId, image, signal) {
  const form = new FormData();
  if (image) form.append("image", image);
  return await api.post(`/api/clothes/${clothesId}/reclassify`, form, { baseURL: "", signal });
}

export async function deleteClothes(clothesId) {
  await api.delete(`/api/clothes/${clothesId}`, { baseURL: "" });
}

export async function createClothes(clothesData, image) {
  return await api.post("/api/clothes", clothesForm(clothesData, image), { baseURL: "" });
}

function clothesForm(clothesData, image) {
  const form = new FormData();
  form.append("image", image);
  form.append("data", new Blob([JSON.stringify(clothesData)], { type: "application/json" }));
  return form;
}

export async function getStorageLocationSummary(signal) {
  return await api.get("/api/storage-locations", { baseURL: "", signal });
}

export async function getStorageLocations(signal) {
  const locations = await getStorageLocationSummary(signal);
  return locations.filter(({ storageLocationId }) => storageLocationId != null);
}

export async function createStorageLocation(name) {
  return await api.post("/api/storage-locations", { name }, { baseURL: "" });
}

export async function renameStorageLocation(id, name) {
  return await api.put(`/api/storage-locations/${id}`, { name }, { baseURL: "" });
}

export async function deleteStorageLocation(id) {
  return await api.delete(`/api/storage-locations/${id}`, { baseURL: "" });
}

export async function copyClothes(clothesId, pieces) {
  return await api.post(`/api/clothes/${clothesId}/copy`, { pieces }, { baseURL: "" });
}
