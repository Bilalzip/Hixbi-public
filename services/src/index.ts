import { CORS_HEADERS, handleOptionsRequest, jsonResponse } from "./utils/cors";
import { saveChatToDb } from "./db/saveChatToDb";
import { createSqlClient } from "./db/sql";
import getChatSessions from "./db/getChatSessions";
import getChatMessages from "./db/getChatMessages";
import { AVAILABLE_MODELS, getModelConfig } from "./utils/models";
import { getChatContext } from "./db/getChatContext";
import { MultiProviderLLM } from "./LLMs/multiProvider";
import { formatWebContextBlock, tavilySearch } from "./utils/tavily";
import OpenAI from "openai";
const FREE_TIER_MONTHLY_MESSAGES = 10;
const WEB_POLICY = 
  "You have a WEB SEARCH CONTEXT system message with fresh sources. " +
  "Use it as your primary evidence. Do not claim you lack real-time data " +
  "when WEB SEARCH CONTEXT is present. Include a short 'Sources' section with the URLs you used.";

  async function embedQuery(apiKey: string, text: string): Promise<number[]> {
    const openai = new OpenAI({ apiKey });
    const r = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });
    return r.data[0].embedding;
  }
  
  function buildRagBlock(rows: Array<{ documentId: string; idx: number; content: string }>) {
    if (!rows.length) return "";
    return rows.map((r, i) =>
      `### Chunk ${i + 1} [doc:${r.documentId} idx:${r.idx}]\n${r.content}`
    ).join("\n\n");
  }




async function incrementIfUnderLimit(sql: any, userId: string, limit: number) {
  const periodStart = sql`date_trunc('month', now())::timestamp`;
  const periodEnd   = sql`(date_trunc('month', now()) + interval '1 month')::timestamp`;
  
  const row = await sql`
    INSERT INTO "Usage" (
      "userId","messagesUsed","chatSessionsUsed",
      "periodStart","periodEnd","createdAt","updatedAt"
    )
    VALUES (
      ${userId}, 1, 0,
      ${periodStart}, ${periodEnd}, now(), now()
    )
    ON CONFLICT ("userId","periodStart")
    DO UPDATE
      SET "messagesUsed" = "Usage"."messagesUsed" + 1,
          "updatedAt"    = now()
      WHERE "Usage"."messagesUsed" < ${limit}
    RETURNING "messagesUsed";
  `;

  if (row.length > 0) return { allowed: true, messagesUsed: row[0].messagesUsed };

  const current = await sql`
    SELECT "messagesUsed" FROM "Usage"
    WHERE "userId" = ${userId} AND "periodStart" = ${periodStart}
    LIMIT 1
  `;
  return { allowed: false, messagesUsed: current[0]?.messagesUsed };
}

// --- add near the other helpers ---
async function getSessionDocuments(sql: any, sessionId: string, limit = 5) {
  if (!sessionId) return [];
  const rows = await sql`
    SELECT id, title, text
    FROM "Document"
    WHERE "sessionId" = ${sessionId}
    ORDER BY "createdAt" DESC
    LIMIT ${limit}
  `;
  return rows as Array<{ id: string; title: string; text: string | null }>;
}

function buildDocumentBlock(docs: Array<{ title: string; text: string | null }>) {
  if (!docs.length) return null;
  const MAX_DOC_CHARS = 3000; 
  const parts = docs.map((d, i) => {
    const body = (d.text || '').slice(0, MAX_DOC_CHARS);
    return `### Doc ${i + 1}: ${d.title}\n${body}`;
  });
  return [
    "You have a DOCUMENT CONTEXT block with user-uploaded files relevant to the current chat session.",
    "Use it as primary evidence when it answers the question. If you cite, refer to these as Doc 1, Doc 2, etc.",
    parts.join("\n\n"),
  ].join("\n\n");
}



async function getUserByEmail(sql: any, email: string) {
  const res = await sql`
    SELECT id, "emailVerified" FROM "User" WHERE email = ${email} LIMIT 1
  `;
  return res[0] || null;
}

