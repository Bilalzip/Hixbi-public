// utils/tavily.ts
export type TavilyDoc = { title: string; url: string; content?: string };
export type TavilyResult = { query: string; results: TavilyDoc[] };

export async function tavilySearch(
  query: string,
  opts: {
    apiKey: string;                        // <-- pass key in
    maxResults?: number;
    searchDepth?: "basic" | "advanced";
  }
): Promise<TavilyResult> {
  const { apiKey, maxResults = 6, searchDepth = "basic" } = opts;

  const resp = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Either header works; Tavily accepts Authorization Bearer:
      Authorization: `Bearer ${apiKey}`,
      // or: "X-Tavily-Api-Key": apiKey,
    },
    body: JSON.stringify({
      query,
      search_depth: searchDepth,
      include_answer: false,
      include_raw_content: false,
      max_results: maxResults,
      // no need to send api_key in body if using Authorization header
    }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(`Tavily failed: ${resp.status} ${text}`);
  }
  const json = await resp.json();

  const results: TavilyDoc[] = (json.results || []).map((r: any) => ({
    title: r.title,
    url: r.url,
    content: r.snippet || r.content || "",
  }));

  return { query, results };
}

export function formatWebContextBlock(t: TavilyResult): string {
  const lines = t.results.map((r, i) => {
    const snippet = (r.content || "").replace(/\s+/g, " ").slice(0, 280);
    return `${i + 1}. ${r.title}\n   URL: ${r.url}\n   Snippet: ${snippet}`;
  });
  return [
    "WEB SEARCH CONTEXT",
    `Query: ${t.query}`,
    "",
    ...lines,
    "",
    "Instructions for the assistant:",
    "- Use these sources to ground your answer.",
    "- If you use them, add a short 'Sources' section listing the URLs.",
  ].join("\n");
}
