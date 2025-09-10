import OpenAI from "openai";
import { generateAITitle } from "../utils/chatTitleGen";

interface SaveChatParams {
  sessionId?: string;
  email: string;
  message: string;
  role: "user" | "assistant";
  model?: string;
}

export async function saveChatToDb(
  sql: any,
  { sessionId, email, message, role, model }: SaveChatParams
) {
  let finalSessionId = sessionId;
  let userId: string | null = null;
  try {
    // First, find the user by email
    const userResult = await sql`
      SELECT id FROM "User" WHERE email = ${email} LIMIT 1
    `;
    
    if (userResult.length === 0) {
      throw new Error(`User not found with email: ${email}`);
    }
    
    userId = userResult[0].id;
    if (!finalSessionId) {
      let title = "New Chat";
      if (role === "user") {
        try {
          const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });
          title = await generateAITitle(openai, message);
        } catch (err) {
          console.error("Fallback to raw snippet:", err);
          title = message.substring(0, 50) || "New Chat";
        }
      }
    
      const newSession = await sql`
        INSERT INTO "ChatSession" ("userId", "createdAt", "title")
        VALUES (${userId}, NOW(), ${title})
        RETURNING id
      `;
      finalSessionId = newSession[0]?.id;
      if (!finalSessionId) throw new Error("Failed to create new session");
    }
  } catch (error) {
    throw error;
  }
  try {
    const newMessage = await sql`
      INSERT INTO "ChatMessage" ("content", "role", "sessionId", "createdAt", "model")
      VALUES (${message}, ${role}, ${finalSessionId}, NOW(), ${model || null})
      RETURNING id, "createdAt"
    `;
    return {
      sessionId: finalSessionId,
      messageId: newMessage[0].id,
      createdAt: newMessage[0].createdAt,
      userId
    };
  } catch (error) {
    console.error("Failed to insert chat message:", error);
    throw error;
  }
}
