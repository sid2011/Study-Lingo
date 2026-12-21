import { and, eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";

import db from "@/db/drizzle";
import { generationJobItems } from "@/db/schema";
import { getIsAdmin } from "@/lib/admin";
import { refreshJobStatus } from "@/lib/generation/persistence";

// Puts failed or stuck pieces back in the queue.
export const POST = async (
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  if (!(await getIsAdmin())) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  const jobId = Number((await params).id);
  if (!Number.isInteger(jobId) || jobId <= 0) {
    return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });
  }

  await db
    .update(generationJobItems)
    .set({ status: "pending", error: null })
    .where(
      and(
        eq(generationJobItems.jobId, jobId),
        inArray(generationJobItems.status, ["failed", "running"])
      )
    );

  await refreshJobStatus(db, jobId);
  return NextResponse.json({ ok: true });
};
