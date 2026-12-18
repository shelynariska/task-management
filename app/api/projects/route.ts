import { prisma } from "@/lib/prisma";
import { requireUser, handleError } from "@/lib/access";
import { createProjectSchema } from "@/lib/validators";

// GET /api/projects: admin melihat semua, member hanya miliknya/yang diikuti
export async function GET() {
  try {
    const user = await requireUser();

    const where =
      user.role === "ADMIN"
        ? {}
        : {
            OR: [
              { ownerId: user.id },
              { members: { some: { userId: user.id } } },
            ],
          };

    const projects = await prisma.project.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { tasks: true, members: true } },
      },
    });

    return Response.json(projects);
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/projects: pembuat otomatis jadi owner + anggota
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = createProjectSchema.parse(await req.json());

    const project = await prisma.project.create({
      data: {
        name: body.name,
        description: body.description,
        ownerId: user.id,
        members: { create: { userId: user.id } },
      },
    });

    return Response.json(project, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}