import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Legendas PT Multi-fontes — Addon Stremio & Nuvio",
  description: "Addon de legendas em português (PT-PT / PT-BR) para Stremio e Nuvio.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
