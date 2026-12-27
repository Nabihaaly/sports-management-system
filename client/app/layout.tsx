import type { Metadata } from "next";
import localFont from "next/font/local";
import "./global.css";
import { Toaster } from "react-hot-toast";
import { SportsProvider } from "@/Context/SportsContext";
import Navbar from "@/Components/Navbar";
import SiteFooter from "@/Components/SiteFooter";
import ChatWidget from "@/Components/ChatWidget";
import AuthModals from "@/Components/AuthModals";

// Fonts live in app/fonts (open-source, OFL licence), so the site never has to
// download them from Google while building or running.

// Variable Archivo with the width axis → condensed display headings (font-stretch in CSS)
const archivo = localFont({
  variable: "--font-archivo",
  display: "swap",
  src: [
    { path: "./fonts/archivo-latin-wdth-normal.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/archivo-latin-wdth-italic.woff2", weight: "100 900", style: "italic" },
  ],
  // tells the browser this file supports widths 62%–125% (needed for font-stretch)
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

const dmSans = localFont({
  variable: "--font-dm-sans",
  display: "swap",
  src: [{ path: "./fonts/dm-sans-latin-wght-normal.woff2", weight: "100 1000", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Khiladi No.1",
  description: "Book any court. Find a rival at your level. Walk the court in 3D before you show up.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${dmSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <SportsProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              style: { borderRadius: 999, background: "#0f1a16", color: "#fff", fontSize: 14 },
            }}
          />
          <Navbar />
          <div className="flex-1">{children}</div>
          <SiteFooter />
          <AuthModals />
          <ChatWidget />
        </SportsProvider>
      </body>
    </html>
  );
}
