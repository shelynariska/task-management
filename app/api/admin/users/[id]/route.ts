import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin, HttpError, handleError } from "@/lib/access";
import { updateRoleSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/admin/users/:id  body: { "role": "ADMIN" | "MEMBER" }
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const admin = await requireUser();
    requireAdmin(admin);
    const { id } = await params;

    const { role } = updateRoleSchema.parse(await req.json());

    // Admin tidak boleh mengubah role dirinya sendiri,
    // supaya sistem tidak pernah kehilangan admin terakhir.
    if (id === admin.id) {
      throw new HttpError(400, "Tidak bisa mengubah role akun sendiri");
    }

    const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!target) throw new HttpError(404, "User tidak ditemukan");

    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, name: true, email: true, role: true },
    });

    return Response.json(updated);
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/admin/users/:id
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const admin = await requireUser();
    requireAdmin(admin);
    const { id } = await params;

    if (id === admin.id) {
      throw new HttpError(400, "Tidak bisa menghapus akun sendiri");
    }

    const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!target) throw new HttpError(404, "User tidak ditemukan");

    // User yang masih memiliki data tidak boleh dihapus (relasi Restrict di skema)
    const [owned, created, uploaded] = await Promise.all([
      prisma.project.count({ where: { ownerId: id } }),
      prisma.task.count({ where: { createdById: id } }),
      prisma.attachment.count({ where: { uploadedById: id } }),
    ]);
    if (owned + created + uploaded > 0) {
      throw new HttpError(
        409,
        `User tidak bisa dihapus karena masih memiliki ${owned} project, ${created} task yang dibuat, dan ${uploaded} lampiran`
      );
    }

    await prisma.user.delete({ where: { id } }); // session, account, keanggotaan ikut terhapus

    return Response.json({ message: "User dihapus" });
  } catch (e) {
    return handleError(e);
  }
}
