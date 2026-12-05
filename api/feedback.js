import api from "./client";

// 피드백을 저장한다. 응답은 feedbackId만 온다. 몸이 안 좋은 날이면 feedbackId가 없다.
export async function createFeedback(feedback) {
  return api.post("/api/feedbacks", feedback);
}

// 날짜 구간의 착용 기록 한 페이지. items, page, size, total이 온다.
export async function getWearRecords(from, to, signal) {
  return api.get("/api/wear-records", { params: { from, to }, signal });
}
