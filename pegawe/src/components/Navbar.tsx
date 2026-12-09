import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ChevronDown,
  History,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { formatIndonesianDate, getTodayIsoDate } from '../utils/employeeValidation';

export type AppTab =
  | 'dashboard'
  | 'attendance'
  | 'employees'
  | 'reports'
  | 'settings'
  | 'audit';

interface NavbarProps {
  activeTab: AppTab;
  onOpenMobileNav: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  user: User | null;
  onOpenSettings: () => void;
  onOpenAuditLog: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const TAB_LABELS: Record<AppTab, string> = {
  dashboard: 'Ringkasan',
  attendance: 'Absensi & Cuti',
  employees: 'Data Karyawan',
  reports: 'Laporan',
  settings: 'Pengaturan',
  audit: 'Log Aktivitas',
};

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onOpenMobileNav,
  isDark,
  onToggleTheme,
  user,
  onOpenSettings,
  onOpenAuditLog,
  onOpenAuth,
  onSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen]);

  const displayName = user
    ? user.displayName || user.email?.split('@')[0] || 'Admin HR'
    : 'Admin HR';

  const initials = displayName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const currentLabel = TAB_LABELS[activeTab] || 'Ringkasan';
  const todayFormatted = formatIndonesianDate(getTodayIsoDate());

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-[#E2E8F0] dark:border-slate-700 print:hidden">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Left: Mobile Drawer Trigger + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Buka menu navigasi"
            className="lg:hidden w-10 h-10 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex lg:hidden items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <span className="font-display text-base font-bold text-[#0F172A] dark:text-white truncate">
              {currentLabel}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[13px] text-slate-600 dark:text-slate-300 min-w-0">
            <span>Pegawe</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#0F172A] dark:text-white truncate">
              {currentLabel}
            </span>
            <span aria-hidden="true" className="mx-1 text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="whitespace-nowrap">{todayFormatted}</span>
          </div>
        </div>

        {/* Right: Quick Theme Toggle + Masuk Admin or Logged-in Admin Avatar Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            className="w-10 h-10 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-200 flex items-center justify-center shrink-0"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>

          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-10 inline-flex items-center gap-2 px-3.5 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Masuk Admin</span>
            </button>
          ) : (
            <div className="relative shrink-0" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu Admin HR dan pengaturan"
                className="h-10 inline-flex items-center gap-2.5 pl-2 pr-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <div className="w-7 h-7 rounded-lg bg-[#4F46E5] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <span className="sm:hidden text-[13px] font-semibold text-[#0F172A] dark:text-white">
                  Admin
                </span>
                <div className="hidden sm:flex flex-col items-start text-left leading-tight">
                  <span className="text-[13px] font-semibold text-[#0F172A] dark:text-white max-w-[160px] truncate">
                    {displayName}
                  </span>
                  <span className="text-[13px] text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                    {user.email}
                  </span>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-xl py-2 z-40"
                >
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-700 space-y-0.5">
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                      {displayName}
                    </p>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300 truncate">
                      {user.email}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={onToggleTheme}
                    className="w-full px-4 py-2.5 text-left text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      {isDark ? (
                        <Sun className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Moon className="w-4 h-4 text-slate-500" />
                      )}
                      <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
                    </span>
                    <span className="text-[13px] text-slate-500 dark:text-slate-300">
                      {isDark ? 'Aktif: Gelap' : 'Aktif: Terang'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full px-4 py-2.5 text-left text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <Settings className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                    <span>Pengaturan</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuditLog();
                    }}
                    className="w-full px-4 py-2.5 text-left text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <History className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                    <span>Log Aktivitas</span>
                  </button>

                  <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-700">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full px-4 py-2.5 text-left text-[13px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
