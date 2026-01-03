import { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Восстановление пароля",
  description: "Восстановление доступа к аккаунту",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
} 