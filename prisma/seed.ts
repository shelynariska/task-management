import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "../app/generated/prisma/client";

const prisma = new PrismaClient();

// Tanggal relatif terhadap hari ini (jam 00:00)
function daysFromNow(n: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

async function seedUser(data: {
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  password: string;
}) {
  const user = await prisma.user.upsert({
    where: { email: data.email },
    update: { name: data.name, role: data.role, emailVerified: true },
    create: {
      id: randomUUID(),
      name: data.name,
      email: data.email,
      role: data.role,
      emailVerified: true,
    },
  });

  // Password di-hash dengan argon2 (sama seperti konfigurasi Better Auth)
  const passwordHash = await hash(data.password);

  const account = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });

  if (account) {
    await prisma.account.update({
      where: { id: account.id },
      data: { password: passwordHash },
    });
  } else {
    await prisma.account.create({
      data: {
        id: randomUUID(),
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: passwordHash,
      },
    });
  }

  return user;
}

async function addMember(projectId: string, userId: string) {
  await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId, userId } },
    update: {},
    create: { projectId, userId },
  });
}

async function main() {
  // ───── Users ─────
  const admin = await seedUser({
    name: "Admin Demo",
    email: "admin@example.com",
    role: "ADMIN",
    password: "Admin123!",
  });
  const member1 = await seedUser({
    name: "Member Satu",
    email: "member1@example.com",
    role: "MEMBER",
    password: "Member123!",
  });
  const member2 = await seedUser({
    name: "Member Dua",
    email: "member2@example.com",
    role: "MEMBER",
    password: "Member123!",
  });

  // ───── Project A: owner member1, anggota member1 + member2 ─────
  const projectA = await prisma.project.upsert({
    where: { id: "seed-project-website" },
    update: {},
    create: {
      id: "seed-project-website",
      name: "Website Redesign",
      description: "Perancangan ulang website perusahaan.",
      ownerId: member1.id,
    },
  });
  await addMember(projectA.id, member1.id);
  await addMember(projectA.id, member2.id);

  // ───── Project B: owner member2, tanpa anggota lain ─────
  // (member1 tidak bisa melihat project ini, untuk demo pembatasan akses)
  const projectB = await prisma.project.upsert({
    where: { id: "seed-project-mobile" },
    update: {},
    create: {
      id: "seed-project-mobile",
      name: "Mobile App Launch",
      description: "Persiapan peluncuran aplikasi mobile.",
      ownerId: member2.id,
    },
  });
  await addMember(projectB.id, member2.id);

  // ───── Tasks (tiap status terisi) ─────
  const tasks = [
    // Project A
    { id: "seed-task-1", projectId: projectA.id, title: "Susun wireframe halaman utama", description: "Buat wireframe untuk landing page dan halaman produk.", status: "TODO", priority: "HIGH", dueDate: daysFromNow(5), assigneeId: member2.id, createdById: member1.id },
    { id: "seed-task-2", projectId: projectA.id, title: "Riset kompetitor", description: "Bandingkan fitur dan tampilan tiga kompetitor utama.", status: "TODO", priority: "MEDIUM", dueDate: daysFromNow(7), assigneeId: member1.id, createdById: member1.id },
    { id: "seed-task-3", projectId: projectA.id, title: "Desain komponen UI", description: "Siapkan tombol, form, dan kartu di design system.", status: "IN_PROGRESS", priority: "HIGH", dueDate: daysFromNow(3), assigneeId: member2.id, createdById: member1.id },
    { id: "seed-task-4", projectId: projectA.id, title: "Setup repository frontend", description: "Inisialisasi repo, linting, dan CI sederhana.", status: "IN_PROGRESS", priority: "LOW", dueDate: daysFromNow(2), assigneeId: member1.id, createdById: member1.id },
    { id: "seed-task-5", projectId: projectA.id, title: "Kumpulkan kebutuhan klien", description: "Wawancara klien dan catat kebutuhan utama.", status: "DONE", priority: "MEDIUM", dueDate: daysFromNow(-2), assigneeId: member1.id, createdById: member1.id },
    // Project B
    { id: "seed-task-6", projectId: projectB.id, title: "Tentukan fitur MVP", description: "Pilih fitur minimum yang wajib ada saat rilis.", status: "TODO", priority: "HIGH", dueDate: daysFromNow(4), assigneeId: member2.id, createdById: member2.id },
    { id: "seed-task-7", projectId: projectB.id, title: "Buat prototype onboarding", description: "Prototype alur pendaftaran pengguna baru.", status: "IN_PROGRESS", priority: "MEDIUM", dueDate: daysFromNow(6), assigneeId: member2.id, createdById: member2.id },
    { id: "seed-task-8", projectId: projectB.id, title: "Survei pengguna awal", description: "Kumpulkan masukan dari 10 calon pengguna.", status: "DONE", priority: "LOW", dueDate: daysFromNow(-1), assigneeId: member2.id, createdById: member2.id },
  ] as const;

  for (const t of tasks) {
    await prisma.task.upsert({
      where: { id: t.id },
      update: {},
      create: { ...t },
    });
  }

  console.log("Seeding selesai.");
  console.log(`Admin: ${admin.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });