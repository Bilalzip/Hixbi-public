import OpenAI from "openai";
import { generateChatTitle } from "./generateChatTitle";

const TITLE_SYS_PROMPT =
  "You are a titling assistant. Output ONLY a short conversation title (≤ 50 chars). No quotes, no punctuation at end. Max ~6 words.";

export async function generateAITitle(
  openai: OpenAI,
  firstUserMessage: string
): Promise<string> {
  // Guard: blank message
  const seed = (firstUserMessage || "").trim();
  if (!seed) return "New chat";

  try {
    const response = await openai.responses.create({
      model: "gpt-4o-mini",
      input: [
        { role: "system", content: TITLE_SYS_PROMPT },
        { role: "user", content: seed },
      ],
      temperature: 0,       // deterministic tiny output
      max_output_tokens: 30 // ample for ≤50 chars
    });

    // Robust extraction for Responses API:
    const ai =
      // newer SDKs expose output_text directly:
      // @ts-ignore
      (response as any).output_text?.trim() ||
      // generic: flatten text parts
      (Array.isArray((response as any).output)
        ? (response as any).output
            .flatMap((o: any) => o?.content ?? [])
            .filter((c: any) => c?.type === "output_text" || c?.type === "text")
            .map((c: any) => c?.text || c?.content || "")
            .join("")
        : "")
        .trim();

    const cleaned = postProcessTitle(ai);
    return cleaned || generateChatTitle(seed);
  } catch (err) {
    console.error("Failed to generate AI title:", err);
    return generateChatTitle(seed);
  }
}

function postProcessTitle(s: string): string {
  if (!s) return "";
  // Strip quotes & trailing punctuation, trim to 50 chars safely
  let t = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
  if (t.length > 50) {
    const cut = t.slice(0, 50);
    const i = cut.lastIndexOf(" ");
    t = (i > 20 ? cut.slice(0, i) : cut).trim();
  }
  return t;
}
