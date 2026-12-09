export type EducationLevel = 'Bachelors' | 'Masters' | 'PHD';
export type GenderType = 'Male' | 'Female';
export type EverBenchedType = 'Yes' | 'No';
export type LeaveOrNotFlag = 0 | 1;
export type AttendanceStatus =
  | 'Hadir'
  | 'Terlambat'
  | 'Sakit'
  | 'Izin'
  | 'Cuti'
  | 'Alpa'
  | 'Belum Absen';
export type WorkStatus = 'Aktif' | 'Cuti' | 'Nonaktif';
export type EmploymentType = 'Tetap' | 'Kontrak' | 'Magang';
export type UserRole = 'admin';
export type LeaveRequestStatus = 'Menunggu' | 'Disetujui' | 'Ditolak';
export type LeaveRequestType =
  | 'Cuti Tahunan'
  | 'Sakit'
  | 'Cuti Melahirkan'
  | 'Izin'
  | 'Cuti Tanpa Gaji';

export interface HolidayDate {
  date: string; // YYYY-MM-DD
  name: string;
}

export interface HRSettings {
  workStartTime: string; // HH:mm default '08:00'
  lateThresholdTime: string; // HH:mm default '08:15'
  workingDays: number[]; // 0=Minggu .. 6=Sabtu, default [1,2,3,4,5]
  holidays: HolidayDate[];
  branches: string[];
  departments: string[];
}

export interface EmployeeRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  email: string;
  phone: string;
  department: string;
  jobTitle: string;
  employmentType: EmploymentType;
  workStatus: WorkStatus;
  annualLeaveQuota: number; // default 12
  contractEndDate: string; // YYYY-MM-DD or ''
  photoUrl: string;
  birthDate: string; // YYYY-MM-DD
  joiningDate: string; // YYYY-MM-DD
  Education: EducationLevel;
  JoiningYear: number;
  City: string;
  PaymentTier: 1 | 2 | 3;
  Age: number;
  Gender: GenderType;
  EverBenched: EverBenchedType;
  ExperienceInCurrentDomain: number;
  LeaveOrNot: LeaveOrNotFlag;
  attendanceStatus: AttendanceStatus;
  lastCheckInTime: string; // HH:mm or ''
  attendanceNote: string;
  ownerId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EmployeeFormInput = Omit<
  EmployeeRecord,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

export interface AttendanceLogRecord {
  id: string;
  employeeDocId: string;
  employeeId: string;
  employeeName: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkInTime: string; // HH:mm or ''
  note: string;
  ownerId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaveRequestRecord {
  id: string;
  employeeDocId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  leaveType: LeaveRequestType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  durationDays: number;
  reason: string;
  status: LeaveRequestStatus;
  reviewedBy: string;
  reviewedAt: string;
  ownerId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  actorLabel: string;
  action: string;
  category: 'attendance' | 'employee' | 'leave' | 'settings';
  timestamp: string; // ISO string
  ownerId?: string;
  createdAt?: unknown;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmployeeFilterState {
  search: string;
  city: string;
  education: string;
  paymentTier: string;
  workStatus: 'all' | WorkStatus;
  department: string;
}

export type EmployeeSortField =
  | 'employeeId'
  | 'employeeName'
  | 'joiningDate'
  | 'ExperienceInCurrentDomain';

export type SortDirection = 'asc' | 'desc';

export interface DashboardKpis {
  totalEmployees: number;
  totalActiveWorkStatus: number;
  presentCount: number;
  lateCount: number;
  leaveSickPermitCount: number; // Cuti + Izin + Sakit
  absentCount: number; // Alpa
  notCheckedInCount: number;
  presentRate: number;
  lateRate: number;
  leaveRate: number;
  notCheckedInRate: number;
  newHiresThisMonth: number;
  expiringContractsCount: number;
}

export interface ExpiringContractItem {
  employee: EmployeeRecord;
  daysRemaining: number;
}

export interface CityDistributionItem {
  city: string;
  present: number;
  late: number;
  leave: number;
  notCheckedIn: number;
  total: number;
}

export interface EducationBreakdownItem {
  education: EducationLevel;
  label: string;
  count: number;
  percentage: number;
}

export interface PaymentTierBreakdownItem {
  tier: 1 | 2 | 3;
  label: string;
  count: number;
  percentage: number;
}

export interface AttendanceTrendItem {
  date: string;
  shortLabel: string;
  displayDate: string;
  present: number;
  late: number;
  leave: number;
  absent: number;
  notCheckedIn: number;
  total: number;
}

export interface AgeGenderDistributionItem {
  bracket: string;
  male: number;
  female: number;
  total: number;
}

export interface LeaveAlertItem {
  employee: EmployeeRecord;
  consecutiveLeaveDays: number;
  latestNote: string;
}

export interface MonthlyReportRow {
  employee: EmployeeRecord;
  workingDays: number;
  hadir: number;
  terlambat: number;
  sakit: number;
  izin: number;
  cuti: number;
  alpa: number;
  belumAbsen: number;
  attendanceRate: number; // 0..100
}
