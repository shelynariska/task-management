import { prisma } from "@/lib/prisma";
import { requireUser, requireProjectManager, HttpError, handleError } from "@/lib/access";
import { addMemberSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/projects/:id/members  body: { "email": "..." }
export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await requireProjectManager(id, user);

    const { email } = addMemberSchema.parse(await req.json());

    const target = await prisma.user.findUnique({ where: { email } });
    if (!target) throw new HttpError(404, "Email belum terdaftar");

    const exists = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: target.id } },
    });
    if (exists) throw new HttpError(409, "User sudah menjadi anggota project");

    const member = await prisma.projectMember.create({
      data: { projectId: id, userId: target.id },
      select: {
        joinedAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return Response.json(member, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}