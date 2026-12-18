import { z } from "zod";

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

// ───── Project ─────
export const createProjectSchema = z.object({
  name: z.string().trim().min(3, "Nama minimal 3 karakter").max(100),
  description: z.string().trim().max(500).optional(),
});

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
});

// ───── Task ─────
export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

const dueDateSchema = z.coerce
  .date()
  .refine((d) => d >= startOfToday(), {
    message: "Tanggal tenggat tidak boleh sebelum hari ini",
  });

export const createTaskSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(150),
  description: z.string().trim().min(1, "Deskripsi wajib diisi").max(2000),
  assigneeId: z.string().min(1, "Assignee wajib dipilih"),
  dueDate: dueDateSchema,
  priority: z.enum(PRIORITIES),
});

// ───── Workflow status: hanya maju satu langkah ─────
const NEXT_STATUS: Record<TaskStatus, TaskStatus | null> = {
  TODO: "IN_PROGRESS",
  IN_PROGRESS: "DONE",
  DONE: null,
};

export function isValidTransition(from: TaskStatus, to: TaskStatus) {
  return NEXT_STATUS[from] === to;
}

export const changeStatusSchema = z.object({
  status: z.enum(TASK_STATUSES),
});

// Update task: semua field opsional, minimal satu harus ada.
// Aturan "tidak boleh sebelum hari ini" untuk dueDate dicek di route,
// hanya jika tanggalnya memang diubah.
export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(3, "Judul minimal 3 karakter").max(150),
    description: z.string().trim().min(1, "Deskripsi wajib diisi").max(2000),
    assigneeId: z.string().min(1, "Assignee wajib dipilih"),
    dueDate: z.coerce.date(),
    priority: z.enum(PRIORITIES),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: "Minimal satu field harus diisi",
  });

// Query string untuk search dan filter: ?status=TODO&assigneeId=...&q=kata
export const taskQuerySchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  assigneeId: z.string().min(1).optional(),
  q: z.string().trim().max(100).optional(),
});

export const updateRoleSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"]),
});
