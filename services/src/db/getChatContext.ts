export async function getChatContext(
    sql: any, 
    sessionId: string, 
    userId: string, 
    limit: number = 5
  ) {
    try {
      const messages = await sql`
        SELECT content, role, model, "createdAt"
        FROM "ChatMessage" 
        WHERE "sessionId" = ${sessionId}
        AND "sessionId" IN (
          SELECT id FROM "ChatSession" WHERE "userId" = ${userId}
        )
        ORDER BY "createdAt" DESC
        LIMIT ${limit * 2}
      `;
      const contextMessages = messages
        .reverse()
        .slice(-limit * 2)
        .map((msg: any) => ({
          role: msg.role,
          content: msg.content,
          model: msg.model,
          createdAt: msg.createdAt
        }));
      return contextMessages;
    } catch (error) {
      console.error("Error fetching chat context:", error);
      return [];
    }
  }