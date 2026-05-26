import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VR Safety Training — ระบบจองคิวอบรม",
  description: "ระบบจองคิวอบรม VR Safety Training สำหรับพนักงาน",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body className="bg-steel-50 text-steel-900 antialiased">{children}</body>
    </html>
  );
}
