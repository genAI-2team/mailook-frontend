import api from "@/api/client";

// 착용 기록 목록. 서버는 최근 3개월을 최신순으로 최대 100건 준다(from·to·page·size는 받지 않음).
// 응답: { success, data, error }. data는 기록 배열이고, 기록이 없으면 0이다.
export async function getWearRecordList(signal) {
  const response = await api.get("/api/wear-records", { baseURL: "", signal });
  return Array.isArray(response?.data) ? response.data : [];
}

// 오늘 착용 기록. 없으면 서버가 본문 없이 200을 줘서 null로 돌려준다.
export async function getTodayWearRecord(signal) {
  const record = await api.get("/api/wear-records/today", { baseURL: "", signal });
  return record && typeof record === "object" ? record : null;
}

// 오늘 입은 옷을 직접 골라 기록한다. 하루 1개이고 피드백 전이면 덮어쓴다.
// body: { clothesIds, situation, innerTopLevel, innerBottomLevel }. 응답: { wearRecordId, wornDate }
export async function createWearRecord(body) {
  return api.post("/api/wear-records", body, { baseURL: "" });
}

// from~to(YYYY-MM-DD, 둘 다 포함) 안의 착용 기록. 날짜 거르기는 화면에서 한다.
export async function getAllWearRecords(from, to, signal) {
  const records = await getWearRecordList(signal);
  return records.filter((record) => {
    const date = String(record?.wornDate ?? "");
    return (!from || date >= from) && (!to || date <= to);
  });
}
