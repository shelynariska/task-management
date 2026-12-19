"use client";

import { useState } from "react";
import type { ProjectDetailData } from "./types";

export default function MemberPanel({
  project,
  onChanged,
}: {
  project: ProjectDetailData;
  onChanged: () => Promise<void>;
}) {
  const canManage = project.access === "owner" || project.access === "admin";
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          ok: false,
          text: data.details?.[0]?.message ?? data.error ?? "Gagal menambahkan anggota",
        });
        return;
      }
      setEmail("");
      setNotice({ ok: true, text: `${data.user.name} berhasil ditambahkan ke project` });
      await onChanged();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    } finally {
      setAdding(false);
    }
  }

  async function handleRemoveMember(userId: string, userName: string) {
    if (
      !confirm(
        `Keluarkan "${userName}" dari project? Task yang di-assign ke anggota ini akan dikosongkan assignee-nya.`
      )
    ) {
      return;
    }
    setRemovingId(userId);
    setNotice(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/members/${userId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error ?? "Gagal mengeluarkan anggota" });
        return;
      }
      setNotice({ ok: true, text: `${userName} dikeluarkan dari project` });
      await onChanged();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="space-y-3 rounded-lg border bg-white p-4 text-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Anggota Project ({project.members.length})</h2>
        {canManage && (
          <form onSubmit={handleAddMember} className="flex w-full gap-2 sm:w-auto">
            <input
              type="email"
              required
              placeholder="Tambah via email..."
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 rounded border px-2.5 py-1.5 text-sm sm:w-56"
            />
            <button
              type="submit"
              disabled={adding}
              className="rounded bg-black px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {adding ? "Menambah..." : "Tambah"}
            </button>
          </form>
        )}
      </div>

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

      <div className="flex flex-wrap gap-2">
        {project.members.map(({ user }) => {
          const isOwner = user.id === project.owner.id;
          return (
            <div
              key={user.id}
              className="flex items-center gap-2 rounded-full border bg-gray-50 px-3 py-1 text-sm"
            >
              <span>
                {user.name}{" "}
                <span className="text-xs text-gray-500">({user.email})</span>
              </span>
              {isOwner && (
                <span className="rounded bg-gray-200 px-1.5 py-0.5 text-xs font-medium text-gray-700">
                  Owner
                </span>
              )}
              {canManage && !isOwner && (
                <button
                  onClick={() => handleRemoveMember(user.id, user.name)}
                  disabled={removingId === user.id}
                  className="text-xs text-red-600 hover:underline disabled:opacity-50"
                  title="Keluarkan anggota"
                >
                  {removingId === user.id ? "..." : "Keluarkan"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
