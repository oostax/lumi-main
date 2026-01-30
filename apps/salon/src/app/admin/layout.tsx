import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopNav } from "@/components/admin/admin-top-nav";
import { AIAssistantSidebar } from "@/components/admin/ai-assistant-sidebar";
import { viewport } from "../viewport";

export { viewport };

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  
  // Проверяем, авторизован ли пользователь и имеет ли роль ADMIN
  if (!session?.user || session.user.role !== "ADMIN") {
    redirect("/login?callbackUrl=/admin");
  }

  return (
    <div className="flex min-h-screen bg-background w-full max-w-[100vw] overflow-x-hidden">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0 w-full md:ml-[16rem] max-w-full">
        <AdminTopNav />
        <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 w-full max-w-full">
          <div className="w-full max-w-full p-3 sm:p-4 lg:p-6 box-border">
            {children}
          </div>
        </main>
      </div>
      <AIAssistantSidebar />
    </div>
  );
} 