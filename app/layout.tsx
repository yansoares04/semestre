import "./formulas.css";
import "./globals.css";

export const metadata = { title: "Semestre | Organização de estudos" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
