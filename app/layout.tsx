import "./formulas.css";
import "./globals.css";

export const metadata = {
  manifest: "./manifest.webmanifest",
  icons: { apple: "./semestre-192.png" },
  title: "Semestre | Organização de estudos",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        {process.env.NODE_ENV === "production" && (
          <script
            dangerouslySetInnerHTML={{
              __html:
                "if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});",
            }}
          />
        )}
      </body>
    </html>
  );
}
