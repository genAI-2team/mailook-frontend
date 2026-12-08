import api from "./client";

// 피드백을 저장한다. 응답은 feedbackId만 온다. 몸이 안 좋은 날이면 feedbackId가 없다.
export async function createFeedback(feedback) {
  return api.post("/api/feedbacks", feedback);
}

// from~to 안의 착용 기록 배열. 서버 응답 형식은 wearRecordApi에서 처리한다.
export { getAllWearRecords as getWearRecords } from "./wearRecordApi";
