import type {
  AttendanceStatus,
  EmployeeFormInput,
  EmployeeRecord,
  EmploymentType,
  HRSettings,
  LeaveOrNotFlag,
  LeaveRequestRecord,
  LeaveRequestType,
  WorkStatus,
} from '../types/employee';

export const CANONICAL_CITIES = [
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Yogyakarta',
  'Medan',
  'Semarang',
  'Makassar',
] as const;

export const CANONICAL_DEPARTMENTS = [
  'Teknologi Informasi',
  'Produk & Desain',
  'Sumber Daya Manusia',
  'Keuangan & Akuntansi',
  'Operasional',
  'Pemasaran & Penjualan',
] as const;

export const DEFAULT_HOLIDAYS = [
  // 2026 — Hari Libur Nasional & Cuti Bersama Indonesia
  { date: '2026-01-01', name: 'Tahun Baru 2026 Masehi' },
  { date: '2026-01-16', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2026-02-16', name: 'Cuti Bersama Tahun Baru Imlek' },
  { date: '2026-02-17', name: 'Tahun Baru Imlek 2577 Kongzili' },
  { date: '2026-03-18', name: 'Cuti Bersama Hari Suci Nyepi' },
  { date: '2026-03-19', name: 'Hari Suci Nyepi (Tahun Baru Saka 1948)' },
  { date: '2026-03-20', name: 'Cuti Bersama Hari Raya Idulfitri' },
  { date: '2026-03-21', name: 'Hari Raya Idulfitri 1447 Hijriah' },
  { date: '2026-03-22', name: 'Hari Raya Idulfitri 1447 H (Hari Kedua)' },
  { date: '2026-03-23', name: 'Cuti Bersama Hari Raya Idulfitri' },
  { date: '2026-03-24', name: 'Cuti Bersama Hari Raya Idulfitri' },
  { date: '2026-04-03', name: 'Wafat Yesus Kristus' },
  { date: '2026-04-05', name: 'Kebangkitan Yesus Kristus (Paskah)' },
  { date: '2026-05-01', name: 'Hari Buruh Internasional' },
  { date: '2026-05-14', name: 'Kenaikan Yesus Kristus' },
  { date: '2026-05-15', name: 'Cuti Bersama Kenaikan Yesus Kristus' },
  { date: '2026-05-27', name: 'Hari Raya Iduladha 1447 Hijriah' },
  { date: '2026-05-28', name: 'Cuti Bersama Hari Raya Iduladha' },
  { date: '2026-05-31', name: 'Hari Raya Waisak 2570 BE' },
  { date: '2026-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2026-06-16', name: 'Tahun Baru Islam 1448 Hijriah' },
  { date: '2026-08-17', name: 'Hari Kemerdekaan RI ke-81' },
  { date: '2026-08-25', name: 'Maulid Nabi Muhammad SAW' },
  { date: '2026-12-24', name: 'Cuti Bersama Hari Raya Natal' },
  { date: '2026-12-25', name: 'Hari Raya Natal' },
  // Awal 2027 — Hari Libur Nasional & Cuti Bersama Indonesia
  { date: '2027-01-01', name: 'Tahun Baru 2027 Masehi' },
  { date: '2027-01-05', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2027-02-06', name: 'Tahun Baru Imlek 2578 Kongzili' },
  { date: '2027-03-08', name: 'Hari Suci Nyepi (Tahun Baru Saka 1949)' },
  { date: '2027-03-10', name: 'Hari Raya Idulfitri 1448 Hijriah' },
  { date: '2027-03-11', name: 'Hari Raya Idulfitri 1448 H (Hari Kedua)' },
  { date: '2027-03-12', name: 'Cuti Bersama Hari Raya Idulfitri' },
  { date: '2027-03-26', name: 'Wafat Yesus Kristus' },
  { date: '2027-05-01', name: 'Hari Buruh Internasional' },
  { date: '2027-05-06', name: 'Kenaikan Yesus Kristus' },
  { date: '2027-05-17', name: 'Hari Raya Iduladha 1448 Hijriah' },
  { date: '2027-05-20', name: 'Hari Raya Waisak 2571 BE' },
  { date: '2027-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2027-06-06', name: 'Tahun Baru Islam 1449 Hijriah' },
];

const LEGACY_4_HOLIDAY_DATES = new Set(['2026-01-01', '2026-05-01', '2026-08-17', '2026-12-25']);

export function upgradeLegacyDefaultHolidays(
  holidays: Array<{ date: string; name: string }>
): Array<{ date: string; name: string }> {
  if (
    holidays.length === 4 &&
    holidays.every((h) => LEGACY_4_HOLIDAY_DATES.has(h.date))
  ) {
    return [...DEFAULT_HOLIDAYS];
  }
  return holidays;
}

export const DEFAULT_HR_SETTINGS: HRSettings = {
  workStartTime: '08:00',
  lateThresholdTime: '08:15',
  workingDays: [1, 2, 3, 4, 5],
  holidays: DEFAULT_HOLIDAYS,
  branches: [...CANONICAL_CITIES],
  departments: [...CANONICAL_DEPARTMENTS],
};

export const DAY_OF_WEEK_LABELS: Array<{ day: number; short: string; label: string }> = [
  { day: 1, short: 'Sen', label: 'Senin' },
  { day: 2, short: 'Sel', label: 'Selasa' },
  { day: 3, short: 'Rab', label: 'Rabu' },
  { day: 4, short: 'Kam', label: 'Kamis' },
  { day: 5, short: 'Jum', label: 'Jumat' },
  { day: 6, short: 'Sab', label: 'Sabtu' },
  { day: 0, short: 'Min', label: 'Minggu' },
];

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const FULL_MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const NON_PRESENT_STATUSES: ReadonlySet<AttendanceStatus> = new Set([
  'Terlambat',
  'Sakit',
  'Izin',
  'Cuti',
  'Alpa',
]);

export const LEAVE_STATUSES: ReadonlySet<AttendanceStatus> = new Set(['Sakit', 'Izin', 'Cuti']);

export const EMPLOYEE_CONSTRAINTS = {
  employeeId: {
    minLength: 3,
    maxLength: 32,
    pattern: /^[A-Za-z0-9_-]+$/,
  },
  employeeName: {
    minLength: 2,
    maxLength: 100,
  },
  email: {
    maxLength: 120,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  phone: {
    maxLength: 30,
    pattern: /^[0-9+\-\s()]{8,25}$/,
  },
  department: {
    minLength: 2,
    maxLength: 60,
  },
  jobTitle: {
    minLength: 2,
    maxLength: 80,
  },
  photoUrl: {
    maxLength: 16384,
  },
  city: {
    minLength: 2,
    maxLength: 50,
  },
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  joiningYear: {
    min: 2000,
    max: 2030,
  },
  age: {
    min: 18,
    max: 80,
  },
  experience: {
    min: 0,
    max: 50,
  },
  annualLeaveQuota: {
    min: 0,
    max: 60,
    default: 12,
  },
  noteMaxLength: 200,
  checkInTimePattern: /^([01]\d|2[0-3]):[0-5]\d$/,
  educationEnum: ['Bachelors', 'Masters', 'PHD'] as const,
  paymentTierEnum: [1, 2, 3] as const,
  genderEnum: ['Male', 'Female'] as const,
  everBenchedEnum: ['Yes', 'No'] as const,
  employmentTypeEnum: ['Tetap', 'Kontrak', 'Magang'] as const,
  workStatusEnum: ['Aktif', 'Cuti', 'Nonaktif'] as const,
  leaveOrNotEnum: [0, 1] as const,
  attendanceStatusEnum: [
    'Hadir',
    'Terlambat',
    'Sakit',
    'Izin',
    'Cuti',
    'Alpa',
    'Belum Absen',
  ] as const,
  leaveRequestTypeEnum: [
    'Cuti Tahunan',
    'Sakit',
    'Cuti Melahirkan',
    'Izin',
    'Cuti Tanpa Gaji',
  ] as const,
} as const;

export function getTodayIsoDate(refDate = new Date()): string {
  const year = refDate.getFullYear();
  const month = String(refDate.getMonth() + 1).padStart(2, '0');
  const day = String(refDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthIso(refDate = new Date()): string {
  const year = refDate.getFullYear();
  const month = String(refDate.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getCurrentTimeHHmm(refDate = new Date()): string {
  const hours = String(refDate.getHours()).padStart(2, '0');
  const mins = String(refDate.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}

/**
 * Format YYYY-MM-DD menjadi format tanggal Indonesia yang seragam: "2 Jan 2021" atau "6 Des 2026".
 */
export function formatIndonesianDate(isoDate: string): string {
  if (!isoDate || !EMPLOYEE_CONSTRAINTS.datePattern.test(isoDate)) return isoDate || '-';
  const [year, monthStr, dayStr] = isoDate.split('-');
  const monthIndex = Number(monthStr) - 1;
  const day = Number(dayStr);
  const monthLabel = SHORT_MONTHS_ID[monthIndex];
  if (!monthLabel || !day) return isoDate;
  return `${day} ${monthLabel} ${year}`;
}

/**
 * Format YYYY-MM menjadi "Desember 2026".
 */
export function formatIndonesianMonthYear(monthIso: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthIso)) return monthIso;
  const [year, monthStr] = monthIso.split('-');
  const label = FULL_MONTHS_ID[Number(monthStr) - 1];
  return label ? `${label} ${year}` : monthIso;
}

/**
 * Format YYYY-MM-DD menjadi label singkat tanpa tahun: "6 Des".
 */
export function formatIndonesianShortDate(isoDate: string): string {
  if (!isoDate || !EMPLOYEE_CONSTRAINTS.datePattern.test(isoDate)) return isoDate || '-';
  const [, monthStr, dayStr] = isoDate.split('-');
  const monthIndex = Number(monthStr) - 1;
  const day = Number(dayStr);
  const monthLabel = SHORT_MONTHS_ID[monthIndex];
  if (!monthLabel || !day) return isoDate;
  return `${day} ${monthLabel}`;
}

/**
 * Format ISO timestamp menjadi "6 Des 2026, 08:15".
 */
export function formatIndonesianDateTime(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  const datePart = formatIndonesianDate(getTodayIsoDate(dt));
  const timePart = getCurrentTimeHHmm(dt);
  return `${datePart}, ${timePart}`;
}

export function isNonPresentStatus(status: AttendanceStatus): boolean {
  return NON_PRESENT_STATUSES.has(status);
}

export function isLeaveOrAbsenceStatus(status: AttendanceStatus): boolean {
  return status === 'Sakit' || status === 'Izin' || status === 'Cuti' || status === 'Alpa';
}

export function normalizeLegacyAttendanceStatus(
  rawStatus: unknown,
  leaveFlag?: number
): AttendanceStatus {
  if (rawStatus === 'Cuti/Izin') return 'Cuti';
  if (
    typeof rawStatus === 'string' &&
    EMPLOYEE_CONSTRAINTS.attendanceStatusEnum.includes(rawStatus as AttendanceStatus)
  ) {
    return rawStatus as AttendanceStatus;
  }
  return leaveFlag === 1 ? 'Cuti' : 'Belum Absen';
}

export function normalizeAttendanceNoteForStatus(
  status: AttendanceStatus,
  rawNote: string | undefined
): string {
  if (!isNonPresentStatus(status)) return '';
  return String(rawNote ?? '').trim().slice(0, EMPLOYEE_CONSTRAINTS.noteMaxLength);
}

/**
 * Menentukan status kehadiran otomatis berdasarkan jam masuk dan batas terlambat.
 */
export function resolveCheckInStatus(
  checkInTime: string,
  lateThresholdTime = DEFAULT_HR_SETTINGS.lateThresholdTime
): 'Hadir' | 'Terlambat' {
  if (
    !EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(checkInTime) ||
    !EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(lateThresholdTime)
  ) {
    return 'Hadir';
  }
  return checkInTime > lateThresholdTime ? 'Terlambat' : 'Hadir';
}

export function getHolidayInfo(
  isoDate: string,
  settings: HRSettings = DEFAULT_HR_SETTINGS
): { isHoliday: boolean; reason: string } {
  if (!EMPLOYEE_CONSTRAINTS.datePattern.test(isoDate)) {
    return { isHoliday: false, reason: '' };
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayOfWeek = dt.getDay();

  const national = settings.holidays.find((h) => h.date === isoDate);
  if (national) {
    return {
      isHoliday: true,
      reason: national.name ? `Tanggal Merah: ${national.name}` : 'Hari Libur Nasional',
    };
  }

  const workingDays =
    settings.workingDays && settings.workingDays.length > 0
      ? settings.workingDays
      : DEFAULT_HR_SETTINGS.workingDays;

  if (!workingDays.includes(dayOfWeek)) {
    const dayMeta = DAY_OF_WEEK_LABELS.find((item) => item.day === dayOfWeek);
    return {
      isHoliday: true,
      reason: `Akhir Pekan (${dayMeta?.label ?? 'Libur'})`,
    };
  }

  return { isHoliday: false, reason: '' };
}

export function enumerateIsoDates(startDate: string, endDate: string): string[] {
  if (
    !EMPLOYEE_CONSTRAINTS.datePattern.test(startDate) ||
    !EMPLOYEE_CONSTRAINTS.datePattern.test(endDate) ||
    endDate < startDate
  ) {
    return [];
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const dates: string[] = [];
  let guard = 0;
  while (cursor <= end && guard < 366) {
    dates.push(getTodayIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

export function calculateLeaveDurationDays(
  startDate: string,
  endDate: string,
  settings: HRSettings = DEFAULT_HR_SETTINGS
): number {
  const allDates = enumerateIsoDates(startDate, endDate);
  if (allDates.length === 0) return 0;
  const workingDates = allDates.filter((d) => !getHolidayInfo(d, settings).isHoliday);
  return workingDates.length > 0 ? workingDates.length : allDates.length;
}

export function hasLeaveDateConflict(
  existingRequests: LeaveRequestRecord[],
  employeeDocId: string,
  startDate: string,
  endDate: string,
  excludeRequestId?: string
): LeaveRequestRecord | null {
  for (const req of existingRequests) {
    if (req.id === excludeRequestId) continue;
    if (req.employeeDocId !== employeeDocId) continue;
    if (req.status === 'Ditolak') continue;
    if (req.startDate <= endDate && req.endDate >= startDate) {
      return req;
    }
  }
  return null;
}

export function calculateRemainingAnnualLeave(
  employee: Pick<EmployeeRecord, 'id' | 'employeeId' | 'annualLeaveQuota'>,
  leaveRequests: LeaveRequestRecord[],
  year = new Date().getFullYear(),
  settings: HRSettings = DEFAULT_HR_SETTINGS
): { quota: number; used: number; remaining: number } {
  const quota = Number.isFinite(employee.annualLeaveQuota)
    ? employee.annualLeaveQuota
    : EMPLOYEE_CONSTRAINTS.annualLeaveQuota.default;
  const yearPrefix = `${year}-`;
  let used = 0;

  for (const req of leaveRequests) {
    if (req.employeeDocId !== employee.id && req.employeeId !== employee.employeeId) continue;
    if (req.status !== 'Disetujui') continue;
    if (req.leaveType !== 'Cuti Tahunan') continue;
    if (!req.startDate.startsWith(yearPrefix) && !req.endDate.startsWith(yearPrefix)) continue;

    const days =
      req.durationDays && req.durationDays > 0
        ? req.durationDays
        : calculateLeaveDurationDays(req.startDate, req.endDate, settings);
    used += days;
  }

  return {
    quota,
    used,
    remaining: Math.max(0, quota - used),
  };
}

export function normalizeIndonesianPhone(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('+62')) return cleaned;
  const digits = cleaned.replace(/[^\d]/g, '');
  if (!digits) return cleaned;
  if (digits.startsWith('62')) {
    return `+${digits}`;
  }
  if (digits.startsWith('0')) {
    return `+62 ${digits.slice(1)}`;
  }
  return `+62 ${digits}`;
}

export function calculateAgeFromBirthDate(birthDate: string, refDate = new Date()): number {
  if (!EMPLOYEE_CONSTRAINTS.datePattern.test(birthDate)) return 0;
  const [y, m, d] = birthDate.split('-').map(Number);
  if (!y || !m || !d) return 0;
  let age = refDate.getFullYear() - y;
  const monthDiff = refDate.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && refDate.getDate() < d)) {
    age -= 1;
  }
  return age;
}

export function calculateTenureYears(joiningDate: string, refDate = new Date()): number {
  if (!EMPLOYEE_CONSTRAINTS.datePattern.test(joiningDate)) return 0;
  const [y, m, d] = joiningDate.split('-').map(Number);
  if (!y || !m || !d) return 0;
  let years = refDate.getFullYear() - y;
  const monthDiff = refDate.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && refDate.getDate() < d)) {
    years -= 1;
  }
  return Math.max(0, years);
}

export function normalizeCityName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  const matchedCanonical = CANONICAL_CITIES.find((c) => c.toLowerCase() === lower);
  if (matchedCanonical) return matchedCanonical;
  return cleaned
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''))
    .join(' ');
}

export function isValidPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > EMPLOYEE_CONSTRAINTS.photoUrl.maxLength) return false;
  if (/^https:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

export interface ValidationOptions {
  existingEmployees?: Pick<EmployeeRecord, 'id' | 'employeeId'>[];
  editingDocId?: string | null;
  referenceDate?: Date;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof EmployeeFormInput, string>>;
}

export function validateEmployeeInput(
  input: EmployeeFormInput,
  options: ValidationOptions = {}
): ValidationResult {
  const errors: Partial<Record<keyof EmployeeFormInput, string>> = {};
  const refDate = options.referenceDate ?? new Date();

  const empId = String(input.employeeId ?? '').trim();
  if (
    empId.length < EMPLOYEE_CONSTRAINTS.employeeId.minLength ||
    empId.length > EMPLOYEE_CONSTRAINTS.employeeId.maxLength ||
    !EMPLOYEE_CONSTRAINTS.employeeId.pattern.test(empId)
  ) {
    errors.employeeId = 'ID Karyawan wajib 3–32 karakter (huruf, angka, "-", atau "_").';
  } else if (options.existingEmployees && options.existingEmployees.length > 0) {
    const duplicate = options.existingEmployees.find(
      (e) =>
        e.employeeId.trim().toLowerCase() === empId.toLowerCase() &&
        e.id !== options.editingDocId
    );
    if (duplicate) {
      errors.employeeId = `ID Karyawan "${empId}" sudah digunakan. Gunakan ID lain.`;
    }
  }

  const empName = String(input.employeeName ?? '').trim();
  if (
    empName.length < EMPLOYEE_CONSTRAINTS.employeeName.minLength ||
    empName.length > EMPLOYEE_CONSTRAINTS.employeeName.maxLength
  ) {
    errors.employeeName = 'Nama lengkap wajib diisi (2–100 karakter).';
  }

  const email = String(input.email ?? '').trim();
  if (!email) {
    errors.email = 'Alamat email wajib diisi.';
  } else if (
    email.length > EMPLOYEE_CONSTRAINTS.email.maxLength ||
    !EMPLOYEE_CONSTRAINTS.email.pattern.test(email)
  ) {
    errors.email = 'Format email tidak valid (contoh: nama@perusahaan.co.id).';
  }

  const phone = String(input.phone ?? '').trim();
  if (!phone) {
    errors.phone = 'Nomor HP wajib diisi.';
  } else if (
    phone.length > EMPLOYEE_CONSTRAINTS.phone.maxLength ||
    !EMPLOYEE_CONSTRAINTS.phone.pattern.test(phone)
  ) {
    errors.phone = 'Nomor HP harus 8–25 karakter angka (contoh: +62 812-0000-0000).';
  }

  const department = String(input.department ?? '').trim();
  if (
    department.length < EMPLOYEE_CONSTRAINTS.department.minLength ||
    department.length > EMPLOYEE_CONSTRAINTS.department.maxLength
  ) {
    errors.department = 'Departemen wajib dipilih (2–60 karakter).';
  }

  const jobTitle = String(input.jobTitle ?? '').trim();
  if (
    jobTitle.length < EMPLOYEE_CONSTRAINTS.jobTitle.minLength ||
    jobTitle.length > EMPLOYEE_CONSTRAINTS.jobTitle.maxLength
  ) {
    errors.jobTitle = 'Jabatan wajib diisi (2–80 karakter).';
  }

  if (!EMPLOYEE_CONSTRAINTS.employmentTypeEnum.includes(input.employmentType as EmploymentType)) {
    errors.employmentType = 'Status kontrak harus Tetap, Kontrak, atau Magang.';
  }

  if (!EMPLOYEE_CONSTRAINTS.workStatusEnum.includes(input.workStatus as WorkStatus)) {
    errors.workStatus = 'Status kerja harus Aktif, Cuti, atau Nonaktif.';
  }

  const quota = Number(input.annualLeaveQuota);
  if (
    !Number.isInteger(quota) ||
    quota < EMPLOYEE_CONSTRAINTS.annualLeaveQuota.min ||
    quota > EMPLOYEE_CONSTRAINTS.annualLeaveQuota.max
  ) {
    errors.annualLeaveQuota = 'Kuota cuti tahunan harus antara 0 hingga 60 hari.';
  }

  const contractEndDate = String(input.contractEndDate ?? '').trim();
  if (contractEndDate) {
    if (!EMPLOYEE_CONSTRAINTS.datePattern.test(contractEndDate)) {
      errors.contractEndDate = 'Tanggal berakhir kontrak harus berformat YYYY-MM-DD.';
    } else if (
      EMPLOYEE_CONSTRAINTS.datePattern.test(String(input.joiningDate ?? '').trim()) &&
      contractEndDate < String(input.joiningDate).trim()
    ) {
      errors.contractEndDate =
        'Tanggal berakhir kontrak tidak boleh lebih awal dari tanggal bergabung.';
    }
  }

  if (!isValidPhotoUrl(String(input.photoUrl ?? ''))) {
    errors.photoUrl = 'Foto harus berupa unggahan gambar PNG/JPG/WebP yang valid.';
  }

  if (!EMPLOYEE_CONSTRAINTS.educationEnum.includes(input.Education)) {
    errors.Education = 'Pendidikan wajib dipilih (Sarjana, Magister, atau Doktor).';
  }

  const birthDate = String(input.birthDate ?? '').trim();
  let computedAge = Number(input.Age);
  if (!EMPLOYEE_CONSTRAINTS.datePattern.test(birthDate)) {
    errors.birthDate = 'Tanggal lahir wajib diisi dengan format YYYY-MM-DD.';
  } else {
    computedAge = calculateAgeFromBirthDate(birthDate, refDate);
    if (computedAge < EMPLOYEE_CONSTRAINTS.age.min || computedAge > EMPLOYEE_CONSTRAINTS.age.max) {
      errors.birthDate = `Usia dari tanggal lahir harus ${EMPLOYEE_CONSTRAINTS.age.min}–${EMPLOYEE_CONSTRAINTS.age.max} tahun (saat ini ${computedAge} thn).`;
    }
  }

  const joiningDate = String(input.joiningDate ?? '').trim();
  let joiningYear = Number(input.JoiningYear);
  if (!EMPLOYEE_CONSTRAINTS.datePattern.test(joiningDate)) {
    errors.joiningDate = 'Tanggal bergabung wajib diisi dengan format YYYY-MM-DD.';
  } else {
    joiningYear = Number(joiningDate.slice(0, 4));
    if (
      joiningYear < EMPLOYEE_CONSTRAINTS.joiningYear.min ||
      joiningYear > EMPLOYEE_CONSTRAINTS.joiningYear.max
    ) {
      errors.joiningDate = 'Tahun bergabung harus antara 2000 hingga 2030.';
    } else if (EMPLOYEE_CONSTRAINTS.datePattern.test(birthDate)) {
      const birthYear = Number(birthDate.slice(0, 4));
      if (joiningYear - birthYear < 16) {
        errors.joiningDate = 'Tanggal bergabung minimal 16 tahun setelah tanggal lahir.';
      }
    }
  }

  const city = normalizeCityName(String(input.City ?? ''));
  if (
    city.length < EMPLOYEE_CONSTRAINTS.city.minLength ||
    city.length > EMPLOYEE_CONSTRAINTS.city.maxLength
  ) {
    errors.City = 'Cabang kantor wajib dipilih.';
  }

  const tier = Number(input.PaymentTier);
  if (![1, 2, 3].includes(tier)) {
    errors.PaymentTier = 'Golongan wajib dipilih (Golongan 1, 2, atau 3).';
  }

  if (
    !Number.isInteger(computedAge) ||
    computedAge < EMPLOYEE_CONSTRAINTS.age.min ||
    computedAge > EMPLOYEE_CONSTRAINTS.age.max
  ) {
    errors.Age = 'Usia karyawan harus antara 18 hingga 80 tahun.';
  }

  if (!EMPLOYEE_CONSTRAINTS.genderEnum.includes(input.Gender)) {
    errors.Gender = 'Jenis kelamin wajib dipilih.';
  }

  const exp = Number(input.ExperienceInCurrentDomain);
  if (
    !Number.isInteger(exp) ||
    exp < EMPLOYEE_CONSTRAINTS.experience.min ||
    exp > EMPLOYEE_CONSTRAINTS.experience.max
  ) {
    errors.ExperienceInCurrentDomain = 'Pengalaman sebelumnya harus 0–50 tahun.';
  }

  if (!EMPLOYEE_CONSTRAINTS.attendanceStatusEnum.includes(input.attendanceStatus)) {
    errors.attendanceStatus = 'Status kehadiran tidak valid.';
  }

  const note = String(input.attendanceNote ?? '').trim();
  if (note.length > EMPLOYEE_CONSTRAINTS.noteMaxLength) {
    errors.attendanceNote = 'Catatan maksimal 200 karakter.';
  }

  const checkIn = String(input.lastCheckInTime ?? '').trim();
  if (checkIn && !EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(checkIn)) {
    errors.lastCheckInTime = 'Format jam masuk harus HH:MM (contoh: 08:00).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeEmployeeInput(
  input: EmployeeFormInput,
  refDate = new Date()
): EmployeeFormInput {
  const attendanceStatus = normalizeLegacyAttendanceStatus(
    input.attendanceStatus,
    Number(input.LeaveOrNot)
  );

  const leaveOrNot: LeaveOrNotFlag = isLeaveOrAbsenceStatus(attendanceStatus) ? 1 : 0;

  const workStatus: WorkStatus = EMPLOYEE_CONSTRAINTS.workStatusEnum.includes(input.workStatus)
    ? input.workStatus
    : attendanceStatus === 'Cuti'
      ? 'Cuti'
      : 'Aktif';

  const birthDate = EMPLOYEE_CONSTRAINTS.datePattern.test(String(input.birthDate ?? '').trim())
    ? String(input.birthDate).trim()
    : `${refDate.getFullYear() - Math.max(18, Math.min(80, Math.trunc(Number(input.Age) || 28)))}-01-15`;

  const joiningDate = EMPLOYEE_CONSTRAINTS.datePattern.test(String(input.joiningDate ?? '').trim())
    ? String(input.joiningDate).trim()
    : `${Math.max(2000, Math.min(2030, Math.trunc(Number(input.JoiningYear) || 2022)))}-01-15`;

  const rawContractEnd = String(input.contractEndDate ?? '').trim();
  const contractEndDate = EMPLOYEE_CONSTRAINTS.datePattern.test(rawContractEnd)
    ? rawContractEnd
    : '';

  const derivedAge = calculateAgeFromBirthDate(birthDate, refDate);
  const derivedJoinYear = Number(joiningDate.slice(0, 4));
  const rawCity = normalizeCityName(String(input.City ?? ''));

  const isPresentClock = attendanceStatus === 'Hadir' || attendanceStatus === 'Terlambat';
  const lastCheckInTime = !isPresentClock
    ? ''
    : EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(String(input.lastCheckInTime ?? '').trim())
      ? String(input.lastCheckInTime).trim()
      : attendanceStatus === 'Terlambat'
        ? '08:25'
        : '08:00';

  const cleanPhoto = String(input.photoUrl ?? '').trim();
  const annualLeaveQuota = Number.isFinite(Number(input.annualLeaveQuota))
    ? Math.max(0, Math.min(60, Math.trunc(Number(input.annualLeaveQuota))))
    : EMPLOYEE_CONSTRAINTS.annualLeaveQuota.default;

  return {
    employeeId: String(input.employeeId ?? '').trim().slice(0, EMPLOYEE_CONSTRAINTS.employeeId.maxLength),
    employeeName: String(input.employeeName ?? '').trim().slice(0, EMPLOYEE_CONSTRAINTS.employeeName.maxLength),
    email: String(input.email ?? '').trim().toLowerCase().slice(0, EMPLOYEE_CONSTRAINTS.email.maxLength),
    phone: normalizeIndonesianPhone(String(input.phone ?? '')).slice(0, EMPLOYEE_CONSTRAINTS.phone.maxLength),
    department: String(input.department ?? 'Operasional').trim().slice(0, EMPLOYEE_CONSTRAINTS.department.maxLength),
    jobTitle: String(input.jobTitle ?? 'Staf').trim().slice(0, EMPLOYEE_CONSTRAINTS.jobTitle.maxLength),
    employmentType: EMPLOYEE_CONSTRAINTS.employmentTypeEnum.includes(input.employmentType)
      ? input.employmentType
      : 'Tetap',
    workStatus,
    annualLeaveQuota,
    contractEndDate,
    photoUrl: isValidPhotoUrl(cleanPhoto) ? cleanPhoto : '',
    birthDate,
    joiningDate,
    Education: input.Education,
    JoiningYear: derivedJoinYear,
    City: rawCity.slice(0, EMPLOYEE_CONSTRAINTS.city.maxLength),
    PaymentTier: (Number(input.PaymentTier) === 1 ? 1 : Number(input.PaymentTier) === 2 ? 2 : 3) as 1 | 2 | 3,
    Age: derivedAge,
    Gender: input.Gender,
    EverBenched: input.EverBenched === 'Yes' ? 'Yes' : 'No',
    ExperienceInCurrentDomain: Math.max(0, Math.min(50, Math.trunc(Number(input.ExperienceInCurrentDomain) || 0))),
    LeaveOrNot: leaveOrNot,
    attendanceStatus,
    lastCheckInTime,
    attendanceNote: normalizeAttendanceNoteForStatus(attendanceStatus, input.attendanceNote),
  };
}

export function isValidFirestoreDocId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function isValidLeaveType(val: string): val is LeaveRequestType {
  return EMPLOYEE_CONSTRAINTS.leaveRequestTypeEnum.includes(val as LeaveRequestType);
}
