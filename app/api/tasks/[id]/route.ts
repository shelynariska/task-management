import { prisma } from "@/lib/prisma";
import {
  requireUser,
  getTaskWithAccess,
  assertAssigneeIsMember,
  HttpError,
  handleError,
} from "@/lib/access";
import { updateTaskSchema, startOfToday } from "@/lib/validators";
import { deleteStoredFiles } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/tasks/:id
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await getTaskWithAccess(id, user);

    const task = await prisma.task.findUnique({
      where: { id },
      select: {
        id: true,
        projectId: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        dueDate: true,
        createdAt: true,
        updatedAt: true,
        assignee: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true } },
        attachments: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            fileName: true,
            mimeType: true,
            size: true,
            createdAt: true,
            uploadedBy: { select: { id: true, name: true } },
          },
        },
      },
    });

    return Response.json(task);
  } catch (e) {
    return handleError(e);
  }
}

// PATCH /api/tasks/:id (ubah isi task, BUKAN status)
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const task = await getTaskWithAccess(id, user);

    const body = updateTaskSchema.parse(await req.json());

    // due_date tidak boleh sebelum hari ini, hanya dicek jika tanggalnya diubah
    if (
      body.dueDate &&
      body.dueDate.getTime() !== task.dueDate.getTime() &&
      body.dueDate < startOfToday()
    ) {
      throw new HttpError(400, "Tanggal tenggat tidak boleh sebelum hari ini");
    }

    if (body.assigneeId && body.assigneeId !== task.assigneeId) {
      await assertAssigneeIsMember(task.projectId, body.assigneeId);
    }

    const updated = await prisma.task.update({
      where: { id },
      data: body,
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        dueDate: true,
        updatedAt: true,
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    return Response.json(updated);
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/tasks/:id
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await getTaskWithAccess(id, user);

    const files = await prisma.attachment.findMany({
      where: { taskId: id },
      select: { storedName: true },
    });
    await prisma.task.delete({ where: { id } });
    await deleteStoredFiles(files.map((f) => f.storedName));

    return Response.json({ message: "Task dihapus" });
  } catch (e) {
    return handleError(e);
  }
}
