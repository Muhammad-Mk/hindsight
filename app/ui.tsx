"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

export function Aurora({ dim = false }: { dim?: boolean }) {
  return (
    <div className={`aurora ${dim ? "dim" : ""}`} aria-hidden>
      <div className="stars" />
    </div>
  );
}

// Card that tilts toward the pointer, with a soft glare.
export function Tilt({ children, className = "", max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  function move(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const s = e.currentTarget.style;
    s.setProperty("--rx", `${(0.5 - y) * max}deg`);
    s.setProperty("--ry", `${(x - 0.5) * max}deg`);
    s.setProperty("--mx", `${x * 100}%`);
    s.setProperty("--my", `${y * 100}%`);
  }
  function leave(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  }
  return (
    <div className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </div>
  );
}

export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <div className={`reveal ${className}`} style={{ "--d": `${delay}s` } as CSSProperties}>
      {children}
    </div>
  );
}

const TOMBS = [
  { name: "Webvan", years: "1996 – 2001", x: "-220px", z: "-160px" },
  { name: "Quibi", years: "2018 – 2020", x: "-110px", z: "40px" },
  { name: "Juicero", years: "2013 – 2017", x: "0px", z: "-60px" },
  { name: "Pets.com", years: "1998 – 2000", x: "110px", z: "70px" },
  { name: "Homejoy", years: "2012 – 2015", x: "220px", z: "-140px" },
];

export function Graveyard() {
  return (
    <div className="graveyard" aria-hidden>
      <div className="moon" />
      <div className="scene">
        <div className="floor" />
        {TOMBS.map((t, i) => (
          <div key={t.name} className="tomb" style={{ "--x": t.x, "--z": t.z, "--d": `${i * -1.1}s` } as CSSProperties}>
            <span className="tomb-name">{t.name}</span>
            <span className="tomb-years">{t.years}</span>
            <span className="tomb-rip">R.I.P.</span>
          </div>
        ))}
      </div>
      <div className="fog" />
    </div>
  );
}

const STAGES = [
  "Searching the web for everyone who tried it",
  "Opening the graveyard",
  "Digging up their old websites and prices",
  "Studying today's winners",
  "Writing your pre-mortem",
];

// Timed stages: the real pipeline takes about a minute and doesn't stream progress.
export function Loader() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((n) => Math.min(n + 1, STAGES.length - 1)), 12000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="glass p-5" role="status" aria-live="polite">
      <ul className="space-y-3">
        {STAGES.map((s, i) => (
          <li key={s} className={`flex items-center gap-3 text-sm transition-opacity ${i > step ? "opacity-35" : ""}`}>
            {i < step ? (
              <Check />
            ) : (
              <span className={`size-2.5 rounded-full ${i === step ? "pulse-dot bg-teal" : "bg-white/20"} mx-[3px]`} />
            )}
            <span className={i === step ? "text-ink" : "text-muted"}>{s}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="progress h-full rounded-full bg-gradient-to-r from-teal to-violet" />
      </div>
      <p className="mt-3 text-xs text-muted">Usually takes about a minute.</p>
    </div>
  );
}

export function Check({ className = "text-teal" }: { className?: string }) {
  return (
    <svg className={`size-4 shrink-0 ${className}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-ink">
      <span className="grid size-8 place-items-center rounded-[10px_10px_4px_4px] bg-gradient-to-b from-[#4a5570] to-[#151a27] shadow-[inset_0_1px_0_rgba(160,255,225,.5)]">
        <span className="font-serif text-sm text-teal">H</span>
      </span>
      <span className="font-serif text-2xl tracking-tight">Hindsight</span>
    </Link>
  );
}
