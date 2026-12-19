"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CreateTaskForm from "./create-task-form";
import MemberPanel from "./member-panel";
import TaskDetailModal from "./task-detail-modal";
import {
  formatDate,
  NEXT_STATUS_INFO,
  PRIORITY_BADGE,
  PRIORITY_LABEL,
  STATUS_BADGE,
  STATUS_LABEL,
  type ProjectDetailData,
  type TaskItem,
  type TaskStatus,
} from "./types";

const COLUMNS: TaskStatus[] = ["TODO", "IN_PROGRESS", "DONE"];

export default function ProjectDetail({
  projectId,
  currentUserId,
}: {
  projectId: string;
  currentUserId: string;
}) {
  const router = useRouter();

  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [projectError, setProjectError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<TaskItem[] | null>(null);
  const [tasksError, setTasksError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | TaskStatus>("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [viewMode, setViewMode] = useState<"board" | "table">("board");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Debounce pencarian task 300 ms
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  function buildTasksUrl() {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (assigneeFilter) params.set("assigneeId", assigneeFilter);
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString();
    return `/api/projects/${projectId}/tasks${qs ? `?${qs}` : ""}`;
  }

  async function reloadProject() {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.status === 404) {
        throw new Error("Project tidak ditemukan atau Anda tidak memiliki akses");
      }
      if (!res.ok) throw new Error("Gagal memuat detail project");
      setProject(await res.json());
      setProjectError(null);
    } catch (e) {
      setProjectError(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  async function reloadTasks() {
    try {
      const res = await fetch(buildTasksUrl());
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error("Gagal memuat daftar task");
      setTasks(await res.json());
      setTasksError(null);
    } catch (e) {
      setTasksError(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  // Load detail project saat pertama kali buka halaman
  useEffect(() => {
    let active = true;
    fetch(`/api/projects/${projectId}`)
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (res.status === 404) {
          throw new Error("Project tidak ditemukan atau Anda tidak memiliki akses");
        }
        if (!res.ok) throw new Error("Gagal memuat detail project");
        const data: ProjectDetailData = await res.json();
        if (active) {
          setProject(data);
          setProjectError(null);
        }
      })
      .catch((e) => {
        if (active) {
          setProjectError(e instanceof Error ? e.message : "Terjadi kesalahan");
        }
      });
    return () => {
      active = false;
    };
  }, [projectId, router]);

  // Load daftar task setiap kali filter/search berubah
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (assigneeFilter) params.set("assigneeId", assigneeFilter);
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString();

    fetch(`/api/projects/${projectId}/tasks${qs ? `?${qs}` : ""}`)
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error("Gagal memuat daftar task");
        const data: TaskItem[] = await res.json();
        if (active) {
          setTasks(data);
          setTasksError(null);
        }
      })
      .catch((e) => {
        if (active) {
          setTasksError(e instanceof Error ? e.message : "Terjadi kesalahan");
        }
      });
    return () => {
      active = false;
    };
  }, [projectId, statusFilter, assigneeFilter, query, router]);

  async function handleDeleteProject() {
    if (!project) return;
    if (!confirm(`Hapus project "${project.name}" beserta semua task dan lampirannya?`)) {
      return;
    }
    const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setNotice({ ok: false, text: data.error ?? "Gagal menghapus project" });
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  async function handleQuickAdvance(task: TaskItem) {
    const nextInfo = NEXT_STATUS_INFO[task.status];
    if (!nextInfo) return;

    setMovingTaskId(task.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextInfo.next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error ?? "Gagal mengubah status task" });
        return;
      }
      setNotice({
        ok: true,
        text: `"${task.title}" dipindahkan ke ${STATUS_LABEL[nextInfo.next]}`,
      });
      await reloadTasks();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    } finally {
      setMovingTaskId(null);
    }
  }

  async function handleQuickDelete(task: TaskItem) {
    if (!confirm(`Hapus task "${task.title}"?`)) return;
    setNotice(null);
    const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setNotice({ ok: false, text: data.error ?? "Gagal menghapus task" });
      return;
    }
    setNotice({ ok: true, text: `Task "${task.title}" dihapus` });
    await reloadTasks();
  }

  if (projectError) {
    return (
      <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-6">
        <p className="text-sm text-red-700">{projectError}</p>
        <div className="flex gap-2">
          <button
            onClick={reloadProject}
            className="rounded border bg-white px-3 py-1.5 text-sm"
          >
            Coba lagi
          </button>
          <Link
            href="/dashboard"
            className="rounded border bg-white px-3 py-1.5 text-sm"
          >
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-lg bg-gray-100" />
        <div className="h-20 animate-pulse rounded-lg bg-gray-100" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      </div>
    );
  }

  const canManageProject = project.access === "owner" || project.access === "admin";
  const hasFilter = Boolean(query.trim() || statusFilter || assigneeFilter);
  const visibleColumns = statusFilter ? [statusFilter] : COLUMNS;

  return (
    <div className="space-y-6">
      {/* Header Project */}
      <section className="space-y-2 rounded-lg border bg-white p-4 text-gray-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <Link
              href="/dashboard"
              className="text-xs text-gray-500 hover:underline"
            >
              ← Kembali ke Dashboard
            </Link>
            <h1 className="text-2xl font-semibold">{project.name}</h1>
            {project.description && (
              <p className="text-sm text-gray-600">{project.description}</p>
            )}
            <p className="text-xs text-gray-500">
              Owner: {project.owner.name} ({project.owner.email}) · Dibuat{" "}
              {formatDate(project.createdAt)}
            </p>
          </div>
          {canManageProject && (
            <button
              onClick={handleDeleteProject}
              className="rounded border border-red-300 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50"
            >
              Hapus Project
            </button>
          )}
        </div>
      </section>

      {/* Panel Anggota */}
      <MemberPanel
        project={project}
        onChanged={async () => {
          await reloadProject();
          await reloadTasks();
        }}
      />

      {/* Toolbar Task: Buat, Search, Filter, Toggle View */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Daftar Task</h2>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded border text-xs">
              <button
                onClick={() => setViewMode("board")}
                className={`px-3 py-1.5 ${
                  viewMode === "board" ? "bg-black text-white" : "bg-white text-gray-700"
                }`}
              >
                Board
              </button>
              <button
                onClick={() => setViewMode("table")}
                className={`px-3 py-1.5 ${
                  viewMode === "table" ? "bg-black text-white" : "bg-white text-gray-700"
                }`}
              >
                Tabel
              </button>
            </div>
            <button
              onClick={() => setShowCreateForm((v) => !v)}
              className="rounded bg-black px-3 py-1.5 text-sm text-white"
            >
              {showCreateForm ? "Batal" : "+ Task Baru"}
            </button>
          </div>
        </div>

        {/* Form Tambah Task */}
        {showCreateForm && (
          <CreateTaskForm
            projectId={project.id}
            members={project.members}
            onCancel={() => setShowCreateForm(false)}
            onCreated={async (warning) => {
              setShowCreateForm(false);
              setNotice(
                warning
                  ? { ok: false, text: warning }
                  : { ok: true, text: "Task baru berhasil dibuat" }
              );
              await reloadTasks();
            }}
          />
        )}

        {/* Filter & Search Bar */}
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            placeholder="Cari judul atau deskripsi task..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded border bg-white p-2 text-sm text-gray-900"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "" | TaskStatus)}
            className="rounded border bg-white p-2 text-sm text-gray-900"
          >
            <option value="">Semua Status</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DONE">Done</option>
          </select>
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded border bg-white p-2 text-sm text-gray-900"
          >
            <option value="">Semua Assignee</option>
            {project.members.map(({ user }) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </div>

        {hasFilter && (
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>Menampilkan hasil filter aktif</span>
            <button
              onClick={() => {
                setSearch("");
                setQuery("");
                setStatusFilter("");
                setAssigneeFilter("");
              }}
              className="underline"
            >
              Reset filter
            </button>
          </div>
        )}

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
        {tasksError && (
          <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">{tasksError}</p>
            <button
              onClick={() => {
                setTasks(null);
                reloadTasks();
              }}
              className="rounded border bg-white px-3 py-1 text-sm"
            >
              Coba lagi
            </button>
          </div>
        )}

        {/* Loading state */}
        {!tasksError && tasks === null && (
          <div className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-lg bg-gray-100" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!tasksError && tasks !== null && tasks.length === 0 && (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="font-medium">
              {hasFilter ? "Tidak ada task yang cocok" : "Belum ada task di project ini"}
            </p>
            <p className="text-sm text-gray-600">
              {hasFilter
                ? "Coba ubah kata kunci atau reset filter yang dipilih."
                : 'Klik "+ Task Baru" untuk menambahkan task pertama.'}
            </p>
          </div>
        )}

        {/* Board View */}
        {!tasksError && tasks !== null && tasks.length > 0 && viewMode === "board" && (
          <div
            className={`grid gap-4 ${
              visibleColumns.length === 1 ? "grid-cols-1" : "md:grid-cols-3"
            }`}
          >
            {visibleColumns.map((status) => {
              const colTasks = tasks.filter((t) => t.status === status);
              return (
                <div
                  key={status}
                  className="space-y-3 rounded-lg border bg-gray-50 p-3 text-gray-900"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">{STATUS_LABEL[status]}</h3>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs text-gray-600">
                      {colTasks.length}
                    </span>
                  </div>

                  {colTasks.length === 0 ? (
                    <p className="rounded border border-dashed bg-white/60 p-4 text-center text-xs text-gray-500">
                      Kosong
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {colTasks.map((t) => {
                        const nextInfo = NEXT_STATUS_INFO[t.status];
                        return (
                          <article
                            key={t.id}
                            className="space-y-2 rounded-lg border bg-white p-3 shadow-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                onClick={() => setSelectedTaskId(t.id)}
                                className="text-left font-medium hover:underline"
                              >
                                {t.title}
                              </button>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${PRIORITY_BADGE[t.priority]}`}
                              >
                                {PRIORITY_LABEL[t.priority]}
                              </span>
                            </div>

                            <p className="line-clamp-2 text-xs text-gray-600">
                              {t.description}
                            </p>

                            <div className="space-y-0.5 text-xs text-gray-500">
                              <p>
                                Assignee:{" "}
                                <span className="text-gray-700">
                                  {t.assignee?.name ?? "Belum ada"}
                                </span>
                              </p>
                              <p>
                                Tenggat: {formatDate(t.dueDate)}
                                {t._count.attachments > 0 &&
                                  ` · ${t._count.attachments} lampiran`}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {nextInfo && (
                                <button
                                  onClick={() => handleQuickAdvance(t)}
                                  disabled={movingTaskId === t.id}
                                  className="rounded bg-black px-2 py-1 text-xs text-white disabled:opacity-50"
                                >
                                  {movingTaskId === t.id
                                    ? "..."
                                    : t.status === "TODO"
                                    ? "Mulai →"
                                    : "Selesai →"}
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedTaskId(t.id)}
                                className="rounded border px-2 py-1 text-xs hover:bg-gray-50"
                              >
                                Detail / Edit
                              </button>
                              <button
                                onClick={() => handleQuickDelete(t)}
                                className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                              >
                                Hapus
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Table View */}
        {!tasksError && tasks !== null && tasks.length > 0 && viewMode === "table" && (
          <div className="overflow-x-auto rounded-lg border bg-white text-gray-900">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="p-3">Task</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Prioritas</th>
                  <th className="p-3">Assignee</th>
                  <th className="p-3">Tenggat</th>
                  <th className="p-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => {
                  const nextInfo = NEXT_STATUS_INFO[t.status];
                  return (
                    <tr key={t.id} className="border-t">
                      <td className="p-3">
                        <button
                          onClick={() => setSelectedTaskId(t.id)}
                          className="font-medium hover:underline"
                        >
                          {t.title}
                        </button>
                        {t._count.attachments > 0 && (
                          <span className="ml-2 text-xs text-gray-500">
                            ({t._count.attachments} file)
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[t.status]}`}
                        >
                          {STATUS_LABEL[t.status]}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${PRIORITY_BADGE[t.priority]}`}
                        >
                          {PRIORITY_LABEL[t.priority]}
                        </span>
                      </td>
                      <td className="p-3">{t.assignee?.name ?? "—"}</td>
                      <td className="p-3">{formatDate(t.dueDate)}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          {nextInfo && (
                            <button
                              onClick={() => handleQuickAdvance(t)}
                              disabled={movingTaskId === t.id}
                              className="rounded bg-black px-2 py-1 text-xs text-white disabled:opacity-50"
                            >
                              {movingTaskId === t.id
                                ? "..."
                                : t.status === "TODO"
                                ? "Mulai →"
                                : "Selesai →"}
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedTaskId(t.id)}
                            className="rounded border px-2 py-1 text-xs hover:bg-gray-50"
                          >
                            Detail
                          </button>
                          <button
                            onClick={() => handleQuickDelete(t)}
                            className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Detail / Edit Task & Lampiran */}
      {selectedTaskId && (
        <TaskDetailModal
          taskId={selectedTaskId}
          members={project.members}
          projectAccess={project.access}
          currentUserId={currentUserId}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={reloadTasks}
        />
      )}
    </div>
  );
}
