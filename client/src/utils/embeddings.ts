export async function embedBatch(
    chunks: string[],
    apiKey = process.env.OPENAI_API_KEY!
  ): Promise<number[][]> {
    if (!chunks.length) return [];

    try {
    const resp = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "text-embedding-3-small",
        input: chunks,
      }),
    });
  
    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`Embedding failed: ${resp.status} ${err}`);
    }
  
    const data: {
      data: { embedding: number[] }[];
    } = await resp.json();
  
    return data.data.map(d => d.embedding);

  } catch (error) {
    console.error("Embedding failed:", error);
    return [];
  }
  }
  