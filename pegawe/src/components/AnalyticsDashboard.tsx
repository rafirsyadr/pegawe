import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarOff,
  Clock,
  ClipboardCheck,
  Database,
  FileWarning,
  Hourglass,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AttendanceLogRecord,
  EmployeeRecord,
  HRSettings,
  LeaveRequestRecord,
} from '../types/employee';
import {
  computeAgeGenderDistribution,
  computeAttendanceTrend,
  computeCityDistribution,
  computeDashboardKpis,
  computeEducationBreakdown,
  computeExpiringContracts,
  computeLeaveAlerts,
  computePaymentTierBreakdown,
} from '../utils/analytics';
import { formatIndonesianDate, getHolidayInfo, getTodayIsoDate } from '../utils/employeeValidation';
import { AgeGenderChart } from './AgeGenderChart';
import { AttendanceTrendChart } from './AttendanceTrendChart';
import { CityBarChart } from './CityBarChart';
import { EducationTierChart } from './EducationTierChart';

interface AnalyticsDashboardProps {
  employees: EmployeeRecord[];
  attendanceLogs: AttendanceLogRecord[];
  leaveRequests: LeaveRequestRecord[];
  hrSettings: HRSettings;
  isLoading: boolean;
  onSelectEmployeeDetail: (employee: EmployeeRecord) => void;
  onGoToCrud: () => void;
  onGoToAttendance: () => void;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  employees,
  attendanceLogs,
  leaveRequests,
  hrSettings,
  isLoading,
  onSelectEmployeeDetail,
  onGoToCrud,
  onGoToAttendance,
}) => {
  const [trendDays, setTrendDays] = useState<7 | 30>(7);

  const todayIso = getTodayIsoDate();
  const todayHoliday = useMemo(() => getHolidayInfo(todayIso, hrSettings), [todayIso, hrSettings]);

  const kpis = useMemo(() => computeDashboardKpis(employees), [employees]);
  const cityData = useMemo(() => computeCityDistribution(employees), [employees]);
  const educationData = useMemo(() => computeEducationBreakdown(employees), [employees]);
  const tierData = useMemo(() => computePaymentTierBreakdown(employees), [employees]);
  const trendData = useMemo(
    () => computeAttendanceTrend(employees, attendanceLogs, trendDays),
    [employees, attendanceLogs, trendDays]
  );
  const ageGenderData = useMemo(() => computeAgeGenderDistribution(employees), [employees]);
  const leaveAlerts = useMemo(
    () => computeLeaveAlerts(employees, attendanceLogs, 3),
    [employees, attendanceLogs]
  );
  const expiringContracts = useMemo(() => computeExpiringContracts(employees, 30), [employees]);
  const pendingLeaves = useMemo(
    () => leaveRequests.filter((req) => req.status === 'Menunggu'),
    [leaveRequests]
  );

  const statusSummaryCounts = useMemo(() => {
    const counts = {
      Hadir: 0,
      Terlambat: 0,
      Sakit: 0,
      Izin: 0,
      Cuti: 0,
      Alpa: 0,
      'Belum Absen': 0,
    };
    for (const emp of employees) {
      counts[emp.attendanceStatus] = (counts[emp.attendanceStatus] ?? 0) + 1;
    }
    return counts;
  }, [employees]);

  const showNotCheckedInAlert = !todayHoliday.isHoliday && kpis.notCheckedInCount > 0;
  const attentionCount =
    (showNotCheckedInAlert ? 1 : 0) +
    (pendingLeaves.length > 0 ? 1 : 0) +
    (expiringContracts.length > 0 ? 1 : 0) +
    (leaveAlerts.length > 0 ? 1 : 0);
  const hasAnyAttention = attentionCount > 0;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-32 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 animate-pulse p-6"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 animate-pulse" />
          <div className="h-80 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Ringkasan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Ringkasan kehadiran hari ini ({formatIndonesianDate(todayIso)}) dan kondisi tim.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToAttendance}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-medium whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Catat Absensi Hari Ini</span>
        </button>
      </div>

      {/* 5 Clean KPI Cards */}
      <section
        aria-label="Ringkasan Metrik Karyawan"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4"
      >
        <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Total Aktif
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#0F172A] dark:text-white tabular-nums">
              {kpis.totalActiveWorkStatus}
            </p>
            <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300">
              {kpis.totalEmployees} total · {cityData.length} cabang
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Hadir
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {kpis.presentCount}
            </p>
            <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300 tabular-nums">
              {kpis.presentRate}% tepat waktu
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Terlambat
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
              {kpis.lateCount}
            </p>
            <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {kpis.lateRate}% terlambat
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
              Cuti / Izin / Sakit
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
              {kpis.leaveSickPermitCount}
            </p>
            <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300 tabular-nums">
              {kpis.leaveRate}% tidak masuk
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <CalendarOff className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Belum Absen
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#0F172A] dark:text-white tabular-nums">
              {kpis.notCheckedInCount}
            </p>
            <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300 tabular-nums">
              {todayHoliday.isHoliday
                ? 'Hari libur kerja'
                : `${kpis.notCheckedInRate}% belum dicatat`}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
            <Hourglass className="w-4 h-4" />
          </div>
        </div>
      </section>

      {/* Perlu Perhatian Section */}
      {employees.length > 0 && hasAnyAttention && (
        <section
          aria-label="Perlu Perhatian"
          className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Perlu Perhatian
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {showNotCheckedInAlert && (
              <div
                className={`rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 p-4 flex items-center justify-between gap-3 ${
                  attentionCount === 1 ? 'md:col-span-2' : ''
                }`}
              >
                <div className="space-y-1">
                  <p className="text-[13px] font-semibold text-[#0F172A] dark:text-white">
                    Belum Absen Hari Ini ({kpis.notCheckedInCount} karyawan)
                  </p>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">
                    Segera catat status kehadiran pada halaman Absensi &amp; Cuti.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoToAttendance}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-[13px] font-medium whitespace-nowrap shrink-0"
                >
                  <span>Isi Absensi</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {pendingLeaves.length > 0 && (
              <div
                className={`rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/80 p-4 flex items-center justify-between gap-3 ${
                  attentionCount % 2 === 1 &&
                  expiringContracts.length === 0 &&
                  leaveAlerts.length === 0
                    ? 'md:col-span-2'
                    : ''
                }`}
              >
                <div className="space-y-1">
                  <p className="text-[13px] font-semibold text-amber-950 dark:text-amber-200">
                    Cuti Menunggu Persetujuan ({pendingLeaves.length} catatan)
                  </p>
                  <p className="text-[13px] text-amber-800 dark:text-amber-300">
                    {pendingLeaves
                      .slice(0, 2)
                      .map((r) => r.employeeName)
                      .join(', ')}
                    {pendingLeaves.length > 2 ? ` +${pendingLeaves.length - 2} lainnya` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoToAttendance}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[13px] font-medium whitespace-nowrap shrink-0"
                >
                  <span>Tinjau</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {expiringContracts.length > 0 && (
              <div
                className={`rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/80 p-4 space-y-2.5 ${
                  attentionCount % 2 === 1 && leaveAlerts.length === 0 ? 'md:col-span-2' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0" />
                  <p className="text-[13px] font-semibold text-indigo-950 dark:text-indigo-200">
                    Kontrak Berakhir &le; 30 Hari ({expiringContracts.length} karyawan)
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {expiringContracts.slice(0, 5).map((item) => (
                    <button
                      key={item.employee.id}
                      type="button"
                      onClick={() => onSelectEmployeeDetail(item.employee)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-indigo-200 dark:border-indigo-800 text-[13px] text-[#0F172A] dark:text-slate-100 hover:border-indigo-400"
                    >
                      <span className="font-semibold">{item.employee.employeeName}</span>
                      <span className="text-[#4F46E5] dark:text-indigo-300 font-medium">
                        {item.daysRemaining === 0 ? 'Hari ini' : `${item.daysRemaining} hr lagi`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {leaveAlerts.length > 0 && (
              <div
                className={`rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/80 p-4 space-y-2.5 ${
                  attentionCount % 2 === 1 ? 'md:col-span-2' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileWarning className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <p className="text-[13px] font-semibold text-rose-950 dark:text-rose-200">
                    Karyawan Cuti / Sakit &ge; 3 Hari ({leaveAlerts.length} karyawan)
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {leaveAlerts.slice(0, 5).map((alert) => (
                    <button
                      key={alert.employee.id}
                      type="button"
                      onClick={() => onSelectEmployeeDetail(alert.employee)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-rose-200 dark:border-rose-800 text-[13px] text-[#0F172A] dark:text-slate-100 hover:border-rose-400"
                    >
                      <span className="font-semibold">{alert.employee.employeeName}</span>
                      <span className="text-rose-700 dark:text-rose-300 font-medium">
                        {alert.consecutiveLeaveDays} hari
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Empty State or Charts */}
      {employees.length === 0 ? (
        <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-400 flex items-center justify-center">
            <Database className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Belum Ada Data Karyawan
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Tambahkan karyawan baru atau impor data CSV melalui menu Data Karyawan untuk mulai mencatat absensi.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoToCrud}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-medium"
            >
              <span>Buka Data Karyawan</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Row 1 Charts */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
            <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 flex flex-col justify-between space-y-5">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
                Sebaran per Cabang
              </h2>
              <CityBarChart data={cityData} />
            </div>

            <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 flex flex-col justify-between space-y-5">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
                Komposisi Pendidikan &amp; Golongan
              </h2>
              <EducationTierChart
                educationData={educationData}
                tierData={tierData}
                totalEmployees={kpis.totalEmployees}
              />
            </div>
          </section>

          {/* Row 2 Charts */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
            <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
                Tren Kehadiran
              </h2>
              <AttendanceTrendChart
                data={trendData}
                days={trendDays}
                onChangeDays={setTrendDays}
              />
            </div>

            <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
                Distribusi Usia &amp; Gender
              </h2>
              <AgeGenderChart data={ageGenderData} />
            </div>
          </section>

          {/* Ringkasan Absensi Hari Ini + Tautan Lihat Semua */}
          <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
                  Ringkasan Absensi Hari Ini
                </h2>
                <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                  Rekap status kehadiran seluruh karyawan untuk {formatIndonesianDate(todayIso)}.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToAttendance}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline self-start sm:self-auto"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {todayHoliday.isHoliday ? (
              <div className="px-4 py-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/80 text-[13px] text-amber-900 dark:text-amber-200">
                Hari libur, tidak ada absensi ({todayHoliday.reason}).
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
                {(
                  [
                    { label: 'Hadir', count: statusSummaryCounts.Hadir, cls: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/80' },
                    { label: 'Terlambat', count: statusSummaryCounts.Terlambat, cls: 'text-[#4F46E5] dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900/80' },
                    { label: 'Sakit', count: statusSummaryCounts.Sakit, cls: 'text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/80' },
                    { label: 'Izin', count: statusSummaryCounts.Izin, cls: 'text-sky-700 dark:text-sky-300 bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/80' },
                    { label: 'Cuti', count: statusSummaryCounts.Cuti, cls: 'text-orange-700 dark:text-orange-300 bg-orange-50/70 dark:bg-orange-950/30 border-orange-200 dark:border-orange-900/80' },
                    { label: 'Alpa', count: statusSummaryCounts.Alpa, cls: 'text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/80' },
                    { label: 'Belum Absen', count: statusSummaryCounts['Belum Absen'], cls: 'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/70 border-[#E2E8F0] dark:border-slate-700' },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-xl border px-3.5 py-3 flex flex-col gap-1 ${item.cls}`}
                  >
                    <span className="text-[13px] font-medium">{item.label}</span>
                    <span className="font-display text-2xl font-bold tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
