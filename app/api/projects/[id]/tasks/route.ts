import { prisma } from "@/lib/prisma";
import {
  requireUser,
  getProjectAccess,
  assertAssigneeIsMember,
  handleError,
} from "@/lib/access";
import { createTaskSchema, taskQuerySchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

const taskSelect = {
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
  _count: { select: { attachments: true } },
} as const;

// GET /api/projects/:id/tasks?status=TODO&assigneeId=...&q=kata
export async function GET(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await getProjectAccess(id, user);

    const sp = new URL(req.url).searchParams;
    const query = taskQuerySchema.parse({
      status: sp.get("status") || undefined,
      assigneeId: sp.get("assigneeId") || undefined,
      q: sp.get("q") || undefined,
    });

    const tasks = await prisma.task.findMany({
      where: {
        projectId: id,
        ...(query.status && { status: query.status }),
        ...(query.assigneeId && { assigneeId: query.assigneeId }),
        ...(query.q && {
          OR: [
            { title: { contains: query.q, mode: "insensitive" as const } },
            { description: { contains: query.q, mode: "insensitive" as const } },
          ],
        }),
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      select: taskSelect,
    });

    return Response.json(tasks);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/projects/:id/tasks
export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await getProjectAccess(id, user); // anggota / owner / admin

    const body = createTaskSchema.parse(await req.json());
    await assertAssigneeIsMember(id, body.assigneeId);

    const task = await prisma.task.create({
      data: {
        projectId: id,
        title: body.title,
        description: body.description,
        assigneeId: body.assigneeId,
        dueDate: body.dueDate,
        priority: body.priority,
        createdById: user.id,
      },
      select: taskSelect,
    });

    return Response.json(task, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}