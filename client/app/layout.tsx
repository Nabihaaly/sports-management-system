import type { Metadata } from "next";
import localFont from "next/font/local";
import "./global.css";
import { Toaster } from "react-hot-toast";
import { SportsProvider } from "@/Context/SportsContext";
import Navbar from "@/Components/Navbar";
import SiteFooter from "@/Components/SiteFooter";
import ChatWidget from "@/Components/ChatWidget";
import AuthModals from "@/Components/AuthModals";
import SplashScreen from "@/Components/SplashScreen";

// Fonts live in app/fonts (open-source, OFL licence), so the site never has to
// download them from Google while building or running.

// Rounded display headings
const baloo = localFont({
  variable: "--font-baloo",
  display: "swap",
  src: [
    { path: "./fonts/baloo-2-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/baloo-2-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/baloo-2-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/baloo-2-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/baloo-2-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
});

const dmSans = localFont({
  variable: "--font-dm-sans",
  display: "swap",
  src: [{ path: "./fonts/dm-sans-latin-wght-normal.woff2", weight: "100 1000", style: "normal" }],
});

export const metadata: Metadata = {
  title: "Khellu — your Khiladi No.1",
  description: "Khellu — your Khellu. Book any court, find a rival at your level, split the bill with friends.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${baloo.variable} ${dmSans.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Apply the saved theme before paint, so there is no light flash */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.dataset.theme='dark'}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <SplashScreen />
        <SportsProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              style: { borderRadius: 999, background: "#1a232e", color: "#fff", fontSize: 14 },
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
