export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type Priority = "LOW" | "MEDIUM" | "HIGH";
export type ProjectAccess = "admin" | "owner" | "member";

export type UserSummary = {
  id: string;
  name: string;
  email: string;
};

export type ProjectMemberItem = {
  joinedAt: string;
  user: UserSummary;
};

export type ProjectDetailData = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  owner: UserSummary;
  members: ProjectMemberItem[];
  access: ProjectAccess;
};

export type TaskItem = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  assignee: UserSummary | null;
  createdBy: { id: string; name: string };
  _count: { attachments: number };
};

export type AttachmentItem = {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedBy: { id: string; name: string };
};

export type TaskDetailData = Omit<TaskItem, "_count"> & {
  attachments: AttachmentItem[];
};

export const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  DONE: "Done",
};

export const NEXT_STATUS_INFO: Record<
  TaskStatus,
  { next: TaskStatus; buttonLabel: string } | null
> = {
  TODO: { next: "IN_PROGRESS", buttonLabel: "Mulai (In Progress)" },
  IN_PROGRESS: { next: "DONE", buttonLabel: "Selesaikan (Done)" },
  DONE: null,
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const PRIORITY_BADGE: Record<Priority, string> = {
  LOW: "bg-gray-100 text-gray-700",
  MEDIUM: "bg-amber-100 text-amber-800",
  HIGH: "bg-red-100 text-red-700",
};

export const STATUS_BADGE: Record<TaskStatus, string> = {
  TODO: "bg-gray-100 text-gray-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  DONE: "bg-green-100 text-green-800",
};

export function toLocalDateInput(dateStr: string): string {
  const d = new Date(dateStr);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayDateInput(): string {
  return toLocalDateInput(new Date().toISOString());
}

export function localDateInputToIso(dateInput: string): string {
  const [year, month, day] = dateInput.split("-").map(Number);
  return new Date(year, month - 1, day).toISOString();
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
