import { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Stylists",
  description: "Stylists страница",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}