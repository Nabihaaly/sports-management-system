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

// Display headings: Bricolage Grotesque (variable weight)
const bricolage = localFont({
  variable: "--font-bricolage",
  display: "swap",
  src: [
    { path: "./fonts/bricolage-grotesque-latin-wght-normal.woff2", weight: "200 800", style: "normal" },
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
      className={`${bricolage.variable} ${dmSans.variable} h-full antialiased`}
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
              style: { borderRadius: 999, background: "#13203a", color: "#fff", fontSize: 14 },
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
