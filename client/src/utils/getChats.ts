import axios from "axios";

export async function getChats(userId?: string, anonId?: string) {
  const response = await axios.post("https://services.chatappall.workers.dev/api/chathistory", { userId: userId ? userId : anonId });
  console.log("response", response.data);
  return response.data;
}