import React from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  CalendarOff,
  Clock,
  Edit3,
  GraduationCap,
  Mail,
  Phone,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AttendanceLogRecord,
  AttendanceStatus,
  EmployeeRecord,
  HRSettings,
  LeaveRequestRecord,
} from '../types/employee';
import {
  calculateRemainingAnnualLeave,
  calculateTenureYears,
  formatIndonesianDate,
} from '../utils/employeeValidation';

interface EmployeeDetailDrawerProps {
  employee: EmployeeRecord | null;
  attendanceLogs: AttendanceLogRecord[];
  leaveRequests: LeaveRequestRecord[];
  hrSettings: HRSettings;
  onClose: () => void;
  onEdit: (emp: EmployeeRecord) => void;
}

const EDUCATION_LABEL: Record<string, string> = {
  Bachelors: 'Sarjana (S1)',
  Masters: 'Magister (S2)',
  PHD: 'Doktor (S3)',
};

function attendanceStatusBadge(status: AttendanceStatus): string {
  switch (status) {
    case 'Hadir':
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    case 'Terlambat':
      return 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
    case 'Sakit':
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    case 'Izin':
      return 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800';
    case 'Cuti':
      return 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800';
    case 'Alpa':
      return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    default:
      return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700';
  }
}

function workStatusBadge(status: EmployeeRecord['workStatus']): string {
  if (status === 'Aktif') {
    return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  }
  if (status === 'Cuti') {
    return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  }
  return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700';
}

export const EmployeeDetailDrawer: React.FC<EmployeeDetailDrawerProps> = ({
  employee,
  attendanceLogs,
  leaveRequests,
  hrSettings,
  onClose,
  onEdit,
}) => {
  if (!employee) return null;

  const empLogs = attendanceLogs
    .filter((log) => log.employeeDocId === employee.id || log.employeeId === employee.employeeId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14);

  const tenureYears = calculateTenureYears(employee.joiningDate);
  const currentYear = new Date().getFullYear();
  const annualBalance = calculateRemainingAnnualLeave(
    employee,
    leaveRequests,
    currentYear,
    hrSettings
  );

  const initials = employee.employeeName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#151E2E] border-l border-[#E2E8F0] dark:border-slate-700 h-full flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-mono text-slate-500 dark:text-slate-300">
              {employee.employeeId}
            </p>
            <h2 id="detail-drawer-title" className="text-lg font-bold text-[#0F172A] dark:text-white">
              Detail Karyawan
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(employee);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[13px] font-medium text-[#0F172A] dark:text-slate-100"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel detail karyawan"
              title="Tutup"
              className="w-8 h-8 rounded-lg text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Profile Summary */}
          <div className="flex items-start gap-4">
            {employee.photoUrl ? (
              <img
                src={employee.photoUrl}
                alt={`Foto ${employee.employeeName}`}
                className="w-16 h-16 rounded-xl object-cover border border-[#E2E8F0] dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-[#4F46E5] dark:text-indigo-300 text-lg font-bold flex items-center justify-center border border-indigo-100 dark:border-indigo-900 shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white truncate">
                {employee.employeeName}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {employee.jobTitle} · {employee.department}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[13px] font-semibold ${workStatusBadge(
                    employee.workStatus
                  )}`}
                >
                  Status Kerja: {employee.workStatus}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200">
                  {employee.employmentType}
                </span>
              </div>
            </div>
          </div>

          {/* Contact & HR Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px]">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white break-all">
                {employee.email || '-'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <Phone className="w-3.5 h-3.5" />
                <span>Nomor HP</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white">
                {employee.phone || '-'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <Building2 className="w-3.5 h-3.5" />
                <span>Cabang &amp; Golongan</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white">
                {employee.City} · Golongan {employee.PaymentTier}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Pendidikan</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white">
                {EDUCATION_LABEL[employee.Education] ?? employee.Education}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5" />
                <span>Tanggal Lahir &amp; Usia</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white">
                {formatIndonesianDate(employee.birthDate)} ({employee.Age} Thn)
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <Briefcase className="w-3.5 h-3.5" />
                <span>Bergabung &amp; Masa Kerja</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white">
                {formatIndonesianDate(employee.joiningDate)} · Masa kerja {tenureYears} thn
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <CalendarOff className="w-3.5 h-3.5" />
                <span>Sisa Cuti Tahunan ({currentYear})</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white">
                {annualBalance.remaining} dari {annualBalance.quota} hari (terpakai {annualBalance.used} hr)
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Jenis Kelamin</span>
              </div>
              <p className="font-medium text-[#0F172A] dark:text-white">
                {employee.Gender === 'Female' ? 'Perempuan' : 'Laki-laki'}
              </p>
            </div>

            {employee.contractEndDate && (
              <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-300">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Berakhir Kontrak</span>
                </div>
                <p className="font-medium text-[#0F172A] dark:text-white">
                  {formatIndonesianDate(employee.contractEndDate)}
                </p>
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800/60 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0F172A] dark:text-white">
                <Clock className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
                <span>Kehadiran Hari Ini</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md border text-[13px] font-semibold ${attendanceStatusBadge(
                  employee.attendanceStatus
                )}`}
              >
                {employee.attendanceStatus}
              </span>
            </div>
            {(employee.lastCheckInTime || employee.attendanceNote) && (
              <p className="text-[13px] text-slate-600 dark:text-slate-300">
                {employee.lastCheckInTime ? `Jam masuk: ${employee.lastCheckInTime}` : ''}
                {employee.lastCheckInTime && employee.attendanceNote ? ' — ' : ''}
                {employee.attendanceNote}
              </p>
            )}
          </div>

          {/* Attendance History */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Riwayat Kehadiran (14 Hari Terakhir)
            </h3>

            {empLogs.length === 0 ? (
              <p className="text-[13px] text-slate-500 dark:text-slate-300 py-4 text-center border border-dashed border-[#E2E8F0] dark:border-slate-700 rounded-xl">
                Belum ada riwayat kehadiran harian tercatat.
              </p>
            ) : (
              <div className="border border-[#E2E8F0] dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-700/80 overflow-hidden">
                {empLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                          {formatIndonesianDate(log.date)}
                        </span>
                        <span className="text-slate-500 dark:text-slate-300">
                          {log.checkInTime ? `Masuk ${log.checkInTime}` : '—'}
                        </span>
                      </div>
                      {log.note && (
                        <p className="text-slate-500 dark:text-slate-300 truncate mt-0.5">
                          {log.note}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[13px] font-semibold shrink-0 ${attendanceStatusBadge(
                        log.status
                      )}`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
