// @ts-nocheck - отключаем проверку типов для этого файла
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ProfileClient } from "@/components/profile-client";

export default async function ProfilePage() {
  const session = await auth();
  
  // Redirect to login if not authenticated
  if (!session?.user) {
    redirect("/login?callbackUrl=/profile");
  }
  
  // Ensure required properties exist on user
  const user = {
    ...session.user,
    id: session.user.id || "" // Ensure id is a string, even if empty
  };

  return <ProfileClient user={user as any} />;
} 