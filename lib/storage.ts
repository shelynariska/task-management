import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";

export const UPLOAD_DIR = path.join(process.cwd(), "storage", "uploads");
export const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

// Tipe yang diizinkan + "magic bytes" (tanda awal isi file) untuk
// memastikan isinya benar-benar sesuai ekstensi, bukan sekadar ganti nama.
const ALLOWED = [
  { ext: ".pdf", mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  { ext: ".png", mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  { ext: ".jpg", mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  { ext: ".jpeg", mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  {
    ext: ".docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    magic: [0x50, 0x4b, 0x03, 0x04],
  },
];

export function detectAllowedType(fileName: string, bytes: Uint8Array) {
  const ext = path.extname(fileName).toLowerCase();
  const rule = ALLOWED.find((r) => r.ext === ext);
  if (!rule) return null;
  const matches = rule.magic.every((b, i) => bytes[i] === b);
  return matches ? rule : null;
}

// Nama file di disk dibuat acak, nama asli dari user tidak dipakai sebagai path
export async function saveFile(bytes: Uint8Array, ext: string) {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const storedName = `${randomUUID()}${ext}`;
  await writeFile(path.join(UPLOAD_DIR, storedName), bytes);
  return storedName;
}

export function readStoredFile(storedName: string) {
  return readFile(path.join(UPLOAD_DIR, path.basename(storedName)));
}

export async function deleteStoredFiles(storedNames: string[]) {
  await Promise.all(
    storedNames.map((n) =>
      unlink(path.join(UPLOAD_DIR, path.basename(n))).catch(() => {})
    )
  );
}
