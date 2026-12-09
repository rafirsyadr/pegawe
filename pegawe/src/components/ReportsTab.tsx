import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Download, FileBarChart2, Printer } from 'lucide-react';
import type {
  AttendanceLogRecord,
  EmployeeRecord,
  HRSettings,
  LeaveRequestRecord,
} from '../types/employee';
import { computeMonthlyAttendanceReport } from '../utils/analytics';
import {
  EXPORT_FORMAT_OPTIONS,
  exportMonthlyReportByFormat,
  type ExportFormat,
} from '../utils/documentExportImport';
import {
  formatIndonesianMonthYear,
  getCurrentMonthIso,
} from '../utils/employeeValidation';

interface ReportsTabProps {
  employees: EmployeeRecord[];
  attendanceLogs: AttendanceLogRecord[];
  leaveRequests: LeaveRequestRecord[];
  hrSettings: HRSettings;
  onSelectEmployeeDetail: (emp: EmployeeRecord) => void;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  employees,
  attendanceLogs,
  leaveRequests,
  hrSettings,
  onSelectEmployeeDetail,
  onNotify,
}) => {
  const [monthIso, setMonthIso] = useState<string>(() => getCurrentMonthIso());
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [exportMenuOpen]);

  const branchOptions = useMemo(() => {
    const set = new Set<string>(hrSettings.branches);
    for (const emp of employees) {
      if (emp.City) set.add(emp.City);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [employees, hrSettings.branches]);

  const departmentOptions = useMemo(() => {
    const set = new Set<string>(hrSettings.departments);
    for (const emp of employees) {
      if (emp.department) set.add(emp.department);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [employees, hrSettings.departments]);

  const reportRows = useMemo(
    () =>
      computeMonthlyAttendanceReport(
        employees,
        attendanceLogs,
        leaveRequests,
        hrSettings,
        monthIso,
        {
          city: cityFilter,
          department: departmentFilter,
        }
      ),
    [employees, attendanceLogs, leaveRequests, hrSettings, monthIso, cityFilter, departmentFilter]
  );

  const totals = useMemo(() => {
    let hadir = 0;
    let terlambat = 0;
    let sakit = 0;
    let izin = 0;
    let cuti = 0;
    let alpa = 0;
    let rateSum = 0;
    for (const row of reportRows) {
      hadir += row.hadir;
      terlambat += row.terlambat;
      sakit += row.sakit;
      izin += row.izin;
      cuti += row.cuti;
      alpa += row.alpa;
      rateSum += row.attendanceRate;
    }
    const avgRate = reportRows.length > 0 ? Math.round(rateSum / reportRows.length) : 0;
    return { hadir, terlambat, sakit, izin, cuti, alpa, avgRate };
  }, [reportRows]);

  const handleExport = async (format: ExportFormat) => {
    setExportMenuOpen(false);
    setExporting(true);
    try {
      const filename = await exportMonthlyReportByFormat({
        rows: reportRows,
        monthIso,
        cityFilter,
        departmentFilter,
        totals,
        format,
      });
      onNotify?.('success', `Laporan berhasil diekspor ke ${filename}.`);
    } catch (err) {
      onNotify?.(
        'error',
        err instanceof Error ? err.message : 'Gagal mengekspor laporan.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const rateClass = (rate: number) => {
    if (rate >= 90) {
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (rate >= 75) {
      return 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
    }
    return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Laporan Kehadiran Bulanan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Rekap absensi periode {formatIndonesianMonthYear(monthIso)} per karyawan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              disabled={reportRows.length === 0 || exporting}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-sm font-medium disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{exporting ? 'Menyiapkan...' : 'Ekspor Laporan'}</span>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-64 bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-40"
              >
                <div className="px-3.5 py-1.5 text-[12px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  Pilih Format Ekspor
                </div>
                {EXPORT_FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleExport(opt.id)}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex flex-col"
                  >
                    <span className="text-[13px] font-medium text-[#0F172A] dark:text-slate-100">
                      {opt.label}
                    </span>
                    <span className="text-[12px] text-slate-500 dark:text-slate-400">
                      {opt.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={reportRows.length === 0}
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div>
          <label
            htmlFor="report-month"
            className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Bulan Laporan
          </label>
          <input
            id="report-month"
            type="month"
            value={monthIso}
            onChange={(e) => e.target.value && setMonthIso(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="report-city"
            className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Cabang Kantor
          </label>
          <select
            id="report-city"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
          >
            <option value="all">Semua Cabang</option>
            {branchOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="report-dept"
            className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Departemen
          </label>
          <select
            id="report-dept"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
          >
            <option value="all">Semua Departemen</option>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Print Meta Banner */}
      <div className="hidden print:block border-b border-slate-300 pb-3 text-[13px] text-slate-700">
        Periode: <strong>{formatIndonesianMonthYear(monthIso)}</strong> · Cabang:{' '}
        <strong>{cityFilter === 'all' ? 'Semua' : cityFilter}</strong> · Departemen:{' '}
        <strong>{departmentFilter === 'all' ? 'Semua' : departmentFilter}</strong>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Karyawan', val: reportRows.length },
          { label: 'Total Hadir', val: totals.hadir },
          { label: 'Terlambat', val: totals.terlambat },
          { label: 'Sakit', val: totals.sakit },
          { label: 'Izin', val: totals.izin },
          { label: 'Cuti', val: totals.cuti },
          { label: 'Rata % Hadir', val: `${totals.avgRate}%` },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-4"
          >
            <p className="text-[13px] text-slate-600 dark:text-slate-300">{item.label}</p>
            <p className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums mt-1">
              {item.val}
            </p>
          </div>
        ))}
      </section>

      {/* Report Table */}
      <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl overflow-hidden">
        {reportRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileBarChart2 className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Tidak ada data karyawan untuk filter laporan ini
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3.5 px-3 whitespace-nowrap">ID</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Nama Karyawan</th>
                  <th className="py-3.5 px-3 whitespace-nowrap">Cabang · Departemen</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">Hari Kerja</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">Hadir</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">Terlambat</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">Sakit</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">Izin</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">Cuti</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">Alpa</th>
                  <th className="py-3.5 px-3 text-right whitespace-nowrap">% Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/80 text-[13px]">
                {reportRows.map((row) => (
                  <tr
                    key={row.employee.id}
                    onClick={() => onSelectEmployeeDetail(row.employee)}
                    className="cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-300 whitespace-nowrap">
                      {row.employee.employeeId}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#0F172A] dark:text-white whitespace-nowrap">
                      {row.employee.employeeName}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.employee.City} · {row.employee.department}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium text-[#0F172A] dark:text-slate-100">
                      {row.workingDays}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                      {row.hadir}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#4F46E5] dark:text-indigo-400 font-semibold">
                      {row.terlambat}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                      {row.sakit}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-sky-700 dark:text-sky-400">
                      {row.izin}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-orange-700 dark:text-orange-400">
                      {row.cuti}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-rose-700 dark:text-rose-400">
                      {row.alpa}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[13px] font-semibold tabular-nums ${rateClass(
                          row.attendanceRate
                        )}`}
                      >
                        {row.attendanceRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
