import OpenAI from "openai";

export function createOpenAIClient(apiKey: string) {
  return new OpenAI({ apiKey });
}

export async function streamOpenAICompletion(
  openai: ReturnType<typeof createOpenAIClient>,
  message: string,
  model = "gpt-4"
) {
  const response = await openai.chat.completions.create({
    model,
    messages: [
      { role: "system", content: "You are a helpful assistant that explains complex problems in simple terms." },
      { role: "user", content: message },
    ],
    stream: true,
  });

  return response;
}



