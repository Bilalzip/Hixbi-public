export default async function getChatSessions(sql: any, userId: string) {
    try {
      const sessions = await sql`
        SELECT 
          cs.id,
          cs."createdAt",
          cs."title",
          cm.content as "lastMessage"
        FROM "ChatSession" cs
        LEFT JOIN LATERAL (
          SELECT content 
          FROM "ChatMessage" 
          WHERE "sessionId" = cs.id 
          ORDER BY "createdAt" DESC 
          LIMIT 1
        ) cm ON true
        WHERE cs."userId" = ${userId}
        ORDER BY cs."createdAt" DESC
        LIMIT 50
      `;

      console.log("sessions", sessions)
      
      return sessions.map(session => ({
        id: session.id,
        title: session.title ? session.title : 'New Chat',
        createdAt: session.createdAt,
        lastMessage: session.lastMessage?.substring(0, 100) + (session.lastMessage?.length > 100 ? '...' : '') || 'No messages'
      }));
    } catch (error) {
      console.error("Error getting chat sessions:", error);
      throw error;
    }
  }