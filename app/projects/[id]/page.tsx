import { notFound } from "next/navigation";
import Navbar from "@/components/navbar";
import { getProjectAccess, HttpError } from "@/lib/access";
import { requirePageUser } from "@/lib/page-auth";
import ProjectDetail from "./project-detail";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  try {
    await getProjectAccess(id, user);
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) {
      notFound();
    }
    throw e;
  }

  return (
    <>
      <Navbar user={user} />
      <main className="mx-auto max-w-5xl p-4">
        <ProjectDetail projectId={id} currentUserId={user.id} />
      </main>
    </>
  );
}
