import Navbar from "@/components/navbar";
import { requirePageAdmin } from "@/lib/page-auth";
import UsersTable from "./users-table";

export default async function AdminUsersPage() {
  const user = await requirePageAdmin(); // bukan admin -> dialihkan ke /dashboard

  return (
    <>
      <Navbar user={user} />
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        <h1 className="text-2xl font-semibold">Kelola User</h1>
        <UsersTable currentUserId={user.id} />
      </main>
    </>
  );
}
