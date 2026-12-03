import api from "@/api/client";

export async function getWearRecords(from, to, signal) {
  return await api.get("/api/wear-records", {
    baseURL: "",
    params: { from, to },
    signal,
  });
}
