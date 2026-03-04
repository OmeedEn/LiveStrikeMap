"use client";

import { ReactNode, useEffect, useState } from "react";

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
  eventCount?: number;
}

export default function Sidebar({
  isOpen,
  onToggle,
  children,
  eventCount = 0,
}: SidebarProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const sidebarWidth = isMobile ? "100vw" : "380px";

  return (
    <>
      {/* Toggle button -- positioned at the left edge of sidebar */}
      <button
        onClick={onToggle}
        className="fixed top-1/2 z-40 flex h-10 w-5 -translate-y-1/2 items-center justify-center rounded-l border border-r-0 border-tactical-green/20 bg-tactical-bg-card/95 backdrop-blur-sm transition-all duration-300"
        style={{
          right: isOpen ? sidebarWidth : "0px",
        }}
        aria-label={isOpen ? "Close sidebar" : "Open sidebar"}
      >
        <svg
          className={`h-3 w-3 text-tactical-green transition-transform duration-300 ${
            isOpen ? "rotate-0" : "rotate-180"
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {/* Sidebar panel */}
      <aside
        className="fixed bottom-14 right-0 top-12 z-30 flex flex-col border-l border-tactical-green/20 bg-tactical-bg/95 backdrop-blur-sm transition-transform duration-300 ease-in-out"
        style={{
          width: sidebarWidth,
          transform: isOpen ? "translateX(0)" : "translateX(100%)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-tactical-green/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tactical-green opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-tactical-green" />
            </span>
            <h2 className="font-orbitron text-xs font-semibold tracking-widest text-tactical-green">
              LIVE FEED
            </h2>
          </div>
          <span className="rounded bg-tactical-green/10 px-2 py-0.5 font-jetbrains text-[10px] font-medium text-tactical-green">
            {eventCount}
          </span>
        </div>

        {/* Content area -- children manage their own scroll */}
        <div className="flex-1 overflow-hidden">{children}</div>
      </aside>
    </>
  );
}
