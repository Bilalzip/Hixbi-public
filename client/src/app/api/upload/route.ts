import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getR2Client, r2PutObject } from "@/utils/r2";
import { sanitizeName, extractTextIfPossible, splitIntoChunks } from "@/utils/text";
import { embedBatch } from "@/utils/embeddings";
import { insertChunksWithVectors } from "@/utils/chunks";
import { generateTitleFromSeed } from "@/utils/titleAi";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();

    const email = String(form.get("email") || "");
    let sessionId = String(form.get("sessionId") || "");
    let sessionTitle: string | undefined;

    if (!email) {
      return NextResponse.json({ error: "Missing email" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (!user.emailVerified) {
      return NextResponse.json(
        { error: "Email not verified", requiresVerification: true },
        { status: 403 }
      );
    }

    const entries = form.getAll("files");
    if (!entries.length) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }
    const filesList = entries.filter((e): e is File => e instanceof File) as File[];

    // If we are creating a session now, generate a meaningful title from the first file
    if (!sessionId) {
      let seed = "";
      try {
        const first = filesList[0];
        const firstBuf = Buffer.from(await first.arrayBuffer());
        const maybeText = await extractTextIfPossible(first, firstBuf);
        seed = (maybeText || first.name).slice(0, 1000);
      } catch {
        seed = filesList[0]?.name || "New Chat";
      }
      // Ask the model for a short title; falls back gracefully if API fails
      sessionTitle = await generateTitleFromSeed(seed);

      const newSession = await prisma.chatSession.create({
        data: { userId: user.id, title: sessionTitle || "New Chat" },
        select: { id: true, title: true },
      });
      sessionId = newSession.id;
      sessionTitle = newSession.title || undefined;
    }

    const bucket = process.env.R2_BUCKET!;
    const r2 = getR2Client();

    const MAX_SIZE = 20 * 1024 * 1024; // 20MB
    const saved: Array<{
      id: string;
      title: string;
      mimeType: string;
      size: number;
      gcsBucket?: string;
      gcsObject?: string;
      r2Bucket?: string;
      r2Key?: string;
      publicUrl?: string;
    }> = [];

    for (const entry of entries) {
      if (!(entry instanceof File)) continue;
      const file = entry as File;

      if (file.size > MAX_SIZE) {
        return NextResponse.json(
          { error: `${file.name} exceeds 20MB limit` },
          { status: 413 }
        );
      }

      const buf = Buffer.from(await file.arrayBuffer());
      const safeName = sanitizeName(file.name);
      const key = `${user.id}/${sessionId}/${Date.now()}_${safeName}`;

      // 1) Upload to R2
      await r2PutObject({
        s3: r2,
        bucket,
        key,
        body: buf,
        contentType: file.type || "application/octet-stream",
        downloadName: safeName,
      });

      // 2) Document row
      const doc = await prisma.document.create({
        data: {
          userId: user.id,
          sessionId,
          title: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          gcsBucket: bucket,  // (reusing fields for R2)
          gcsObject: key,
          text: null,         // vectors instead of raw text
        },
        select: { id: true, title: true, mimeType: true, size: true, gcsBucket: true, gcsObject: true },
      });

      // 3) Extract → chunk → embed → store vectors (RAG)
      const text = await extractTextIfPossible(file, buf);
      if (text && text.trim().length) {
        const chunks = splitIntoChunks(text);
        if (chunks.length) {
          const vectors = await embedBatch(chunks);
          await insertChunksWithVectors({
            prisma,
            userId: user.id,
            sessionId,
            documentId: doc.id,
            chunks,
            vectors,
          });
        }
      }

      saved.push({
        ...doc,
        r2Bucket: bucket,
        r2Key: key,
        publicUrl: process.env.R2_PUBLIC_BASE
          ? `${process.env.R2_PUBLIC_BASE}/${key}`
          : undefined,
      });
    }

    return NextResponse.json(
      { ok: true, sessionId, sessionTitle, attachments: saved },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Upload failed", detail: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
