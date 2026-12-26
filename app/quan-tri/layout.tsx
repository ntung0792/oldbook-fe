import type { Metadata } from "next";

export const metadata: Metadata = { title: "Quản trị", robots: { index: false } };

export default function AdminArea({ children }: { children: React.ReactNode }) {
  return children;
}
