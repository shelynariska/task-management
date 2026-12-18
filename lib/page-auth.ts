import { redirect } from "next/navigation";
import { HttpError, requireUser, type SessionUser } from "@/lib/access";

export async function requirePageUser(): Promise<SessionUser> {
  try {
    return await requireUser();
  } catch (e) {
    if (e instanceof HttpError) redirect("/login");
    throw e;
  }
}

export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}
