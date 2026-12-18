"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Project = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  owner: { id: string; name: string; email: string };
  _count: { tasks: number; members: number };
};

export default function ProjectList({
  userId,
  isAdmin,
}: {
  userId: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/projects");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error("Gagal memuat daftar project");
      setProjects(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/projects")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error("Gagal memuat daftar project");
        const data: Project[] = await res.json();
        if (active) {
          setProjects(data);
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
  }, [router]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description: description || undefined }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setFormError(data.details?.[0]?.message ?? data.error ?? "Gagal membuat project");
      return;
    }
    setName("");
    setDescription("");
    setShowForm(false);
    await load();
  }

  async function handleDelete(p: Project) {
    if (!confirm(`Hapus project "${p.name}" beserta semua task-nya?`)) return;
    const res = await fetch(`/api/projects/${p.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      alert(data.error ?? "Gagal menghapus project");
      return;
    }
    await load();
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">
          {isAdmin ? "Semua Project" : "Project Saya"}
        </h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded bg-black px-3 py-2 text-sm text-white"
        >
          {showForm ? "Batal" : "+ Project Baru"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="space-y-3 rounded-lg border p-4">
          <input
            required
            minLength={3}
            placeholder="Nama project"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded border p-2"
          />
          <textarea
            placeholder="Deskripsi (opsional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded border p-2"
            rows={3}
          />
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <button
            type="submit"
            disabled={saving}
            className="rounded bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </form>
      )}

      {/* Error state */}
      {error && (
        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => {
              setProjects(null);
              load();
            }}
            className="rounded border bg-white px-3 py-1 text-sm"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Loading state */}
      {!error && projects === null && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!error && projects !== null && projects.length === 0 && (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="font-medium">Belum ada project</p>
          <p className="text-sm text-gray-600">
            Klik &quot;+ Project Baru&quot; untuk membuat project pertamamu.
          </p>
        </div>
      )}

      {/* Daftar project */}
      {!error && projects !== null && projects.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => {
            const canDelete = isAdmin || p.owner.id === userId;
            return (
              <div key={p.id} className="space-y-2 rounded-lg border p-4">
                <Link href={`/projects/${p.id}`} className="text-lg font-semibold underline">
                  {p.name}
                </Link>
                {p.description && (
                  <p className="line-clamp-2 text-sm text-gray-600">{p.description}</p>
                )}
                <p className="text-xs text-gray-500">
                  Owner: {p.owner.name} · {p._count.tasks} task · {p._count.members} anggota
                </p>
                {canDelete && (
                  <button
                    onClick={() => handleDelete(p)}
                    className="rounded border border-red-300 px-2 py-1 text-xs text-red-700"
                  >
                    Hapus
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
