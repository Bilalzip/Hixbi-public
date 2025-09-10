// src/utils/chunks.ts
import { PrismaClient } from "@prisma/client";

export async function insertChunksWithVectors(opts: {
  prisma: PrismaClient;
  userId: string;
  sessionId?: string | null;
  documentId: string;
  chunks: string[];
  vectors: number[][];
}) {
  const { prisma, userId, sessionId, documentId, chunks, vectors } = opts;

  if (chunks.length !== vectors.length) {
    throw new Error("chunks.length must equal vectors.length");
  }

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < chunks.length; i++) {
      // pgvector literal for the current embedding
      const vecLiteral = `ARRAY[${vectors[i].join(",")}]::vector`;

      // IMPORTANT:
      //  - use positional parameters (no object)
      //  - cast to correct types in SQL: ::uuid, ::int, ::text
      //  - allow sessionId to be NULL safely
      await tx.$executeRawUnsafe(
        `INSERT INTO "DocumentChunk"
         ("userId","sessionId","documentId","idx","content","embedding")
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::int, $5::text, ${vecLiteral})`,
        userId,
        sessionId ?? null,
        documentId,
        i,
        chunks[i]
      );
    }
  });
}
