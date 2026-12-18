"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Role = "ADMIN" | "MEMBER";
type UserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  _count: { ownedProjects: number; memberships: number };
};

export default function UsersTable({ currentUserId }: { currentUserId: string }) {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Tunda pencarian 300 ms setelah berhenti mengetik
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  async function load() {
    try {
      const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.status === 403) throw new Error("Hanya admin yang boleh membuka halaman ini");
      if (!res.ok) throw new Error("Gagal memuat daftar user");
      setUsers(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/users?q=${encodeURIComponent(query)}`)
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (res.status === 403) throw new Error("Hanya admin yang boleh membuka halaman ini");
        if (!res.ok) throw new Error("Gagal memuat daftar user");
        const data: UserRow[] = await res.json();
        if (active) {
          setUsers(data);
          setError(null);
        }
      })
      .catch((e) => {
        if (active) {
          setError(e instanceof Error ? e.message : "Terjadi kesalahan");
        }
      });
    return () => {
      active = false;
    };
  }, [query, router]);

  async function changeRole(u: UserRow, role: Role) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ ok: false, text: data.error ?? "Gagal mengubah role" });
      return;
    }
    setNotice({ ok: true, text: `Role ${u.name} diubah menjadi ${role}` });
    await load();
  }

  async function removeUser(u: UserRow) {
    if (!confirm(`Hapus user "${u.name}" (${u.email})?`)) return;
    const res = await fetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ ok: false, text: data.error ?? "Gagal menghapus user" });
      return;
    }
    setNotice({ ok: true, text: `User ${u.name} dihapus` });
    await load();
  }

  return (
    <section className="space-y-4">
      <input
        placeholder="Cari nama atau email..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full rounded border p-2 sm:max-w-sm"
      />

      {notice && (
        <p
          className={`rounded border p-2 text-sm ${
            notice.ok
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Error state */}
      {error && (
        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => {
              setUsers(null);
              load();
            }}
            className="rounded border bg-white px-3 py-1 text-sm"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Loading state */}
      {!error && users === null && (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded bg-gray-100" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!error && users !== null && users.length === 0 && (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="font-medium">Tidak ada user yang cocok</p>
          <p className="text-sm text-gray-600">Coba kata kunci pencarian yang lain.</p>
        </div>
      )}

      {/* Tabel */}
      {!error && users !== null && users.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="p-3">Nama</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Project</th>
                <th className="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="border-t">
                    <td className="p-3">
                      {u.name}
                      {isSelf && <span className="ml-1 text-xs text-gray-500">(Anda)</span>}
                    </td>
                    <td className="p-3">{u.email}</td>
                    <td className="p-3">
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => changeRole(u, e.target.value as Role)}
                        className="rounded border p-1 disabled:opacity-50"
                      >
                        <option value="MEMBER">MEMBER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="p-3">{u._count.ownedProjects} milik · {u._count.memberships} diikuti</td>
                    <td className="p-3">
                      <button
                        onClick={() => removeUser(u)}
                        disabled={isSelf}
                        className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
