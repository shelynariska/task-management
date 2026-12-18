import { prisma } from "@/lib/prisma";
import { requireUser, requireAdmin, handleError } from "@/lib/access";

// GET /api/admin/users?q=kata (hanya admin)
export async function GET(req: Request) {
  try {
    const admin = await requireUser();
    requireAdmin(admin);

    const q = new URL(req.url).searchParams.get("q")?.trim();

    const users = await prisma.user.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {},
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { ownedProjects: true, memberships: true } },
      },
    });

    return Response.json(users);
  } catch (e) {
    return handleError(e);
  }
}
