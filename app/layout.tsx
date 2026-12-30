import type { Metadata, Viewport } from "next";
import { StoreProvider } from "@/lib/store";
import { Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Expense Tracker",
  description: "Monthly bills and investments at a glance.",
  appleWebApp: { capable: true, title: "Expenses" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f6fc9" };

// Applies the saved theme before first paint so there is no flash.
const theme = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
