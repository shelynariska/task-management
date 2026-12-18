import Navbar from "@/components/navbar";
import { requirePageUser } from "@/lib/page-auth";
import ProjectList from "./project-list";

export default async function DashboardPage() {
  const user = await requirePageUser();

  return (
    <>
      <Navbar user={user} />
      <main className="mx-auto max-w-5xl space-y-6 p-4">
        <ProjectList userId={user.id} isAdmin={user.role === "ADMIN"} />
      </main>
    </>
  );
}
