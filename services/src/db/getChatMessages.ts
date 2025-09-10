export default async function getChatMessages(sql: any, sessionId: string, userId: string) {
    try {
      // First verify the session belongs to the user
      const sessionCheck = await sql`
        SELECT id FROM "ChatSession" 
        WHERE id = ${sessionId} AND "userId" = ${userId}
        LIMIT 1
      `;
      
      if (sessionCheck.length === 0) {
        throw new Error("Session not found or access denied");
      }
      const messages = await sql`
        SELECT 
          id,
          content,
          role,
          model,
          "createdAt"
        FROM "ChatMessage"
        WHERE "sessionId" = ${sessionId}
        ORDER BY "createdAt" ASC
      `;
      
      return messages.map(msg => ({
        id: msg.id.toString(),
        content: msg.content,
        role: msg.role,
        model: msg.model,
        timestamp: msg.createdAt
      }));
    } catch (error) {
      console.error("Error getting chat messages:", error);
      throw error;
    }
  }