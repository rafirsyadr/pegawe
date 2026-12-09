import type {
  AgeGenderDistributionItem,
  AttendanceLogRecord,
  AttendanceStatus,
  AttendanceTrendItem,
  CityDistributionItem,
  DashboardKpis,
  EducationBreakdownItem,
  EducationLevel,
  EmployeeFilterState,
  EmployeeRecord,
  EmployeeSortField,
  ExpiringContractItem,
  HRSettings,
  LeaveAlertItem,
  LeaveRequestRecord,
  MonthlyReportRow,
  PaymentTierBreakdownItem,
  SortDirection,
} from '../types/employee';
import {
  DEFAULT_HR_SETTINGS,
  formatIndonesianShortDate,
  getHolidayInfo,
  getTodayIsoDate,
  isLeaveOrAbsenceStatus,
} from './employeeValidation';

function parseIsoDayStart(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return Number.NaN;
  return Date.UTC(y, m - 1, d);
}

export function computeExpiringContracts(
  employees: EmployeeRecord[],
  maxDays = 30,
  refDate = new Date()
): ExpiringContractItem[] {
  const todayIso = getTodayIsoDate(refDate);
  const todayMs = parseIsoDayStart(todayIso);
  if (Number.isNaN(todayMs)) return [];

  const items: ExpiringContractItem[] = [];
  const msPerDay = 24 * 60 * 60 * 1000;

  for (const emp of employees) {
    if (emp.workStatus === 'Nonaktif') continue;
    if (emp.employmentType === 'Tetap' || !emp.contractEndDate) continue;
    const endMs = parseIsoDayStart(emp.contractEndDate);
    if (Number.isNaN(endMs)) continue;
    const diffDays = Math.round((endMs - todayMs) / msPerDay);
    if (diffDays >= 0 && diffDays <= maxDays) {
      items.push({ employee: emp, daysRemaining: diffDays });
    }
  }

  return items.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function computeDashboardKpis(
  employees: EmployeeRecord[],
  refDate = new Date()
): DashboardKpis {
  const activeWorkEmployees = employees.filter((e) => e.workStatus !== 'Nonaktif');
  const totalEmployees = employees.length;
  const totalActiveWorkStatus = activeWorkEmployees.length;

  if (totalActiveWorkStatus === 0) {
    return {
      totalEmployees,
      totalActiveWorkStatus: 0,
      presentCount: 0,
      lateCount: 0,
      leaveSickPermitCount: 0,
      absentCount: 0,
      notCheckedInCount: 0,
      presentRate: 0,
      lateRate: 0,
      leaveRate: 0,
      notCheckedInRate: 0,
      newHiresThisMonth: 0,
      expiringContractsCount: 0,
    };
  }

  let presentCount = 0;
  let lateCount = 0;
  let leaveSickPermitCount = 0;
  let absentCount = 0;
  let notCheckedInCount = 0;
  let newHiresThisMonth = 0;

  const currentYm = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}`;

  for (const emp of activeWorkEmployees) {
    switch (emp.attendanceStatus) {
      case 'Hadir':
        presentCount += 1;
        break;
      case 'Terlambat':
        lateCount += 1;
        break;
      case 'Sakit':
      case 'Izin':
      case 'Cuti':
        leaveSickPermitCount += 1;
        break;
      case 'Alpa':
        absentCount += 1;
        break;
      case 'Belum Absen':
      default:
        notCheckedInCount += 1;
        break;
    }

    if (emp.joiningDate && emp.joiningDate.startsWith(currentYm)) {
      newHiresThisMonth += 1;
    }
  }

  const presentRate = Math.round((presentCount / totalActiveWorkStatus) * 100);
  const lateRate = Math.round((lateCount / totalActiveWorkStatus) * 100);
  const leaveRate = Math.round((leaveSickPermitCount / totalActiveWorkStatus) * 100);
  const notCheckedInRate = Math.round((notCheckedInCount / totalActiveWorkStatus) * 100);
  const expiringContractsCount = computeExpiringContracts(activeWorkEmployees, 30, refDate).length;

  return {
    totalEmployees,
    totalActiveWorkStatus,
    presentCount,
    lateCount,
    leaveSickPermitCount,
    absentCount,
    notCheckedInCount,
    presentRate,
    lateRate,
    leaveRate,
    notCheckedInRate,
    newHiresThisMonth,
    expiringContractsCount,
  };
}

export function computeCityDistribution(employees: EmployeeRecord[]): CityDistributionItem[] {
  const map = new Map<
    string,
    { present: number; late: number; leave: number; notCheckedIn: number }
  >();

  for (const emp of employees) {
    if (emp.workStatus === 'Nonaktif') continue;
    const city = emp.City || 'Lainnya';
    const current = map.get(city) ?? { present: 0, late: 0, leave: 0, notCheckedIn: 0 };
    if (emp.attendanceStatus === 'Hadir') {
      current.present += 1;
    } else if (emp.attendanceStatus === 'Terlambat') {
      current.late += 1;
    } else if (isLeaveOrAbsenceStatus(emp.attendanceStatus)) {
      current.leave += 1;
    } else {
      current.notCheckedIn += 1;
    }
    map.set(city, current);
  }

  return Array.from(map.entries())
    .map(([city, counts]) => ({
      city,
      present: counts.present,
      late: counts.late,
      leave: counts.leave,
      notCheckedIn: counts.notCheckedIn,
      total: counts.present + counts.late + counts.leave + counts.notCheckedIn,
    }))
    .sort((a, b) => b.total - a.total || a.city.localeCompare(b.city));
}

const EDUCATION_LABELS: Record<EducationLevel, string> = {
  Bachelors: 'Sarjana (S1)',
  Masters: 'Magister (S2)',
  PHD: 'Doktor (S3)',
};

export function computeEducationBreakdown(employees: EmployeeRecord[]): EducationBreakdownItem[] {
  const levels: EducationLevel[] = ['Bachelors', 'Masters', 'PHD'];
  const total = employees.length;

  return levels.map((education) => {
    const matching = employees.filter((e) => e.Education === education);
    return {
      education,
      label: EDUCATION_LABELS[education],
      count: matching.length,
      percentage: total > 0 ? Math.round((matching.length / total) * 100) : 0,
    };
  });
}

export function computePaymentTierBreakdown(
  employees: EmployeeRecord[]
): PaymentTierBreakdownItem[] {
  const tiers: (1 | 2 | 3)[] = [1, 2, 3];
  const total = employees.length;

  return tiers.map((tier) => {
    const matching = employees.filter((e) => Number(e.PaymentTier) === tier);
    return {
      tier,
      label: `Golongan ${tier}`,
      count: matching.length,
      percentage: total > 0 ? Math.round((matching.length / total) * 100) : 0,
    };
  });
}

export function computeAttendanceTrend(
  employees: EmployeeRecord[],
  logs: AttendanceLogRecord[],
  days: 7 | 30 = 7,
  refDate = new Date()
): AttendanceTrendItem[] {
  const result: AttendanceTrendItem[] = [];
  const todayStr = getTodayIsoDate(refDate);

  const byDate = new Map<
    string,
    { present: number; late: number; leave: number; absent: number; notCheckedIn: number }
  >();
  for (const log of logs) {
    const entry = byDate.get(log.date) ?? {
      present: 0,
      late: 0,
      leave: 0,
      absent: 0,
      notCheckedIn: 0,
    };
    if (log.status === 'Hadir') {
      entry.present += 1;
    } else if (log.status === 'Terlambat') {
      entry.late += 1;
    } else if (log.status === 'Sakit' || log.status === 'Izin' || log.status === 'Cuti') {
      entry.leave += 1;
    } else if (log.status === 'Alpa') {
      entry.absent += 1;
    } else {
      entry.notCheckedIn += 1;
    }
    byDate.set(log.date, entry);
  }

  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(refDate);
    dt.setDate(dt.getDate() - i);
    const dateStr = getTodayIsoDate(dt);
    const shortLabel = `${dt.getDate()}/${dt.getMonth() + 1}`;
    const displayDate = formatIndonesianShortDate(dateStr);

    if (dateStr === todayStr && employees.length > 0) {
      const kpi = computeDashboardKpis(employees, refDate);
      result.push({
        date: dateStr,
        shortLabel,
        displayDate,
        present: kpi.presentCount,
        late: kpi.lateCount,
        leave: kpi.leaveSickPermitCount,
        absent: kpi.absentCount,
        notCheckedIn: kpi.notCheckedInCount,
        total: kpi.totalActiveWorkStatus,
      });
      continue;
    }

    const logCounts = byDate.get(dateStr);
    if (logCounts) {
      result.push({
        date: dateStr,
        shortLabel,
        displayDate,
        present: logCounts.present,
        late: logCounts.late,
        leave: logCounts.leave,
        absent: logCounts.absent,
        notCheckedIn: logCounts.notCheckedIn,
        total:
          logCounts.present +
          logCounts.late +
          logCounts.leave +
          logCounts.absent +
          logCounts.notCheckedIn,
      });
    } else {
      result.push({
        date: dateStr,
        shortLabel,
        displayDate,
        present: 0,
        late: 0,
        leave: 0,
        absent: 0,
        notCheckedIn: 0,
        total: 0,
      });
    }
  }

  return result;
}

export function computeAgeGenderDistribution(
  employees: EmployeeRecord[]
): AgeGenderDistributionItem[] {
  const brackets = [
    { label: '18–25 thn', min: 18, max: 25 },
    { label: '26–35 thn', min: 26, max: 35 },
    { label: '36–45 thn', min: 36, max: 45 },
    { label: '46+ thn', min: 46, max: 120 },
  ];

  return brackets
    .map((b) => {
      const matching = employees.filter((e) => e.Age >= b.min && e.Age <= b.max);
      const male = matching.filter((e) => e.Gender === 'Male').length;
      const female = matching.filter((e) => e.Gender === 'Female').length;
      return {
        bracket: b.label,
        male,
        female,
        total: matching.length,
      };
    })
    .filter((item) => item.total > 0);
}

export function computeLeaveAlerts(
  employees: EmployeeRecord[],
  logs: AttendanceLogRecord[],
  minConsecutiveDays = 3,
  refDate = new Date()
): LeaveAlertItem[] {
  const todayStr = getTodayIsoDate(refDate);
  const logsByEmp = new Map<string, AttendanceLogRecord[]>();

  for (const log of logs) {
    const key = log.employeeDocId || log.employeeId;
    const list = logsByEmp.get(key) ?? [];
    list.push(log);
    logsByEmp.set(key, list);
  }

  const alerts: LeaveAlertItem[] = [];

  for (const emp of employees) {
    if (emp.workStatus === 'Nonaktif') continue;
    const onLeaveToday =
      emp.attendanceStatus === 'Cuti' ||
      emp.attendanceStatus === 'Izin' ||
      emp.attendanceStatus === 'Sakit';
    if (!onLeaveToday) continue;

    const empLogs = (logsByEmp.get(emp.id) ?? logsByEmp.get(emp.employeeId) ?? [])
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date));

    let streak = 1;
    let latestNote = emp.attendanceNote || '';

    for (const log of empLogs) {
      if (log.date === todayStr) {
        if (log.note && !latestNote) latestNote = log.note;
        continue;
      }
      if (log.status === 'Cuti' || log.status === 'Izin' || log.status === 'Sakit') {
        streak += 1;
        if (log.note && !latestNote) latestNote = log.note;
      } else {
        break;
      }
    }

    if (streak >= minConsecutiveDays) {
      alerts.push({
        employee: emp,
        consecutiveLeaveDays: streak,
        latestNote: latestNote || 'Belum ada alasan tercatat',
      });
    }
  }

  return alerts.sort((a, b) => b.consecutiveLeaveDays - a.consecutiveLeaveDays);
}

export function computeMonthlyAttendanceReport(
  employees: EmployeeRecord[],
  logs: AttendanceLogRecord[],
  leaveRequests: LeaveRequestRecord[],
  settings: HRSettings = DEFAULT_HR_SETTINGS,
  monthIso: string,
  filters: { city?: string; department?: string } = {},
  refDate = new Date()
): MonthlyReportRow[] {
  if (!/^\d{4}-\d{2}$/.test(monthIso)) return [];
  const [yStr, mStr] = monthIso.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayIso = getTodayIsoDate(refDate);

  const workingDates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${yStr}-${mStr}-${String(d).padStart(2, '0')}`;
    if (iso > todayIso) break; // hanya hitung hingga tanggal hari ini jika bulan berjalan
    if (!getHolidayInfo(iso, settings).isHoliday) {
      workingDates.push(iso);
    }
  }

  const logLookup = new Map<string, AttendanceStatus>();
  for (const log of logs) {
    if (!log.date.startsWith(monthIso)) continue;
    logLookup.set(`${log.employeeDocId}_${log.date}`, log.status);
    logLookup.set(`${log.employeeId}_${log.date}`, log.status);
  }

  const filteredEmployees = employees.filter((emp) => {
    if (emp.workStatus === 'Nonaktif') return false;
    if (filters.city && filters.city !== 'all' && emp.City !== filters.city) return false;
    if (
      filters.department &&
      filters.department !== 'all' &&
      emp.department !== filters.department
    ) {
      return false;
    }
    return true;
  });

  return filteredEmployees.map((emp) => {
    let hadir = 0;
    let terlambat = 0;
    let sakit = 0;
    let izin = 0;
    let cuti = 0;
    let alpa = 0;
    let belumAbsen = 0;

    const approvedLeaves = leaveRequests.filter(
      (lv) =>
        lv.status === 'Disetujui' &&
        (lv.employeeDocId === emp.id || lv.employeeId === emp.employeeId)
    );

    for (const dateStr of workingDates) {
      let status: AttendanceStatus | undefined =
        logLookup.get(`${emp.id}_${dateStr}`) ?? logLookup.get(`${emp.employeeId}_${dateStr}`);

      if (!status && dateStr === todayIso) {
        status = emp.attendanceStatus;
      }

      if (
        (!status || status === 'Belum Absen') &&
        approvedLeaves.some((lv) => dateStr >= lv.startDate && dateStr <= lv.endDate)
      ) {
        status = 'Cuti';
      }

      switch (status) {
        case 'Hadir':
          hadir += 1;
          break;
        case 'Terlambat':
          terlambat += 1;
          break;
        case 'Sakit':
          sakit += 1;
          break;
        case 'Izin':
          izin += 1;
          break;
        case 'Cuti':
          cuti += 1;
          break;
        case 'Alpa':
          alpa += 1;
          break;
        default:
          belumAbsen += 1;
          break;
      }
    }

    const workingDays = workingDates.length;
    const attendanceRate =
      workingDays > 0 ? Math.round(((hadir + terlambat) / workingDays) * 100) : 0;

    return {
      employee: emp,
      workingDays,
      hadir,
      terlambat,
      sakit,
      izin,
      cuti,
      alpa,
      belumAbsen,
      attendanceRate,
    };
  });
}

