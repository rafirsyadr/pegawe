import React, { useMemo, useState } from 'react';
import { History, Search, X } from 'lucide-react';
import type { AuditLogRecord } from '../types/employee';
import { formatIndonesianDateTime } from '../utils/employeeValidation';

interface ActivityLogPageProps {
  auditLogs: AuditLogRecord[];
}

const CATEGORY_META: Record<
  AuditLogRecord['category'],
  { label: string; className: string }
> = {
  attendance: {
    label: 'Absensi',
    className:
      'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  employee: {
    label: 'Karyawan',
    className:
      'bg-indigo-50 dark:bg-indigo-950/50 text-[#4F46E5] dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  },
  leave: {
    label: 'Cuti / Izin',
    className:
      'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  settings: {
    label: 'Pengaturan',
    className:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600',
  },
};

export const ActivityLogPage: React.FC<ActivityLogPageProps> = ({ auditLogs }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | AuditLogRecord['category']>('all');
  const [dateFilter, setDateFilter] = useState('');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (category !== 'all' && log.category !== category) return false;
      if (dateFilter && !log.timestamp.startsWith(dateFilter)) return false;
      if (
        q &&
        !log.actorLabel.toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [auditLogs, search, category, dateFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Log Aktivitas
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Riwayat perubahan data karyawan, pencatatan absensi, cuti, dan pengaturan oleh Admin HR.
          </p>
        </div>
        <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
          {filteredLogs.length} dari {auditLogs.length} catatan
        </span>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari aktivitas atau nama admin..."
              aria-label="Cari log aktivitas"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <select
            aria-label="Filter kategori log"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'all' | AuditLogRecord['category'])}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
          >
            <option value="all">Semua Kategori</option>
            <option value="attendance">Absensi</option>
            <option value="employee">Karyawan</option>
            <option value="leave">Cuti / Izin</option>
            <option value="settings">Pengaturan</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="Filter tanggal log"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                aria-label="Hapus filter tanggal"
                className="p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 text-slate-500 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Log List */}
      <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <History className="w-8 h-8 text-slate-400 dark:text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-[#0F172A] dark:text-white">
              Tidak ada log aktivitas yang sesuai
            </p>
            <p className="text-[13px] text-slate-600 dark:text-slate-300">
              Coba ubah kata kunci pencarian atau filter kategori/tanggal.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-slate-800/70 border-b border-[#E2E8F0] dark:border-slate-700 text-[13px] font-semibold text-slate-600 dark:text-slate-200">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Admin</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Aktivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/80 text-[13px]">
                {filteredLogs.map((log) => {
                  const meta = CATEGORY_META[log.category] ?? CATEGORY_META.attendance;
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                    >
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatIndonesianDateTime(log.timestamp)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-semibold text-[#0F172A] dark:text-white">
                        {log.actorLabel}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[13px] font-medium border ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200">
                        {log.action}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
