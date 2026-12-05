import api from "@/api/client";

// 착용 기록 목록. 서버는 { items, page, size, total } 한 쪽씩 준다(size 최대 50).
export async function getWearRecords(from, to, signal, { page = 1, size = 50 } = {}) {
  return await api.get("/api/wear-records", {
    baseURL: "",
    params: { from, to, page, size },
    signal,
  });
}

// 기간 안의 착용 기록을 모든 쪽에서 모아 배열로 돌려준다. 필터를 화면에서 걸기 때문에 전부 필요하다.
export async function getAllWearRecords(from, to, signal) {
  const size = 50;
  const records = [];
  for (let page = 1; ; page += 1) {
    const response = await getWearRecords(from, to, signal, { page, size });
    const items = Array.isArray(response?.items) ? response.items : [];
    records.push(...items);
    const total = Number(response?.total ?? 0);
    if (items.length < size || records.length >= total) return records;
  }
}