export function filterEmployees(
  employees: EmployeeRecord[],
  filters: EmployeeFilterState
): EmployeeRecord[] {
  const query = filters.search.trim().toLowerCase();

  return employees.filter((emp) => {
    if (query) {
      const haystacks = [
        emp.employeeName,
        emp.employeeId,
        emp.email,
        emp.jobTitle,
        emp.department,
        emp.City,
      ];
      if (!haystacks.some((h) => (h || '').toLowerCase().includes(query))) {
        return false;
      }
    }

    if (filters.city !== 'all' && emp.City !== filters.city) {
      return false;
    }

    if (filters.education !== 'all' && emp.Education !== filters.education) {
      return false;
    }

    if (filters.paymentTier !== 'all' && String(emp.PaymentTier) !== filters.paymentTier) {
      return false;
    }

    if (filters.department !== 'all' && emp.department !== filters.department) {
      return false;
    }

    if (filters.workStatus !== 'all' && emp.workStatus !== filters.workStatus) {
      return false;
    }

    return true;
  });
}

export function sortEmployees(
  employees: EmployeeRecord[],
  field: EmployeeSortField,
  direction: SortDirection
): EmployeeRecord[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...employees].sort((a, b) => {
    switch (field) {
      case 'employeeName':
        return a.employeeName.localeCompare(b.employeeName, 'id') * factor;
      case 'joiningDate':
        return a.joiningDate.localeCompare(b.joiningDate) * factor;
      case 'ExperienceInCurrentDomain':
        return (a.ExperienceInCurrentDomain - b.ExperienceInCurrentDomain) * factor;
      case 'employeeId':
      default:
        return a.employeeId.localeCompare(b.employeeId, undefined, { numeric: true }) * factor;
    }
  });
}
