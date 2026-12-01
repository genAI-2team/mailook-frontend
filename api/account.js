import api from "@/api/client";
const options = { baseURL: "" };
export const updateNickname = (nickname) => api.patch("/api/users/me/nickname", { nickname }, options);
export const changePassword = (request) => api.patch("/api/users/me/password", request, options);
export const withdrawAccount = () => api.delete("/api/users/me", options);
