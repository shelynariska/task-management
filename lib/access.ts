import { headers } from "next/headers";
import { ZodError } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type Role = "ADMIN" | "MEMBER";
export type SessionUser = { id: string; name: string; email: string; role: Role };
export type ProjectAccess = "admin" | "owner" | "member";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Wajib login. Belum login -> 401
export async function requireUser(): Promise<SessionUser> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new HttpError(401, "Belum login");
  const u = session.user as { id: string; name: string; email: string; role?: string };
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role === "ADMIN" ? "ADMIN" : "MEMBER",
  };
}

// Wajib admin. Bukan admin -> 403
export function requireAdmin(user: SessionUser) {
  if (user.role !== "ADMIN") throw new HttpError(403, "Hanya admin yang boleh");
}

// Tentukan hak akses user pada sebuah project.
// Bukan anggota -> 404 (bukan 403), supaya keberadaan project tidak bocor.
export async function getProjectAccess(
  projectId: string,
  user: SessionUser
): Promise<ProjectAccess> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      ownerId: true,
      members: { where: { userId: user.id }, select: { id: true } },
    },
  });
  if (!project) throw new HttpError(404, "Project tidak ditemukan");
  if (user.role === "ADMIN") return "admin";
  if (project.ownerId === user.id) return "owner";
  if (project.members.length > 0) return "member";
  throw new HttpError(404, "Project tidak ditemukan");
}

// Untuk aksi kelola anggota dan hapus project: hanya owner atau admin
export async function requireProjectManager(projectId: string, user: SessionUser) {
  const access = await getProjectAccess(projectId, user);
  if (access === "member") {
    throw new HttpError(403, "Hanya owner atau admin yang boleh melakukan ini");
  }
  return access;
}

// Mengubah error apa pun menjadi response JSON yang rapi
export function handleError(e: unknown) {
  if (e instanceof HttpError) {
    return Response.json({ error: e.message }, { status: e.status });
  }
  if (e instanceof ZodError) {
    return Response.json(
      {
        error: "Validasi gagal",
        details: e.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      },
      { status: 400 }
    );
  }
  if (e instanceof SyntaxError) {
    return Response.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }
  console.error(e);
  return Response.json({ error: "Terjadi kesalahan server" }, { status: 500 });
}

// Ambil task + pastikan user boleh mengaksesnya (anggota / owner / admin).
// Bukan anggota -> 404, supaya keberadaan task tidak bocor.
export async function getTaskWithAccess(taskId: string, user: SessionUser) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw new HttpError(404, "Task tidak ditemukan");
  try {
    await getProjectAccess(task.projectId, user);
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) {
      throw new HttpError(404, "Task tidak ditemukan");
    }
    throw e;
  }
  return task;
}

// Assignee wajib anggota dari project tersebut
export async function assertAssigneeIsMember(projectId: string, assigneeId: string) {
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: assigneeId } },
  });
  if (!member) {
    throw new HttpError(422, "Assignee harus anggota dari project ini");
  }
}