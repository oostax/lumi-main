// Это серверный компонент (без директивы "use client")
import { BookingPageClient } from "@/components/booking-page-client";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

// This is a server component
export default async function BookingPage({
  searchParams,
}: {
  searchParams: { serviceId?: string } | Promise<{ serviceId?: string }>;
}) {
  // Get user session
  const session = await auth();
  
  // If not authenticated, redirect to login
  if (!session?.user) {
    redirect("/login");
  }
  
  // Check if user has a phone number
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { phone: true }
  });
  
  // If user doesn't have a phone number, redirect to phone entry
  if (!user?.phone) {
    redirect("/phone-entry?provider=google");
  }
  
  // Extract serviceId for client component after awaiting searchParams
  const resolvedParams = searchParams instanceof Promise ? await searchParams : searchParams;
  const serviceId = resolvedParams?.serviceId;
  
  // Pass the extracted params to the client component
  return <BookingPageClient serviceId={serviceId} />;
} 