import { NextResponse, type NextRequest } from "next/server";

import db from "@/db/drizzle";
import { getIsAdmin } from "@/lib/admin";
import {
  createGeminiClientFromEnv,
  processNextJobItem,
} from "@/lib/generation/server";

export const maxDuration = 60;

export const POST = async (
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const { id } = await params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId) || jobId <= 0) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  try {
    const client = createGeminiClientFromEnv(process.env);
    const result = await processNextJobItem(db, jobId, { client }, false);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const status = message.includes("not found") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
};
