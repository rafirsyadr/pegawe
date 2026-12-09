import React, { useEffect } from 'react';
import {
  ClipboardCheck,
  FileBarChart2,
  History,
  Layers,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { AppTab } from './Navbar';

interface SidebarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  employeeCount: number;
  pendingLeaveCount: number;
}

interface NavItemConfig {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
  countHighlight?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  employeeCount,
  pendingLeaveCount,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const primaryItems: NavItemConfig[] = [
    { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    {
      id: 'attendance',
      label: 'Absensi & Cuti',
      icon: ClipboardCheck,
      count: pendingLeaveCount > 0 ? pendingLeaveCount : undefined,
      countHighlight: pendingLeaveCount > 0,
    },
    {
      id: 'employees',
      label: 'Data Karyawan',
      icon: Users,
      count: employeeCount > 0 ? employeeCount : undefined,
    },
    { id: 'reports', label: 'Laporan', icon: FileBarChart2 },
  ];

  const systemItems: NavItemConfig[] = [
    { id: 'settings', label: 'Pengaturan', icon: Settings },
    { id: 'audit', label: 'Log Aktivitas', icon: History },
  ];

  const renderNavButton = (
    item: NavItemConfig,
    isMobile: boolean,
    isTabRole: boolean
  ) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    const compact = !isMobile && collapsed;

    return (
      <button
        key={item.id}
        type="button"
        role={isTabRole ? 'tab' : undefined}
        aria-selected={isTabRole ? isActive : undefined}
        aria-current={!isTabRole && isActive ? 'page' : undefined}
        title={compact ? item.label : undefined}
        aria-label={item.label}
        onClick={() => {
          onTabChange(item.id);
          if (isMobile) onCloseMobile();
        }}
        className={`w-full min-h-[44px] flex items-center ${
          compact ? 'justify-center px-2' : 'justify-between px-3'
        } py-2.5 rounded-xl text-sm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
          isActive
            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-300 font-semibold'
            : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/70 font-medium'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon
            className={`w-[18px] h-[18px] shrink-0 ${
              isActive
                ? 'text-[#4F46E5] dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-300'
            }`}
          />
          {!compact && <span className="truncate">{item.label}</span>}
        </span>

        {!compact && item.count !== undefined && (
          <span
            className={`text-[13px] tabular-nums shrink-0 ml-2 ${
              item.countHighlight
                ? 'font-semibold text-amber-600 dark:text-amber-400'
                : isActive
                  ? 'text-[#4F46E5] dark:text-indigo-300 font-medium'
                  : 'text-slate-400 dark:text-slate-300 font-medium'
            }`}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Menu navigasi samping"
        className={`hidden lg:flex flex-col sticky top-0 h-screen shrink-0 bg-white dark:bg-[#111827] border-r border-[#E2E8F0] dark:border-slate-700 print:hidden ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div
          className={`h-16 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center shrink-0 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => onTabChange('dashboard')}
              className="flex items-center gap-2.5 text-left min-w-0"
            >
              <div className="w-8 h-8 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap">
                Pegawe
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Perluas menu samping' : 'Perkecil menu samping'}
            aria-label={collapsed ? 'Perluas menu samping' : 'Perkecil menu samping'}
            className="w-9 h-9 rounded-lg text-slate-500 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          <div className="space-y-1.5">
            {!collapsed && (
              <p className="px-3 pb-1 text-[13px] font-medium text-slate-500 dark:text-slate-300">
                Menu Utama
              </p>
            )}
            <nav
              role="tablist"
              aria-orientation="vertical"
              aria-label="Navigasi utama Pegawe"
              className="space-y-1"
            >
              {primaryItems.map((item) => renderNavButton(item, false, true))}
            </nav>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-1.5">
            {!collapsed && (
              <p className="px-3 pb-1 text-[13px] font-medium text-slate-500 dark:text-slate-300">
                Sistem
              </p>
            )}
            <nav aria-label="Navigasi sistem Pegawe" className="space-y-1">
              {systemItems.map((item) => renderNavButton(item, false, false))}
            </nav>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi Pegawe">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white dark:bg-[#111827] border-r border-[#E2E8F0] dark:border-slate-700 flex flex-col shadow-2xl">
            <div className="h-16 px-4 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onTabChange('dashboard');
                  onCloseMobile();
                }}
                className="flex items-center gap-2.5 text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-white">
                  Pegawe
                </span>
              </button>

              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup menu navigasi"
                className="w-9 h-9 rounded-lg text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
              <div className="space-y-1.5">
                <p className="px-3 pb-1 text-[13px] font-medium text-slate-500 dark:text-slate-300">
                  Menu Utama
                </p>
                <nav
                  role="tablist"
                  aria-orientation="vertical"
                  aria-label="Navigasi seluler Pegawe"
                  className="space-y-1"
                >
                  {primaryItems.map((item) => renderNavButton(item, true, true))}
                </nav>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-1.5">
                <p className="px-3 pb-1 text-[13px] font-medium text-slate-500 dark:text-slate-300">
                  Sistem
                </p>
                <nav aria-label="Navigasi sistem seluler" className="space-y-1">
                  {systemItems.map((item) => renderNavButton(item, true, false))}
                </nav>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
