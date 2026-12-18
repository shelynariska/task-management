import { prisma } from "@/lib/prisma";
import { requireUser, requireProjectManager, HttpError, handleError } from "@/lib/access";

type Ctx = { params: Promise<{ id: string; userId: string }> };

// DELETE /api/projects/:id/members/:userId
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id, userId } = await params;
    await requireProjectManager(id, user);

    const project = await prisma.project.findUnique({
      where: { id },
      select: { ownerId: true },
    });
    if (project?.ownerId === userId) {
      throw new HttpError(400, "Owner tidak bisa dikeluarkan dari project");
    }

    const result = await prisma.$transaction(async (tx) => {
      // Task yang di-assign ke anggota ini dikosongkan assignee-nya
      await tx.task.updateMany({
        where: { projectId: id, assigneeId: userId },
        data: { assigneeId: null },
      });
      return tx.projectMember.deleteMany({
        where: { projectId: id, userId },
      });
    });

    if (result.count === 0) throw new HttpError(404, "Anggota tidak ditemukan");

    return Response.json({ message: "Anggota dikeluarkan" });
  } catch (e) {
    return handleError(e);
  }
}