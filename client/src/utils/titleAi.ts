const TITLE_SYS_PROMPT =
  "You are a titling assistant. Output ONLY a short conversation title (≤ 50 chars). No quotes, no punctuation at end. Max ~6 words.";

function postProcessTitle(s: string): string {
  if (!s) return "";
  let t = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
  if (t.length > 50) {
    const cut = t.slice(0, 50);
    const i = cut.lastIndexOf(" ");
    t = (i > 20 ? cut.slice(0, i) : cut).trim();
  }
  return t;
}

// fallback similar to generateChatTitle (worker side)
function simpleFallbackTitle(seed: string): string {
  const clean = seed.trim().replace(/\n+/g, " ").replace(/\s+/g, " ").slice(0, 50);
  if (clean.length <= 50) return clean || "New Chat";
  const i = clean.lastIndexOf(" ");
  return (i > 20 ? clean.slice(0, i) : clean) + "...";
}

export async function generateTitleFromSeed(seed: string, apiKey = process.env.OPENAI_API_KEY!): Promise<string> {
  const input = (seed || "").trim();
  if (!input) return "New Chat";

  // Use Responses API if available, else Chat Completions—both via fetch (no SDK)
  // Here we use Chat Completions for maximum compatibility.
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: TITLE_SYS_PROMPT },
        { role: "user", content: input },
      ],
      temperature: 0,
      max_tokens: 30,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    console.error("[titleAi] title request failed:", resp.status, errText);
    return simpleFallbackTitle(input);
  }

  const data = await resp.json();
  const raw = data?.choices?.[0]?.message?.content?.toString()?.trim() || "";
  const cleaned = postProcessTitle(raw);
  return cleaned || simpleFallbackTitle(input);
}
