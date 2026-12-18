import { prisma } from "@/lib/prisma";
import {
  requireUser,
  getProjectAccess,
  HttpError,
  handleError,
  type SessionUser,
} from "@/lib/access";
import { readStoredFile, deleteStoredFiles } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

async function getAttachmentWithAccess(id: string, user: SessionUser) {
  const att = await prisma.attachment.findUnique({
    where: { id },
    include: { task: { select: { projectId: true } } },
  });
  if (!att) throw new HttpError(404, "Lampiran tidak ditemukan");
  try {
    const access = await getProjectAccess(att.task.projectId, user);
    return { att, access };
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) {
      throw new HttpError(404, "Lampiran tidak ditemukan");
    }
    throw e;
  }
}

// GET /api/attachments/:id: hanya anggota project (dan admin)
export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { att } = await getAttachmentWithAccess(id, user);

    const buffer = await readStoredFile(att.storedName).catch(() => null);
    if (!buffer) throw new HttpError(404, "File tidak ditemukan di server");

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": att.mimeType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(att.fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/attachments/:id: pengunggah, owner project, atau admin
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { att, access } = await getAttachmentWithAccess(id, user);

    if (att.uploadedById !== user.id && access === "member") {
      throw new HttpError(403, "Hanya pengunggah, owner, atau admin yang boleh menghapus lampiran");
    }

    await prisma.attachment.delete({ where: { id } });
    await deleteStoredFiles([att.storedName]);

    return Response.json({ message: "Lampiran dihapus" });
  } catch (e) {
    return handleError(e);
  }
}
