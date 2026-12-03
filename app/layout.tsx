import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";
import "./rush-theme.css";
import "./vendors.css";
export const metadata: Metadata = {
  title: "RushBox Admin",
  description: "RushBox operations portal",
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
