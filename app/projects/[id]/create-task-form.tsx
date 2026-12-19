"use client";

import { useState } from "react";
import {
  localDateInputToIso,
  todayDateInput,
  type Priority,
  type ProjectMemberItem,
} from "./types";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

export default function CreateTaskForm({
  projectId,
  members,
  onCreated,
  onCancel,
}: {
  projectId: string;
  members: ProjectMemberItem[];
  onCreated: (warning?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState(members[0]?.user.id ?? "");
  const [dueDate, setDueDate] = useState(todayDateInput());
  const [priority, setPriority] = useState<Priority>("MEDIUM");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (file && file.size > MAX_FILE_SIZE) {
      setError("Ukuran file maksimal 2 MB");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          assigneeId,
          dueDate: localDateInputToIso(dueDate),
          priority,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.details?.[0]?.message ?? data.error ?? "Gagal membuat task");
        return;
      }

      let uploadWarning: string | undefined;
      if (file) {
        const formData = new FormData();
        formData.append("file", file);
        const upRes = await fetch(`/api/tasks/${data.id}/attachments`, {
          method: "POST",
          body: formData,
        });
        if (!upRes.ok) {
          const upData = await upRes.json().catch(() => ({}));
          uploadWarning = `Task "${data.title}" berhasil dibuat, tetapi lampiran gagal diunggah: ${
            upData.error ?? "Kesalahan upload"
          }`;
        }
      }

      await onCreated(uploadWarning);
    } catch {
      setError("Gagal terhubung ke server");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-lg border bg-white p-4 text-gray-900"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Tambah Task Baru</h2>
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-gray-500 hover:underline"
        >
          Tutup
        </button>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-gray-700">Judul Task *</label>
        <input
          required
          minLength={3}
          maxLength={150}
          placeholder="Contoh: Desain halaman login"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded border p-2 text-sm"
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-gray-700">Deskripsi *</label>
        <textarea
          required
          maxLength={2000}
          rows={3}
          placeholder="Jelaskan detail pekerjaan yang perlu dilakukan..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded border p-2 text-sm"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-700">Assignee *</label>
          <select
            required
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            className="w-full rounded border p-2 text-sm"
          >
            {members.map(({ user }) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-700">Tenggat (Due Date) *</label>
          <input
            type="date"
            required
            min={todayDateInput()}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded border p-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-700">Prioritas *</label>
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

      <div className="space-y-1">
        <label className="text-xs font-medium text-gray-700">
          Lampiran (Opsional — PDF, PNG, JPG, DOCX maks. 2 MB)
        </label>
        <input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.docx"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="w-full rounded border p-1.5 text-sm"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving || members.length === 0}
          className="rounded bg-black px-4 py-1.5 text-sm text-white disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan Task"}
        </button>
      </div>
    </form>
  );
}