async function getSubscriptionStatus(sql: any, userId: string): Promise<'ACTIVE'|'CANCELLED'|'EXPIRED'|'SUSPENDED'|'PENDING'|'UNKNOWN'|null> {
  const res = await sql`
    SELECT status FROM "Subscription" WHERE "userId" = ${userId} LIMIT 1
  `;
  return res.length ? (res[0].status as any) : null;
}
export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url); 
    if (request.method === "OPTIONS") {
      return handleOptionsRequest();
    }
    if (url.pathname === "/api/chat" && request.method === "POST") {
     const body = await request.json() as { message: string; model?: string; email: string; sessionId?: string };
      const { message, model, email, sessionId, searchEnabled } = body as {message:string, model: string, email:string, sessionId:string, searchEnabled: boolean};
      const modelConfig = getModelConfig(model);
      if (!message || typeof message !== "string") {
        return jsonResponse({ error: "Message is required" }, 400);
      }
         console.log("searchEnabled", searchEnabled);
      try {
        const sql = createSqlClient(env.DATABASE_URL!);
        const existingUser = await sql`
          SELECT id, "emailVerified" FROM "User" WHERE email = ${email} LIMIT 1
        `;
        if (existingUser.length === 0) {
          return jsonResponse({ error: "User not found" }, 404);
        }
        const user = existingUser[0];
        if (!user.emailVerified) {
          return jsonResponse({
            error: "Email not verified",
            message: "Please verify your email address before using the chat feature",
            requiresVerification: true,
          }, 403);
        }
        const subStatus = await getSubscriptionStatus(sql, user.id);
        const isActive = subStatus === 'ACTIVE';
        if (!isActive) {
          const { allowed, messagesUsed } = await incrementIfUnderLimit(sql, user.id, FREE_TIER_MONTHLY_MESSAGES);
          if (!allowed) {
            return jsonResponse({
              error: "quota_exceeded",
              message: "Free tier limit reached. Please upgrade your plan to continue.",
              limit: FREE_TIER_MONTHLY_MESSAGES,
              used: messagesUsed
            }, 402);
          }
        }
        const { sessionId: activeSessionId, userId } = await saveChatToDb(sql, {
          sessionId,
          message,
          role: "user",
          email,
          model,
        });


        let contextMessages: Array<{ role: string; content: string }> = [];
        const dbContext = await getChatContext(sql, activeSessionId, userId ? userId : "", 5);
        contextMessages = dbContext.map((msg: { role: string; content: string }) => ({
          role: msg.role,
          content: msg.content,
        }));
        contextMessages.push({ role: "user", content: message });
   

        // NEW: Web search enrichment (Tavily) + history trim
let webBlock: string | undefined;

if (searchEnabled && env.TAVILY_API_KEY) {
  try {
    const tavily = await tavilySearch(message, {
      apiKey: env.TAVILY_API_KEY,
      maxResults: 6,
      searchDepth: "basic",
    });
    
    webBlock = formatWebContextBlock(tavily);
  } catch (err) {
    console.error("Tavily error:", err);
  }
}

// When search is enabled, trim history & inject system + web context
if (searchEnabled) {
  const WEB_POLICY =
    "You have a WEB SEARCH CONTEXT system message with fresh sources. " +
    "Use it as your primary evidence. Do not claim you lack real-time data " +
    "when WEB SEARCH CONTEXT is present. Include a short 'Sources' section with the URLs you used.";

  // Keep only the last ~5 turns before the final user
  const nonSystem = contextMessages.filter(m => m.role !== "system");
  const lastUserIdx =
    [...nonSystem]
      .map((m, i) => (m.role === "user" ? i : -1))
      .filter(i => i >= 0)
      .pop() ?? nonSystem.length - 1;

  const windowStart = Math.max(0, lastUserIdx - 5);
  let trimmed = nonSystem.slice(windowStart);

  // Drop assistant disclaimers that bias against real-time info
  const disclaimerRe = /real[-\s]?time|knowledge cutoff|no web context|not connected to live/i;
  trimmed = trimmed.filter(
    m => !(m.role === "assistant" && disclaimerRe.test(m.content))
  );

  contextMessages = trimmed;

  // Ensure last message is the current user turn with a directive
  const last = contextMessages[contextMessages.length - 1];
  if (!last || last.role !== "user") {
    contextMessages.push({ role: "user", content: message });
  }
  contextMessages[contextMessages.length - 1].content +=
    "\n\nUse the WEB SEARCH CONTEXT above to answer and include a Sources section.";
  
  // Prepend policy + web context system messages
  contextMessages.unshift({ role: "system", content: WEB_POLICY });
  if (webBlock) {
    contextMessages.splice(1, 0, { role: "system", content: webBlock });
  }
}
        // === DOCUMENT CONTEXT INJECTION ===
const docs = await getSessionDocuments(sql, activeSessionId, 5);
const docBlock = buildDocumentBlock(docs);
if (docBlock) {
  const firstUserIdx = contextMessages.findIndex(m => m.role === "user");
  contextMessages.splice(
    Math.max(0, firstUserIdx),
    0,
    { role: "system", content: docBlock }
  );
}
        
try {
  const qVec = await embedQuery(env.OPENAI_API_KEY!, message);
  const vec = `[${qVec.join(',')}]`;
  
  // If your client supports casting params, use A:
  const ragRows = await sql`
    SELECT "documentId","idx","content"
    FROM "DocumentChunk"
    WHERE "userId" = ${user.id} AND "sessionId" = ${activeSessionId}
    ORDER BY embedding <#> ${vec}::vector
    LIMIT 6
  `;

  // If that still errors, comment the above and use B:
  // const ragRows = await sql.unsafe(`
  //   SELECT "documentId","idx","content"
  //   FROM "DocumentChunk"
  //   WHERE "userId" = $1 AND "sessionId" = $2
  //   ORDER BY embedding <#> '${vec}'::vector
  //   LIMIT 6
  // `, [user.id, activeSessionId]);

  const ragBlock = buildRagBlock(ragRows as Array<{ documentId: string; idx: number; content: string }>);
  if (ragBlock) {
    const firstUserIdx = contextMessages.findIndex(m => m.role === "user");
    contextMessages.splice(Math.max(0, firstUserIdx), 0, {
      role: "system",
      content: `DOCUMENT CONTEXT (retrieved):\n\n${ragBlock}`,
    });
  }
} catch (e) {
  console.error("RAG retrieval failed:", e);
}


        
    
        const llm = new MultiProviderLLM(
          env.OPENAI_API_KEY!,env.ANTHROPIC_SECRET_KEY!,env.GEMINI_API_KEY

        );

    // console.log(  contextMessages)
    
    let llmResponse;
    try {
      llmResponse = await llm.streamCompletion(
        modelConfig,
        contextMessages,
        {
          temperature: modelConfig.temperature,
          maxTokens: modelConfig.maxTokens
        }
      );
    } catch (error: any) {
      if (error.status === 429 && modelConfig.provider === 'google') {
        
        const fallbackConfig = {
          provider: 'openai' as const,
          apiModel: 'gpt-4',
          name: 'GPT-4 (Fallback)',
          temperature: modelConfig.temperature,
          maxTokens: modelConfig.maxTokens
        };
        
        llmResponse = await llm.streamCompletion(
          fallbackConfig,
          contextMessages,
          {
            temperature: fallbackConfig.temperature,
            maxTokens: fallbackConfig.maxTokens
          }
        );
      } else {
        throw error;
      }
    }
    const state = { buffer: "", completed: false, error: null };
    const stream = new ReadableStream({
  async start(controller) {
    try {
      if (modelConfig.provider === 'openai') {
        for await (const chunk of llmResponse) {
          if ('choices' in chunk) {
            const content = chunk.choices[0]?.delta?.content || "";
            if (content) {
              state.buffer += content;
              controller.enqueue(new TextEncoder().encode(content));
            }
          }
        }
      
      } else if (modelConfig.provider === 'anthropic') {
        for await (const chunk of llmResponse) {
          if ('type' in chunk && chunk.type === 'content_block_delta' &&
              'delta' in chunk && chunk.delta.type === 'text_delta') {
            const content = (chunk.delta as { text: string }).text;
            state.buffer += content;
            controller.enqueue(new TextEncoder().encode(content));
          }
        }
      } else if (modelConfig.provider === 'google') {
        for await (const chunk of llmResponse) {
          if (typeof (chunk as any).text === 'function') {
            const content = (chunk as any).text() || "";
            if (content) {
              state.buffer += content;
              controller.enqueue(new TextEncoder().encode(content));
            }
          }
        }
      }
      
      state.completed = true;
      controller.close();
      
    } catch (error) {
      state.error = error as unknown as null;
      console.error(`${modelConfig.name} stream error:`, error);
      controller.error(error);
    }
  },
});
    ctx.waitUntil(

      (async () => {
        while (!state.completed && !state.error) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        
        if (state.buffer.trim() && !state.error) {
          try {
            await saveChatToDb(sql, {
              sessionId: activeSessionId,
              message: state.buffer,
              role: "assistant",
              email,
              model: model,
            });
            console.log(`${modelConfig.name} response saved`);
          } catch (err) {
            console.error("Failed to save assistant message:", err);
          }
        }
      })()
    );
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Session-Id": activeSessionId,
        ...CORS_HEADERS,
      },
    });
      } catch (err) {
        console.log(err)
        return jsonResponse({ error: "OpenAI API failed" }, 500);
      }
    } 
      else if (url.pathname === "/api/chat/history" && request.method === "POST") {
        const body = await request.json() as { email: string };
        const { email } = body;
        
        if (!email || typeof email !== "string") {
          return jsonResponse({ error: "Email is required" }, 400);
        }
  
        try {
          const sql = createSqlClient(
            env.DATABASE_URL!
          );
          const existingUser = await sql`
            SELECT id FROM "User" WHERE email = ${email} LIMIT 1
          `;
          
          if (existingUser.length === 0) {
            return jsonResponse({ sessions: [] }, 200);
          }
          
          const userId = existingUser[0].id;
          const sessions = await getChatSessions(sql, userId);
          
          return jsonResponse({ sessions }, 200);
          
        } catch (err) {
          console.error("Chat history API Error:", err);
          return jsonResponse({ error: "Failed to load chat history" }, 500);
        }
      }
      

      else if (url.pathname === "/api/chat/messages" && request.method === "POST") {
        const body = await request.json() as { email: string; sessionId: string };
        const { email, sessionId } = body;
        
        if (!email || !sessionId) {
          return jsonResponse({ error: "Email and sessionId are required" }, 400);
        }
  
        try {
          const sql = createSqlClient(
            env.DATABASE_URL!
          );
          
          // Find user
          const existingUser = await sql`
            SELECT id FROM "User" WHERE email = ${email} LIMIT 1
          `;
          
          if (existingUser.length === 0) {
            return jsonResponse({ error: "User not found" }, 404);
          }
          
          const userId = existingUser[0].id;
          const messages = await getChatMessages(sql, sessionId, userId);
          
          return jsonResponse({ messages }, 200);
          
        } catch (err) {
          console.error("Chat messages API Error:", err);
          return jsonResponse({ error: "Failed to load chat messages" }, 500);
        }
      }
      else if (url.pathname === "/api/chat/delete" && request.method === "DELETE") {
        const body = await request.json() as { email: string; sessionId: string };
        const { email, sessionId } = body;
        if (!email || !sessionId) {
          return jsonResponse({ error: "Email and sessionId are required" }, 400);
        }

        try {
          const sql = createSqlClient(
            env.DATABASE_URL!
          );
          
          // Find user
          const existingUser = await sql`
            SELECT id FROM "User" WHERE email = ${email} LIMIT 1
          `;
          
          if (existingUser.length === 0) {
            return jsonResponse({ error: "User not found" }, 404);
          }
          
          const userId = existingUser[0].id;
          
          // Verify the session belongs to this user
          const chatSession = await sql`
            SELECT id FROM "ChatSession" 
            WHERE id = ${sessionId} AND "userId" = ${userId}
            LIMIT 1
          `;
          
          if (chatSession.length === 0) {
            return jsonResponse({ error: "Chat session not found or doesn't belong to user" }, 404);
          }
          
          // Delete all messages in the session first (due to foreign key constraints)
          await sql`
            DELETE FROM "ChatMessage" WHERE "sessionId" = ${sessionId}
          `;
          
          // Then delete the session
          await sql`
            DELETE FROM "ChatSession" WHERE id = ${sessionId} AND "userId" = ${userId}
          `;
          
          return jsonResponse({ success: true, message: "Chat session deleted successfully" }, 200);
          
        } catch (err) {
          console.error("Delete chat session API Error:", err);
          return jsonResponse({ error: "Failed to delete chat session" }, 500);
        }
      }
      else if (url.pathname === "/api/models" && request.method === "GET") {
        return jsonResponse({ models: AVAILABLE_MODELS }, 200);
      }
    return new Response("Not Found", {
      status: 404,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  },
} satisfies ExportedHandler<Env>;