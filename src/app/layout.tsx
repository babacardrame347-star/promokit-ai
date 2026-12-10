import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PROMOKIT AI — Votre studio marketing intelligent",
  description: "Créez des publicités, des publications sociales, des descriptions produit et des scripts vidéo avec PROMOKIT AI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
