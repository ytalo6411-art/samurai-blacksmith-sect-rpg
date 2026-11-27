import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/pixelify-sans/400.css";
import "@fontsource/pixelify-sans/700.css";
import "@fontsource/dotgothic16/400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tetsu no Michi — Ferreiro e Mestre de Samurais",
  description: "RPG de forja, seita marcial e conquista em pixel art, ambientado no Japão feudal de fantasia.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
