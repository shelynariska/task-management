import { prisma } from "@/lib/prisma";
import { requireUser, getTaskWithAccess, HttpError, handleError } from "@/lib/access";
import { changeStatusSchema, isValidTransition } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/tasks/:id/status  body: { "status": "IN_PROGRESS" }
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const task = await getTaskWithAccess(id, user);

    const { status } = changeStatusSchema.parse(await req.json());

    if (!isValidTransition(task.status, status)) {
      throw new HttpError(
        422,
        `Perpindahan status tidak valid (${task.status} → ${status}). Urutan yang diizinkan: TODO → IN_PROGRESS → DONE`
      );
    }

    // Update hanya jika status di database masih sama seperti yang tadi dibaca,
    // supaya dua request bersamaan tidak melompati urutan.
    const result = await prisma.task.updateMany({
      where: { id, status: task.status },
      data: { status },
    });
    if (result.count === 0) {
      throw new HttpError(409, "Status task sudah berubah, muat ulang data");
    }

    const updated = await prisma.task.findUnique({
      where: { id },
      select: { id: true, status: true, updatedAt: true },
    });
    return Response.json(updated);
  } catch (e) {
    return handleError(e);
  }
}