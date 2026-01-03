// @ts-nocheck - отключаем проверку типов для этого файла
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = 'force-dynamic';

export const metadata = {
  title: "Protected Page",
  description: "This page is only accessible to verified users",
};

export default async function ProtectedPage() {
  // Get the session using standard NextAuth auth helper
  const session = await auth();

  // If not authenticated, redirect to login
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-2xl font-bold mb-4">Protected Content</h1>
      <p className="mb-2">Welcome, {session.user.name || "Verified User"}!</p>
      <p>This page is only accessible to authenticated users.</p>
    </div>
  );
} 