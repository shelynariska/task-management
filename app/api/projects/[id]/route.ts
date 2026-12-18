import { prisma } from "@/lib/prisma";
import {
  requireUser,
  getProjectAccess,
  requireProjectManager,
  handleError,
} from "@/lib/access";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/projects/:id: detail + daftar anggota (harus anggota/owner/admin)
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const access = await getProjectAccess(id, user);

    const project = await prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
        owner: { select: { id: true, name: true, email: true } },
        members: {
          orderBy: { joinedAt: "asc" },
          select: {
            joinedAt: true,
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    return Response.json({ ...project, access });
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/projects/:id: hanya owner atau admin
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await requireProjectManager(id, user);

    await prisma.project.delete({ where: { id } }); // task, member, attachment ikut terhapus (Cascade)

    return Response.json({ message: "Project dihapus" });
  } catch (e) {
    return handleError(e);
  }
}