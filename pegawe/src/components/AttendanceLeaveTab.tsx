import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarOff,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  MessageSquarePlus,
  Search,
  X,
} from 'lucide-react';
import type {
  AttendanceLogRecord,
  AttendanceStatus,
  EmployeeRecord,
  HRSettings,
  LeaveRequestRecord,
  LeaveRequestStatus,
  LeaveRequestType,
} from '../types/employee';
import {
  EMPLOYEE_CONSTRAINTS,
  calculateLeaveDurationDays,
  calculateRemainingAnnualLeave,
  formatIndonesianDate,
  getHolidayInfo,
  getTodayIsoDate,
  hasLeaveDateConflict,
  isNonPresentStatus,
  normalizeAttendanceNoteForStatus,
  resolveCheckInStatus,
} from '../utils/employeeValidation';
import { ConfirmDialog } from './ConfirmDialog';

interface AttendanceLeaveTabProps {
  employees: EmployeeRecord[];
  attendanceLogs: AttendanceLogRecord[];
  leaveRequests: LeaveRequestRecord[];
  hrSettings: HRSettings;
  isBusy: boolean;
  onQuickAttendanceUpdate: (
    employee: EmployeeRecord,
    status: AttendanceStatus,
    options?: { date?: string; checkInTime?: string; note?: string }
  ) => Promise<void>;
  onMarkPendingPresent: (targets: EmployeeRecord[], date: string) => Promise<void>;
  onSubmitLeaveRequest: (payload: {
    employee: EmployeeRecord;
    leaveType: LeaveRequestType;
    startDate: string;
    endDate: string;
    durationDays: number;
    reason: string;
    status: LeaveRequestStatus;
  }) => Promise<void>;
  onReviewLeaveRequest: (
    request: LeaveRequestRecord,
    decision: 'Disetujui' | 'Ditolak'
  ) => Promise<void>;
  onSelectEmployeeDetail: (employee: EmployeeRecord) => void;
}

const MANUAL_ATTENDANCE_OPTIONS: ReadonlyArray<{
  status: AttendanceStatus;
  label: string;
  activeClass: string;
}> = [
  { status: 'Hadir', label: 'Hadir', activeClass: 'bg-emerald-600 text-white' },
  { status: 'Terlambat', label: 'Terlambat', activeClass: 'bg-[#4F46E5] text-white' },
  { status: 'Sakit', label: 'Sakit', activeClass: 'bg-amber-600 text-white' },
  { status: 'Izin', label: 'Izin', activeClass: 'bg-sky-600 text-white' },
  { status: 'Cuti', label: 'Cuti', activeClass: 'bg-orange-600 text-white' },
  { status: 'Alpa', label: 'Alpa', activeClass: 'bg-rose-600 text-white' },
];

