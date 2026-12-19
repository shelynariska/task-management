"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  formatDate,
  formatFileSize,
  localDateInputToIso,
  NEXT_STATUS_INFO,
  PRIORITY_BADGE,
  PRIORITY_LABEL,
  STATUS_BADGE,
  STATUS_LABEL,
  todayDateInput,
  toLocalDateInput,
  type Priority,
  type ProjectAccess,
  type ProjectMemberItem,
  type TaskDetailData,
} from "./types";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

export default function TaskDetailModal({
  taskId,
  members,
  projectAccess,
  currentUserId,
  onClose,
  onUpdated,
}: {
  taskId: string;
  members: ProjectMemberItem[];
  projectAccess: ProjectAccess;
  currentUserId: string;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}) {
  const router = useRouter();
  const [task, setTask] = useState<TaskDetailData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<Priority>("MEDIUM");

  const [saving, setSaving] = useState(false);
  const [movingStatus, setMovingStatus] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  function syncForm(data: TaskDetailData) {
    setTitle(data.title);
    setDescription(data.description);
    setAssigneeId(data.assignee?.id ?? "");
    setDueDate(toLocalDateInput(data.dueDate));
    setPriority(data.priority);
  }

  async function reloadTask() {
    try {
      const res = await fetch(`/api/tasks/${taskId}`);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error("Gagal memuat detail task");
      const data: TaskDetailData = await res.json();
      setTask(data);
      syncForm(data);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/tasks/${taskId}`)
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error("Gagal memuat detail task");
        const data: TaskDetailData = await res.json();
        if (active) {
          setTask(data);
          setTitle(data.title);
          setDescription(data.description);
          setAssigneeId(data.assignee?.id ?? "");
          setDueDate(toLocalDateInput(data.dueDate));
          setPriority(data.priority);
          setLoadError(null);
        }
      })
      .catch((e) => {
        if (active) {
          setLoadError(e instanceof Error ? e.message : "Terjadi kesalahan");
        }
      });
    return () => {
      active = false;
    };
  }, [taskId, router]);

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;

    const payload: Record<string, string> = {};
    if (title.trim() !== task.title) payload.title = title;
    if (description.trim() !== task.description) payload.description = description;
    if (priority !== task.priority) payload.priority = priority;
    if (assigneeId && assigneeId !== (task.assignee?.id ?? "")) {
      payload.assigneeId = assigneeId;
    }
    if (dueDate && dueDate !== toLocalDateInput(task.dueDate)) {
      payload.dueDate = localDateInputToIso(dueDate);
    }

    if (Object.keys(payload).length === 0) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          ok: false,
          text: data.details?.[0]?.message ?? data.error ?? "Gagal mengubah task",
        });
        return;
      }
      setEditing(false);
      setNotice({ ok: true, text: "Perubahan task disimpan" });
      await reloadTask();
      await onUpdated();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    } finally {
      setSaving(false);
    }
  }

  async function handleAdvanceStatus() {
    if (!task) return;
    const nextInfo = NEXT_STATUS_INFO[task.status];
    if (!nextInfo) return;

    setMovingStatus(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextInfo.next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error ?? "Gagal mengubah status" });
        return;
      }
      setNotice({
        ok: true,
        text: `Status diubah menjadi ${STATUS_LABEL[nextInfo.next]}`,
      });
      await reloadTask();
      await onUpdated();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    } finally {
      setMovingStatus(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !task) return;

    if (file.size > MAX_FILE_SIZE) {
      setNotice({ ok: false, text: "Ukuran file maksimal 2 MB" });
      return;
    }

    setUploading(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/tasks/${task.id}/attachments`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error ?? "Gagal mengunggah lampiran" });
        return;
      }
      setNotice({ ok: true, text: `Lampiran "${data.fileName}" berhasil diunggah` });
      await reloadTask();
      await onUpdated();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(attId: string, fileName: string) {
    if (!confirm(`Hapus lampiran "${fileName}"?`)) return;
    setNotice(null);
    try {
      const res = await fetch(`/api/attachments/${attId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error ?? "Gagal menghapus lampiran" });
        return;
      }
      setNotice({ ok: true, text: `Lampiran "${fileName}" dihapus` });
      await reloadTask();
      await onUpdated();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    }
  }

  async function handleDeleteTask() {
    if (!task) return;
    if (!confirm(`Hapus task "${task.title}" beserta semua lampirannya?`)) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error ?? "Gagal menghapus task" });
        return;
      }
      await onUpdated();
      onClose();
    } catch {
      setNotice({ ok: false, text: "Gagal terhubung ke server" });
    } finally {
      setDeleting(false);
    }
  }

  const nextStatus = task ? NEXT_STATUS_INFO[task.status] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border bg-white p-5 text-gray-900 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b pb-3">
          <h2 className="text-lg font-semibold">Detail Task</h2>
          <button
            onClick={onClose}
            className="rounded border px-2 py-0.5 text-sm hover:bg-gray-50"
          >
            Tutup
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {loadError && (
            <div className="space-y-2 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <p>{loadError}</p>
              <button
                onClick={reloadTask}
                className="rounded border bg-white px-3 py-1 text-xs text-gray-900"
              >
                Coba lagi
              </button>
            </div>
          )}

          {!loadError && !task && (
            <div className="space-y-3">
              <div className="h-6 w-2/3 animate-pulse rounded bg-gray-100" />
              <div className="h-20 animate-pulse rounded bg-gray-100" />
              <div className="h-12 animate-pulse rounded bg-gray-100" />
            </div>
          )}

          {task && (
            <>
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

              {!editing ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[task.status]}`}
                    >
                      {STATUS_LABEL[task.status]}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${PRIORITY_BADGE[task.priority]}`}
                    >
                      Priority: {PRIORITY_LABEL[task.priority]}
                    </span>
                  </div>

                  <h3 className="text-xl font-semibold">{task.title}</h3>
                  <p className="whitespace-pre-wrap text-sm text-gray-700">
                    {task.description}
                  </p>

                  <div className="grid gap-2 rounded bg-gray-50 p-3 text-sm sm:grid-cols-2">
                    <p>
                      <span className="text-gray-500">Assignee:</span>{" "}
                      {task.assignee
                        ? `${task.assignee.name} (${task.assignee.email})`
                        : "Belum ditentukan"}
                    </p>
                    <p>
                      <span className="text-gray-500">Tenggat:</span>{" "}
                      {formatDate(task.dueDate)}
                    </p>
                    <p>
                      <span className="text-gray-500">Dibuat oleh:</span>{" "}
                      {task.createdBy.name}
                    </p>
                    <p>
                      <span className="text-gray-500">Diperbarui:</span>{" "}
                      {formatDate(task.updatedAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {nextStatus && (
                      <button
                        onClick={handleAdvanceStatus}
                        disabled={movingStatus}
                        className="rounded bg-black px-3 py-1.5 text-sm text-white disabled:opacity-50"
                      >
                        {movingStatus ? "Memperbarui..." : nextStatus.buttonLabel}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        syncForm(task);
                        setEditing(true);
                        setNotice(null);
                      }}
                      className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50"
                    >
                      Ubah Task
                    </button>
                    <button
                      onClick={handleDeleteTask}
                      disabled={deleting}
                      className="rounded border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {deleting ? "Menghapus..." : "Hapus Task"}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-700">Judul Task</label>
                    <input
                      required
                      minLength={3}
                      maxLength={150}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded border p-2 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-700">Deskripsi</label>
                    <textarea
                      required
                      maxLength={2000}
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded border p-2 text-sm"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-700">Assignee</label>
                      <select
                        value={assigneeId}
                        onChange={(e) => setAssigneeId(e.target.value)}
                        className="w-full rounded border p-2 text-sm"
                      >
                        {!assigneeId && <option value="">-- Pilih assignee --</option>}
                        {members.map(({ user }) => (
                          <option key={user.id} value={user.id}>
                            {user.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-700">Tenggat</label>
                      <input
                        type="date"
                        required
                        min={
                          dueDate < todayDateInput() ? dueDate : todayDateInput()
                        }
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full rounded border p-2 text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-medium text-gray-700">Prioritas</label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as Priority)}
                        className="w-full rounded border p-2 text-sm"
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded bg-black px-4 py-1.5 text-sm text-white disabled:opacity-50"
                    >
                      {saving ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                  </div>
                </form>
              )}

              {/* Lampiran */}
              <div className="space-y-3 border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">
                    Lampiran ({task.attachments.length})
                  </h3>
                  <label className="cursor-pointer rounded border px-3 py-1 text-xs font-medium hover:bg-gray-50">
                    {uploading ? "Mengunggah..." : "+ Unggah File"}
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.docx"
                      disabled={uploading}
                      onChange={handleUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-xs text-gray-500">
                  Format yang diizinkan: PDF, PNG, JPG, DOCX (maks. 2 MB).
                </p>

                {task.attachments.length === 0 ? (
                  <p className="rounded border border-dashed p-4 text-center text-sm text-gray-500">
                    Belum ada lampiran pada task ini.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {task.attachments.map((att) => {
                      const canDeleteAtt =
                        projectAccess !== "member" ||
                        att.uploadedBy.id === currentUserId;
                      return (
                        <li
                          key={att.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{att.fileName}</p>
                            <p className="text-xs text-gray-500">
                              {formatFileSize(att.size)} · diunggah oleh{" "}
                              {att.uploadedBy.name} · {formatDate(att.createdAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={`/api/attachments/${att.id}`}
                              className="rounded border px-2.5 py-1 text-xs hover:bg-gray-50"
                            >
                              Unduh
                            </a>
                            {canDeleteAtt && (
                              <button
                                onClick={() =>
                                  handleDeleteAttachment(att.id, att.fileName)
                                }
                                className="rounded border border-red-300 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
