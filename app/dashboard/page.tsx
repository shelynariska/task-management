import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import LogoutButton from "./logout-button";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const role = (session.user as { role?: string }).role;

  return (
    <main className="space-y-3 p-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p>Halo, {session.user.name} ({session.user.email})</p>
      <p>Role: {role}</p>
      <LogoutButton />
    </main>
  );
}