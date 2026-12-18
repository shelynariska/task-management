import Link from "next/link";
import type { SessionUser } from "@/lib/access";
import LogoutButton from "./logout-button";

export default function Navbar({ user }: { user: SessionUser }) {
  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 p-4">
        <nav className="flex items-center gap-4">
          <Link href="/dashboard" className="font-semibold">
            Task Management
          </Link>
          {user.role === "ADMIN" && (
            <Link href="/admin/users" className="text-sm underline">
              Kelola User
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden sm:inline">
            {user.name}{" "}
            <span className="rounded bg-gray-100 px-2 py-0.5 text-xs">{user.role}</span>
          </span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
