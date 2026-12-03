import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Providers } from "./providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Runs before first paint so the page never flashes the wrong theme: saved choice, else the OS setting.
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export const metadata: Metadata = {
  title: "Hindsight",
  description: "See who died trying your startup idea, who won, and how to do better.",
};

function ToastIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const SPECKS = [6, 14, 23, 31, 42, 55, 63, 71, 82, 91];

// Animated backdrop shared by every page (styles in globals.css).
function Scene() {
  return (
    <div className="scene" aria-hidden>
      <div className="scene-glow" />
      <div className="orbit o1">
        <i />
      </div>
      <div className="orbit o2">
        <i />
      </div>
      <div className="scene-floor" />
      {SPECKS.map((x, i) => (
        <span key={x} className="speck" style={{ "--x": `${x}%`, "--d": `${(i * 1.7) % 14}s` } as React.CSSProperties} />
      ))}
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Scene />
        <Providers>{children}</Providers>
        <Toaster
          position="bottom-right"
          offset={24}
          duration={6000}
          icons={{
            success: <ToastIcon d="M5 10.5l3.2 3.2L15 7" />,
            error: <ToastIcon d="M7 7l6 6M13 7l-6 6" />,
            info: <ToastIcon d="M10 9v5M10 6.5v.01" />,
            loading: <span className="toast-spinner" />,
          }}
          toastOptions={{
            unstyled: true,
            classNames: {
              toast: "toast",
              title: "text-[14px] font-medium leading-5 text-ink",
              description: "mt-0.5 text-[13px] leading-5 text-muted",
              icon: "toast-icon",
            },
          }}
        />
      </body>
    </html>
  );
}
