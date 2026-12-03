import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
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

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
        <Toaster
          theme="dark"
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
