import { prisma } from "@/lib/prisma";
import { requireUser, getTaskWithAccess, HttpError, handleError } from "@/lib/access";
import { MAX_FILE_SIZE, detectAllowedType, saveFile, deleteStoredFiles } from "@/lib/storage";
import path from "node:path";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/tasks/:id/attachments  (multipart/form-data, field: "file")
export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await getTaskWithAccess(id, user); // anggota / owner / admin

    // Tolak lebih awal kalau body jelas terlalu besar
    const contentLength = Number(req.headers.get("content-length") ?? 0);
    if (contentLength > MAX_FILE_SIZE + 100 * 1024) {
      throw new HttpError(413, "Ukuran file maksimal 2 MB");
    }

    const form = await req.formData().catch(() => {
      throw new HttpError(400, "Body harus berupa multipart/form-data");
    });
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new HttpError(400, "File wajib dikirim pada field 'file'");
    }
    if (file.size === 0) throw new HttpError(400, "File kosong");
    if (file.size > MAX_FILE_SIZE) throw new HttpError(413, "Ukuran file maksimal 2 MB");

    const bytes = new Uint8Array(await file.arrayBuffer());
    const rule = detectAllowedType(file.name, bytes);
    if (!rule) {
      throw new HttpError(415, "Tipe file tidak diizinkan. Hanya PDF, PNG, JPG, atau DOCX");
    }

    const storedName = await saveFile(bytes, rule.ext);
    try {
      const attachment = await prisma.attachment.create({
        data: {
          taskId: id,
          fileName: path.basename(file.name).slice(0, 200),
          storedName,
          mimeType: rule.mime,
          size: file.size,
          uploadedById: user.id,
        },
        select: { id: true, fileName: true, mimeType: true, size: true, createdAt: true },
      });
      return Response.json(attachment, { status: 201 });
    } catch (e) {
      await deleteStoredFiles([storedName]); // jangan tinggalkan file yatim
      throw e;
    }
  } catch (e) {
    return handleError(e);
  }
}