export const AttendanceLeaveTab: React.FC<AttendanceLeaveTabProps> = ({
  employees,
  attendanceLogs,
  leaveRequests,
  hrSettings,
  isBusy,
  onQuickAttendanceUpdate,
  onMarkPendingPresent,
  onSubmitLeaveRequest,
  onReviewLeaveRequest,
  onSelectEmployeeDetail,
}) => {
  const todayIso = getTodayIsoDate();
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 25 | 50>(10);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [editingNoteFor, setEditingNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [rowTimeDrafts, setRowTimeDrafts] = useState<Record<string, string>>({});
  const [markAllConfirmOpen, setMarkAllConfirmOpen] = useState(false);

  // Modal Catat Cuti / Izin
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveEmpId, setLeaveEmpId] = useState<string>('');
  const [leaveType, setLeaveType] = useState<LeaveRequestType>('Cuti Tahunan');
  const [leaveStart, setLeaveStart] = useState<string>(todayIso);
  const [leaveEnd, setLeaveEnd] = useState<string>(todayIso);
  const [leaveReason, setLeaveReason] = useState<string>('');
  const [leaveStatus, setLeaveStatus] = useState<LeaveRequestStatus>('Disetujui');
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);

  const isTodaySelected = selectedDate === todayIso;
  const holidayInfo = useMemo(
    () => getHolidayInfo(selectedDate, hrSettings),
    [selectedDate, hrSettings]
  );

  // Approved leaves covering selectedDate
  const approvedLeaveEmployeeIdsForDate = useMemo(() => {
    const map = new Map<string, LeaveRequestRecord>();
    for (const req of leaveRequests) {
      if (req.status === 'Disetujui' && req.startDate <= selectedDate && req.endDate >= selectedDate) {
        map.set(req.employeeDocId || req.employeeId, req);
      }
    }
    return map;
  }, [leaveRequests, selectedDate]);

  const dateLogMap = useMemo(() => {
    const map = new Map<string, AttendanceLogRecord>();
    for (const log of attendanceLogs) {
      if (log.date === selectedDate) {
        map.set(log.employeeDocId || log.employeeId, log);
      }
    }
    return map;
  }, [attendanceLogs, selectedDate]);

  const enrichedRows = useMemo(() => {
    return employees.map((emp) => {
      const log = dateLogMap.get(emp.id) ?? dateLogMap.get(emp.employeeId);
      const approvedLeave =
        approvedLeaveEmployeeIdsForDate.get(emp.id) ??
        approvedLeaveEmployeeIdsForDate.get(emp.employeeId);

      let effectiveStatus: AttendanceStatus = isTodaySelected
        ? emp.attendanceStatus
        : log?.status ?? 'Belum Absen';
      let effectiveTime = isTodaySelected ? emp.lastCheckInTime : log?.checkInTime ?? '';
      let effectiveNote = isTodaySelected ? emp.attendanceNote : log?.note ?? '';

      if (approvedLeave && effectiveStatus === 'Belum Absen') {
        effectiveStatus = 'Cuti';
        effectiveTime = '';
        effectiveNote = `${approvedLeave.leaveType}: ${approvedLeave.reason}`;
      }

      return {
        emp,
        effectiveStatus,
        effectiveTime,
        effectiveNote: normalizeAttendanceNoteForStatus(effectiveStatus, effectiveNote),
        hasApprovedLeave: Boolean(approvedLeave),
      };
    });
  }, [employees, dateLogMap, approvedLeaveEmployeeIdsForDate, isTodaySelected]);

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | AttendanceStatus, number> = {
      all: enrichedRows.length,
      Hadir: 0,
      Terlambat: 0,
      Sakit: 0,
      Izin: 0,
      Cuti: 0,
      Alpa: 0,
      'Belum Absen': 0,
    };
    for (const row of enrichedRows) {
      counts[row.effectiveStatus] = (counts[row.effectiveStatus] ?? 0) + 1;
    }
    return counts;
  }, [enrichedRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRows.filter(({ emp, effectiveStatus }) => {
      if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        emp.employeeName.toLowerCase().includes(q) ||
        emp.employeeId.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.City.toLowerCase().includes(q)
      );
    });
  }, [enrichedRows, search, statusFilter]);

  const pendingTargets = useMemo(
    () =>
      filteredRows
        .filter(
          (row) =>
            row.effectiveStatus === 'Belum Absen' &&
            !row.hasApprovedLeave &&
            row.emp.workStatus !== 'Nonaktif'
        )
        .map((row) => row.emp),
    [filteredRows]
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  const handleStatusChange = async (
    emp: EmployeeRecord,
    nextStatus: AttendanceStatus,
    currentNote = '',
    currentTime = ''
  ) => {
    if (holidayInfo.isHoliday) return;
    setUpdatingId(emp.id);
    try {
      const hasClock = nextStatus === 'Hadir' || nextStatus === 'Terlambat';
      const checkInTime = !hasClock
        ? ''
        : nextStatus === 'Terlambat'
          ? currentTime && currentTime > hrSettings.lateThresholdTime
            ? currentTime
            : '08:30'
          : currentTime && currentTime <= hrSettings.lateThresholdTime
            ? currentTime
            : hrSettings.workStartTime;

      const cleanNote = normalizeAttendanceNoteForStatus(nextStatus, currentNote);

      await onQuickAttendanceUpdate(emp, nextStatus, {
        date: selectedDate,
        checkInTime,
        note: cleanNote,
      });

      if (isNonPresentStatus(nextStatus)) {
        setNoteDraft(cleanNote);
      } else if (editingNoteFor === emp.id) {
        setEditingNoteFor(null);
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRowTimeCommit = async (
    emp: EmployeeRecord,
    newTime: string,
    currentNote: string
  ) => {
    if (holidayInfo.isHoliday) return;
    if (!EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(newTime)) return;
    const autoStatus = resolveCheckInStatus(newTime, hrSettings.lateThresholdTime);
    const cleanNote = normalizeAttendanceNoteForStatus(autoStatus, currentNote);
    setUpdatingId(emp.id);
    try {
      await onQuickAttendanceUpdate(emp, autoStatus, {
        date: selectedDate,
        checkInTime: newTime,
        note: cleanNote,
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNote = async (
    emp: EmployeeRecord,
    currentStatus: AttendanceStatus,
    currentTime: string
  ) => {
    if (holidayInfo.isHoliday || !isNonPresentStatus(currentStatus)) return;
    setUpdatingId(emp.id);
    try {
      await onQuickAttendanceUpdate(emp, currentStatus, {
        date: selectedDate,
        checkInTime: currentStatus === 'Terlambat' ? currentTime : '',
        note: normalizeAttendanceNoteForStatus(currentStatus, noteDraft),
      });
      setEditingNoteFor(null);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenLeaveModal = () => {
    const activeDefault = employees.find((e) => e.workStatus !== 'Nonaktif') ?? employees[0];
    setLeaveEmpId(activeDefault?.id ?? '');
    setLeaveType('Cuti Tahunan');
    setLeaveStart(todayIso);
    setLeaveEnd(todayIso);
    setLeaveReason('');
    setLeaveStatus('Disetujui');
    setLeaveError(null);
    setLeaveModalOpen(true);
  };

  const selectedLeaveEmp = useMemo(
    () => employees.find((e) => e.id === leaveEmpId) ?? null,
    [employees, leaveEmpId]
  );

  const selectedLeaveYear = useMemo(
    () => Number(leaveStart.slice(0, 4)) || new Date().getFullYear(),
    [leaveStart]
  );

  const annualBalance = useMemo(() => {
    if (!selectedLeaveEmp) return { quota: 12, used: 0, remaining: 12 };
    return calculateRemainingAnnualLeave(
      selectedLeaveEmp,
      leaveRequests,
      selectedLeaveYear,
      hrSettings
    );
  }, [selectedLeaveEmp, leaveRequests, selectedLeaveYear, hrSettings]);

  const computedLeaveDuration = useMemo(
    () => calculateLeaveDurationDays(leaveStart, leaveEnd, hrSettings),
    [leaveStart, leaveEnd, hrSettings]
  );

  const leaveConflict = useMemo(() => {
    if (!selectedLeaveEmp || !leaveStart || !leaveEnd || leaveEnd < leaveStart) return null;
    return hasLeaveDateConflict(leaveRequests, selectedLeaveEmp.id, leaveStart, leaveEnd);
  }, [leaveRequests, selectedLeaveEmp, leaveStart, leaveEnd]);

  const handleCreateLeaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeaveEmp) {
      setLeaveError('Pilih karyawan terlebih dahulu.');
      return;
    }
    if (!leaveStart || !leaveEnd || leaveEnd < leaveStart) {
      setLeaveError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    if (computedLeaveDuration < 1) {
      setLeaveError('Durasi cuti/izin minimal 1 hari.');
      return;
    }
    if (leaveConflict) {
      setLeaveError(
        `Tanggal bentrok dengan catatan ${leaveConflict.leaveType} (${formatIndonesianDate(
          leaveConflict.startDate
        )} – ${formatIndonesianDate(leaveConflict.endDate)}, status ${leaveConflict.status}).`
      );
      return;
    }
    if (
      leaveType === 'Cuti Tahunan' &&
      leaveStatus !== 'Ditolak' &&
      computedLeaveDuration > annualBalance.remaining
    ) {
      setLeaveError(
        `Sisa cuti tahunan ${selectedLeaveEmp.employeeName} hanya ${annualBalance.remaining} hari (permintaan ${computedLeaveDuration} hari).`
      );
      return;
    }
    if (leaveReason.trim().length < 3) {
      setLeaveError('Tuliskan alasan cuti/izin minimal 3 karakter.');
      return;
    }

    setLeaveError(null);
    setLeaveSubmitting(true);
    try {
      await onSubmitLeaveRequest({
        employee: selectedLeaveEmp,
        leaveType,
        startDate: leaveStart,
        endDate: leaveEnd,
        durationDays: computedLeaveDuration,
        reason: leaveReason.trim(),
        status: leaveStatus,
      });
      setLeaveModalOpen(false);
    } catch (err) {
      setLeaveError(err instanceof Error ? err.message : 'Gagal menyimpan catatan cuti/izin.');
    } finally {
      setLeaveSubmitting(false);
    }
  };

  const statusBadgeClass = (status: AttendanceStatus) => {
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
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Absensi &amp; Cuti
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Pencatatan absensi harian ({formatIndonesianDate(selectedDate)}) oleh Admin HR.
          </p>
        </div>

        <button
          type="button"
          disabled={employees.length === 0 || isBusy}
          onClick={handleOpenLeaveModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Catat Cuti / Izin</span>
        </button>
      </div>

      {/* Daily Attendance Panel */}
      <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-[13px] text-slate-600 dark:text-slate-300">
              <span>
                Jam masuk default:{' '}
                <strong className="text-[#0F172A] dark:text-white">{hrSettings.workStartTime}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Batas terlambat:{' '}
                <strong className="text-[#0F172A] dark:text-white">
                  {hrSettings.lateThresholdTime}
                </strong>
              </span>
            </div>

            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                max={todayIso}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(e.target.value);
                    setEditingNoteFor(null);
                    setRowTimeDrafts({});
                    setPage(1);
                  }
                }}
                aria-label="Pilih tanggal absensi"
                className="pl-9 pr-3 py-2 text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>
          </div>
        </div>

        {holidayInfo.isHoliday ? (
          <div className="py-10 px-6 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-center space-y-2">
            <CalendarOff className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
            <p className="text-base font-semibold text-amber-950 dark:text-amber-200">
              Hari libur, tidak ada absensi
            </p>
            <p className="text-[13px] text-amber-800 dark:text-amber-300">
              {holidayInfo.reason}. Pilih tanggal hari kerja untuk mencatat atau melihat daftar absensi harian.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari nama, ID, atau departemen..."
                  aria-label="Cari karyawan pada daftar absensi"
                  className="w-full pl-9 pr-3 py-2 text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <button
                type="button"
                disabled={isBusy || pendingTargets.length === 0}
                onClick={() => setMarkAllConfirmOpen(true)}
                title={
                  pendingTargets.length === 0
                    ? 'Tidak ada karyawan Belum Absen yang memenuhi syarat'
                    : `Tandai ${pendingTargets.length} karyawan Belum Absen menjadi Hadir`
                }
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-[13px] font-medium whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Tandai Semua Hadir ({pendingTargets.length})</span>
              </button>
            </div>

        {/* Status Filter Chips (All 7 statuses + Semua) */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `Semua (${statusCounts.all})` },
              { id: 'Hadir', label: `Hadir (${statusCounts.Hadir})` },
              { id: 'Terlambat', label: `Terlambat (${statusCounts.Terlambat})` },
              { id: 'Sakit', label: `Sakit (${statusCounts.Sakit})` },
              { id: 'Izin', label: `Izin (${statusCounts.Izin})` },
              { id: 'Cuti', label: `Cuti (${statusCounts.Cuti})` },
              { id: 'Alpa', label: `Alpa (${statusCounts.Alpa})` },
              { id: 'Belum Absen', label: `Belum Absen (${statusCounts['Belum Absen']})` },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                setStatusFilter(chip.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-[13px] font-medium ${
                statusFilter === chip.id
                  ? 'bg-[#4F46E5] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* List */}
        {pagedRows.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-slate-500 dark:text-slate-300">
            Tidak ada data karyawan sesuai filter yang dipilih.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/80">
            {pagedRows.map(({ emp, effectiveStatus, effectiveTime, effectiveNote }) => {
              const isUpdating = updatingId === emp.id;
              const isEditingNote = editingNoteFor === emp.id;
              const isNonPresent = isNonPresentStatus(effectiveStatus);
              const showTimeInput =
                effectiveStatus === 'Hadir' ||
                effectiveStatus === 'Terlambat' ||
                effectiveStatus === 'Belum Absen';
              const displayedTime =
                rowTimeDrafts[emp.id] ?? effectiveTime ?? hrSettings.workStartTime;

              return (
                <div key={emp.id} className="py-3.5 space-y-2.5">
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectEmployeeDetail(emp)}
                      className="flex items-center gap-3 min-w-0 text-left group"
                    >
                      {emp.photoUrl ? (
                        <img
                          src={emp.photoUrl}
                          alt=""
                          className="w-9 h-9 rounded-lg object-cover shrink-0 border border-[#E2E8F0] dark:border-slate-700"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[13px] font-semibold flex items-center justify-center shrink-0">
                          {emp.employeeName
                            .split(' ')
                            .slice(0, 2)
                            .map((p) => p[0])
                            .join('')
                            .toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0F172A] dark:text-white group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 truncate">
                            {emp.employeeName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[13px] font-medium shrink-0 ${statusBadgeClass(
                              effectiveStatus
                            )}`}
                          >
                            {effectiveStatus}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                          <span className="font-mono text-[13px]">{emp.employeeId}</span>
                          <span aria-hidden="true">·</span>
                          <span>{emp.department}</span>
                          {effectiveNote && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="italic truncate max-w-[260px] text-slate-700 dark:text-slate-200">
                                {effectiveNote}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-2 self-start xl:self-auto">
                      {/* Per-row editable Jam Masuk */}
                      {showTimeInput && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800">
                          <span className="text-[13px] text-slate-500 dark:text-slate-300">
                            Masuk
                          </span>
                          <input
                            type="time"
                            disabled={holidayInfo.isHoliday || isUpdating}
                            value={
                              effectiveStatus === 'Belum Absen' && !rowTimeDrafts[emp.id]
                                ? hrSettings.workStartTime
                                : displayedTime
                            }
                            onChange={(e) =>
                              setRowTimeDrafts((prev) => ({ ...prev, [emp.id]: e.target.value }))
                            }
                            onBlur={(e) => {
                              const nextVal = e.target.value;
                              if (
                                nextVal &&
                                (nextVal !== effectiveTime || effectiveStatus === 'Belum Absen')
                              ) {
                                void handleRowTimeCommit(emp, nextVal, effectiveNote);
                              }
                            }}
                            aria-label={`Jam masuk ${emp.employeeName}`}
                            className="bg-transparent text-[13px] font-semibold text-[#0F172A] dark:text-white focus:outline-none disabled:opacity-50"
                          />
                        </div>
                      )}

                      {/* Status Selector Buttons */}
                      <div
                        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80"
                        role="group"
                        aria-label={`Ubah status ${emp.employeeName}`}
                      >
                        {MANUAL_ATTENDANCE_OPTIONS.map((opt) => (
                          <button
                            key={opt.status}
                            type="button"
                            disabled={holidayInfo.isHoliday || isUpdating}
                            onClick={() =>
                              handleStatusChange(emp, opt.status, effectiveNote, effectiveTime)
                            }
                            className={`px-2.5 py-1 rounded-md text-[13px] font-medium disabled:opacity-45 ${
                              effectiveStatus === opt.status
                                ? opt.activeClass
                                : 'text-slate-700 dark:text-slate-200 hover:text-[#0F172A] dark:hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {/* Note editor ONLY for non-present statuses */}
                      {isNonPresent && (
                        <button
                          type="button"
                          disabled={holidayInfo.isHoliday}
                          onClick={() => {
                            if (isEditingNote) {
                              setEditingNoteFor(null);
                            } else {
                              setEditingNoteFor(emp.id);
                              setNoteDraft(effectiveNote);
                            }
                          }}
                          title="Tambah atau ubah catatan keterangan"
                          aria-label={`Ubah catatan ${emp.employeeName}`}
                          className="p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                        >
                          <MessageSquarePlus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditingNote && isNonPresent && !holidayInfo.isHoliday && (
                    <div className="pl-0 sm:pl-12 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder={`Catatan alasan ${effectiveStatus.toLowerCase()}...`}
                        aria-label={`Catatan ${emp.employeeName}`}
                        className="flex-1 px-3 py-1.5 text-[13px] rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleSaveNote(emp, effectiveStatus, effectiveTime)}
                          className="px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-[13px] font-medium"
                        >
                          Simpan Catatan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNoteFor(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-[13px] text-slate-600 dark:text-slate-300"
                        >
                          Tutup
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination (min 10 rows/page) */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              {filteredRows.length === 0
                ? '0 karyawan'
                : `Menampilkan ${(safePage - 1) * pageSize + 1}–${Math.min(
                    safePage * pageSize,
                    filteredRows.length
                  )} dari ${filteredRows.length} karyawan`}
            </span>
            <label className="inline-flex items-center gap-1.5">
              <span>Baris:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value) as 10 | 25 | 50);
                  setPage(1);
                }}
                aria-label="Jumlah baris per halaman"
                className="px-2 py-1 rounded-md border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-[13px]"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </label>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>
              <span className="tabular-nums font-medium">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
          </>
        )}
      </section>

      {/* Pencatatan Cuti / Izin */}
      <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Daftar Cuti &amp; Izin
            </h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
              Catatan cuti yang Disetujui otomatis mengisi status Cuti pada tanggal terkait.
            </p>
          </div>
          <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
            {leaveRequests.filter((r) => r.status === 'Menunggu').length} menunggu persetujuan
          </span>
        </div>

        {leaveRequests.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-slate-500 dark:text-slate-300 border border-dashed border-[#E2E8F0] dark:border-slate-700 rounded-xl">
            Belum ada catatan cuti atau izin.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/80">
            {leaveRequests.map((req) => (
              <div
                key={req.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F172A] dark:text-white">
                      {req.employeeName}
                    </span>
                    <span className="font-mono text-[13px] text-slate-500 dark:text-slate-300">
                      {req.employeeId}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200">
                      {req.leaveType}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[13px] font-semibold ${
                        req.status === 'Disetujui'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : req.status === 'Ditolak'
                            ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">
                    {formatIndonesianDate(req.startDate)} – {formatIndonesianDate(req.endDate)} (
                    <span className="font-medium">{req.durationDays} hari</span>) · {req.reason}
                  </p>
                  {req.reviewedBy && (
                    <p className="text-[13px] text-slate-500 dark:text-slate-300">
                      Diproses oleh {req.reviewedBy}
                    </p>
                  )}
                </div>

                {req.status === 'Menunggu' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onReviewLeaveRequest(req, 'Disetujui')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[13px] font-medium"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Setujui</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onReviewLeaveRequest(req, 'Ditolak')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-50 text-[13px] font-medium"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tolak</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirm Smart Mark All Present */}
      <ConfirmDialog
        isOpen={markAllConfirmOpen}
        variant="primary"
        title={`Tandai ${pendingTargets.length} Karyawan Menjadi Hadir?`}
        description={`Tindakan ini hanya menandai karyawan berstatus "Belum Absen" (dan tidak sedang cuti) menjadi "Hadir" dengan jam masuk ${hrSettings.workStartTime}. Karyawan Terlambat, Sakit, Izin, Cuti, atau Alpa tidak akan diubah.`}
        confirmLabel={`Tandai ${pendingTargets.length} Hadir`}
        busy={isBusy}
        onCancel={() => setMarkAllConfirmOpen(false)}
        onConfirm={async () => {
          await onMarkPendingPresent(pendingTargets, selectedDate);
          setMarkAllConfirmOpen(false);
        }}
      />

      {/* Modal Catat Cuti / Izin */}
      {leaveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-modal-title"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between">
              <h2 id="leave-modal-title" className="text-lg font-semibold text-[#0F172A] dark:text-white">
                Catat Cuti / Izin
              </h2>
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                aria-label="Tutup formulir cuti"
                className="w-8 h-8 rounded-lg text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLeaveRequest} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {leaveError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[13px] text-rose-700 dark:text-rose-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{leaveError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="leave-emp"
                  className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Karyawan
                </label>
                <select
                  id="leave-emp"
                  value={leaveEmpId}
                  onChange={(e) => setLeaveEmpId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeName} ({emp.employeeId}) — {emp.department}
                    </option>
                  ))}
                </select>
                {selectedLeaveEmp && (
                  <p className="mt-1.5 text-[13px] text-slate-600 dark:text-slate-300">
                    Sisa Cuti Tahunan ({selectedLeaveYear}):{' '}
                    <strong className="text-[#0F172A] dark:text-white">
                      {annualBalance.remaining} / {annualBalance.quota} hari
                    </strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="leave-type"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Jenis Cuti / Izin
                  </label>
                  <select
                    id="leave-type"
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveRequestType)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                  >
                    {EMPLOYEE_CONSTRAINTS.leaveRequestTypeEnum.map((lt) => (
                      <option key={lt} value={lt}>
                        {lt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="leave-status"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Status
                  </label>
                  <select
                    id="leave-status"
                    value={leaveStatus}
                    onChange={(e) => setLeaveStatus(e.target.value as LeaveRequestStatus)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                  >
                    <option value="Disetujui">Disetujui</option>
                    <option value="Menunggu">Menunggu</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="leave-start"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Tanggal Mulai
                  </label>
                  <input
                    id="leave-start"
                    type="date"
                    value={leaveStart}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLeaveStart(val);
                      if (val > leaveEnd) setLeaveEnd(val);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="leave-end"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Tanggal Selesai
                  </label>
                  <input
                    id="leave-end"
                    type="date"
                    value={leaveEnd}
                    min={leaveStart}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 text-[13px] text-slate-700 dark:text-slate-200 flex items-center justify-between">
                <span>Durasi hari kerja otomatis:</span>
                <strong className="text-[#0F172A] dark:text-white">
                  {computedLeaveDuration} hari
                </strong>
              </div>

              {leaveConflict && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[13px] text-amber-800 dark:text-amber-200">
                  Bentrok dengan catatan {leaveConflict.leaveType} pada{' '}
                  {formatIndonesianDate(leaveConflict.startDate)} –{' '}
                  {formatIndonesianDate(leaveConflict.endDate)}.
                </div>
              )}

              <div>
                <label
                  htmlFor="leave-reason"
                  className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Alasan
                </label>
                <textarea
                  id="leave-reason"
                  rows={3}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Contoh: Acara keluarga atau surat keterangan dokter..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setLeaveModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={leaveSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-60 text-white text-[13px] font-medium"
                >
                  {leaveSubmitting ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
