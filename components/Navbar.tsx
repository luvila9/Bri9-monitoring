"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';

interface NavbarProps {
  activeMenu: 'home' | 'analytics' | 'agenda' | 'history' | 'settings';
}

// Menyimpan posisi tab sebelumnya agar pill tetap meluncur meski Navbar remount antar halaman
let lastNavIndex = 0;

const navItems: {
  id: NavbarProps['activeMenu'];
  href: string;
  label: string;
  icon: (active: boolean) => React.ReactNode;
}[] = [
  {
    id: 'home',
    href: '/',
    label: 'Home',
    icon: (active) => (
      <svg
        className="w-[21px] h-[21px]"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={active ? 1.8 : 1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 10.6L11.2 4.1a1.25 1.25 0 011.6 0l7.7 6.5" />
        <path d="M5.5 9.5V19a1.8 1.8 0 001.8 1.8h9.4a1.8 1.8 0 001.8-1.8V9.5" />
      </svg>
    ),
  },
  {
    id: 'analytics',
    href: '/analytics',
    label: 'Stats',
    icon: (active) => (
      <svg
        className="w-[21px] h-[21px]"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={active ? 1.8 : 1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4" y="13" width="3.8" height="7" rx="1.4" />
        <rect x="10.1" y="5" width="3.8" height="15" rx="1.4" />
        <rect x="16.2" y="9.5" width="3.8" height="10.5" rx="1.4" />
      </svg>
    ),
  },
  {
    id: 'agenda',
    href: '/agenda',
    label: 'Agenda',
    icon: (active) => (
      <svg
        className="w-[21px] h-[21px]"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={active ? 1.8 : 1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
        <path d="M8 3.2v3.2M16 3.2v3.2" />
        <path
          d="M9.2 13.4l2 2 3.8-4"
          stroke={active ? '#0d1117' : 'currentColor'}
          strokeWidth={2.1}
          fill="none"
        />
      </svg>
    ),
  },
  {
    id: 'history',
    href: '/history',
    label: 'History',
    icon: (active) => (
      <svg
        className="w-[21px] h-[21px]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={active ? 2.3 : 1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 4v14m0 0l-3-3m3 3l3-3" />
        <path d="M17 20V6m0 0l-3 3m3-3l3 3" />
      </svg>
    ),
  },
  {
    id: 'settings',
    href: '/settings',
    label: 'Settings',
    icon: (active) => (
      <svg
        className="w-[21px] h-[21px]"
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={active ? 1.7 : 1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="3" fill={active ? '#0d1117' : 'none'} />
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33h.01a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v.01a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
      </svg>
    ),
  },
];

export default function Navbar({ activeMenu }: NavbarProps) {
  const targetIndex = Math.max(
    0,
    navItems.findIndex((item) => item.id === activeMenu)
  );

  // Mulai dari tab sebelumnya, lalu luncurkan ke tab target
  const [pillIndex, setPillIndex] = useState(lastNavIndex);
  const [isGliding, setIsGliding] = useState(false);

  useEffect(() => {
    if (pillIndex !== targetIndex) {
      setIsGliding(true);
      const raf = requestAnimationFrame(() => {
        setPillIndex(targetIndex);
        lastNavIndex = targetIndex;
      });
      const timer = setTimeout(() => setIsGliding(false), 420);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      };
    } else {
      lastNavIndex = targetIndex;
    }
  }, [targetIndex]);

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 w-[92%] max-w-[390px] z-50"
    >
      <div className="relative rounded-full bg-[#16161a]/75 backdrop-blur-2xl backdrop-saturate-150 border border-white/[0.15] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_20px_50px_rgba(0,0,0,0.68)] p-1.5 overflow-hidden">
        {/* Pantulan kaca atas */}
        <div className="pointer-events-none absolute top-0 inset-x-10 h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />

        {/* Liquid Glass Sliding Pill */}
        <div
          className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-12px)/5)] transition-transform duration-[440ms] ease-[cubic-bezier(0.34,1.38,0.64,1)]"
          style={{ transform: `translateX(${pillIndex * 100}%)` }}
        >
          <div
            className={`w-full h-full rounded-full bg-white/[0.14] border border-white/[0.16] shadow-[inset_0_1px_1px_rgba(255,255,255,0.3),0_4px_16px_rgba(56,152,255,0.18)] transition-transform duration-300 ${
              isGliding ? 'scale-x-110 scale-y-95 bg-white/[0.18]' : 'scale-100'
            }`}
          />
        </div>

        <div className="relative z-10 grid grid-cols-5 items-center">
          {navItems.map((item, idx) => {
            const isActive = activeMenu === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => {
                  setIsGliding(true);
                  setPillIndex(idx);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-full transition-all duration-200 active:scale-[0.86] ${
                  isActive
                    ? 'text-[#3898FF]'
                    : 'text-white/50 hover:text-white/85'
                }`}
              >
                <span
                  key={`${item.id}-${isActive ? 'on' : 'off'}`}
                  className={isActive ? 'ios-icon-pop' : 'transition-transform duration-200'}
                >
                  {item.icon(isActive)}
                </span>
                <span
                  className={`text-[10px] leading-none tracking-tight transition-all duration-200 ${
                    isActive
                      ? 'font-semibold text-[#5EB0FF] translate-y-0 opacity-100'
                      : 'font-medium text-white/45 opacity-80'
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}