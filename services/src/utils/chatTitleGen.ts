import { generateChatTitle } from "./generateChatTitle";

export async function generateAITitle(openai: any, firstUserMessage: string): Promise<string> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "Generate a short, descriptive title (max 50 characters) for this conversation based on the user's first message. Be concise and capture the main topic."
          },
          {
            role: "user",
            content: firstUserMessage
          }
        ],
        max_tokens: 20,
        temperature: 0.7,
      });
  
      const title = response.choices[0]?.message?.content?.trim();
      return title && title.length <= 50 ? title : generateChatTitle(firstUserMessage);
    } catch (error) {
      console.error("Failed to generate AI title:", error);
      return generateChatTitle(firstUserMessage);
    }
  }