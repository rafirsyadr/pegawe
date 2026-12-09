import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  HardDrive,
  Info,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { ActivityLogPage } from './components/ActivityLogPage';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { AttendanceLeaveTab } from './components/AttendanceLeaveTab';
import { AuthModal } from './components/AuthModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EmployeeDetailDrawer } from './components/EmployeeDetailDrawer';
import { DEFAULT_FILTERS, EmployeeManagement } from './components/EmployeeManagement';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar, type AppTab } from './components/Navbar';
import { ReportsTab } from './components/ReportsTab';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar } from './components/Sidebar';
import { auth } from './firebase.js';
import {
  batchDeleteEmployeesInFirestore,
  batchImportEmployeesToFirestore,
  batchUpdateAttendanceInFirestore,
  createAuditLogInFirestore,
  createEmployeeInFirestore,
  createLeaveRequestInFirestore,
  deleteEmployeeInFirestore,
  ensureUserProfile,
  isRegisteredAdminEmail,
  resetEmployeesInFirestore,
  reviewLeaveRequestInFirestore,
  saveHRSettingsInFirestore,
  subscribeToAttendanceLogs,
  subscribeToAuditLogs,
  subscribeToEmployees,
  subscribeToHRSettings,
  subscribeToLeaveRequests,
  syncApprovedLeaveToAttendanceInFirestore,
  updateAttendanceInFirestore,
  updateEmployeeInFirestore,
} from './services/employeeService';
import type {
  AttendanceLogRecord,
  AttendanceStatus,
  AuditLogRecord,
  EmployeeFilterState,
  EmployeeFormInput,
  EmployeeRecord,
  HRSettings,
  LeaveRequestRecord,
  LeaveRequestStatus,
  LeaveRequestType,
  WorkStatus,
} from './types/employee';
import {
  DEFAULT_HR_SETTINGS,
  enumerateIsoDates,
  formatIndonesianDate,
  getHolidayInfo,
  getTodayIsoDate,
  isLeaveOrAbsenceStatus,
  normalizeAttendanceNoteForStatus,
  sanitizeEmployeeInput,
  upgradeLegacyDefaultHolidays,
} from './utils/employeeValidation';
import {
  buildBackupPayload,
  parseAndValidateBackupPayload,
  type PegaweBackupPayload,
} from './utils/backupData';
import {
  buildSampleAttendanceLogs,
  buildSampleAuditLogs,
  buildSampleLeaveRequests,
  getKaggleSample30,
} from './utils/kaggleData';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
  undoLabel?: string;
  onUndo?: () => Promise<void> | void;
}

const STORAGE_EMPLOYEES_KEY = 'pegawe_employees_v3';
const STORAGE_LOGS_KEY = 'pegawe_attendance_logs_v3';
const STORAGE_LEAVE_REQUESTS_KEY = 'pegawe_leave_requests_v3';
const STORAGE_AUDIT_LOGS_KEY = 'pegawe_audit_logs_v3';
const STORAGE_HR_SETTINGS_KEY = 'pegawe_hr_settings_v3';
const STORAGE_THEME_KEY = 'pegawe_theme_v1';
const STORAGE_SIDEBAR_KEY = 'pegawe_sidebar_collapsed_v1';

function buildLocalSeedEmployees(): EmployeeRecord[] {
  return getKaggleSample30().map((item, idx) => ({
    ...item,
    id: `local_${idx + 1}`,
  }));
}

function loadInitialLocalEmployees(): EmployeeRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_EMPLOYEES_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback to seed
  }
  return buildLocalSeedEmployees();
}

function loadInitialLocalLogs(seedEmployees: EmployeeRecord[]): AttendanceLogRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOGS_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback to seed
  }
  return buildSampleAttendanceLogs(seedEmployees, 14);
}

function loadInitialLocalLeaveRequests(seedEmployees: EmployeeRecord[]): LeaveRequestRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_LEAVE_REQUESTS_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback to seed
  }
  return buildSampleLeaveRequests(seedEmployees);
}

function loadInitialLocalAuditLogs(): AuditLogRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_AUDIT_LOGS_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback to seed
  }
  return buildSampleAuditLogs();
}

function loadInitialLocalHRSettings(): HRSettings {
  try {
    const raw = localStorage.getItem(STORAGE_HR_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.workStartTime === 'string' && typeof parsed.lateThresholdTime === 'string') {
        return {
          workStartTime: parsed.workStartTime,
          lateThresholdTime: parsed.lateThresholdTime,
          workingDays:
            Array.isArray(parsed.workingDays) && parsed.workingDays.length > 0
              ? parsed.workingDays
              : DEFAULT_HR_SETTINGS.workingDays,
          holidays: Array.isArray(parsed.holidays)
            ? upgradeLegacyDefaultHolidays(parsed.holidays)
            : DEFAULT_HR_SETTINGS.holidays,
          branches:
            Array.isArray(parsed.branches) && parsed.branches.length > 0
              ? parsed.branches
              : DEFAULT_HR_SETTINGS.branches,
          departments:
            Array.isArray(parsed.departments) && parsed.departments.length > 0
              ? parsed.departments
              : DEFAULT_HR_SETTINGS.departments,
        };
      }
    }
  } catch {
    // fallback
  }
  return DEFAULT_HR_SETTINGS;
}

function toFormInput(emp: EmployeeRecord): EmployeeFormInput {
  return {
    employeeId: emp.employeeId,
    employeeName: emp.employeeName,
    email: emp.email,
    phone: emp.phone,
    department: emp.department,
    jobTitle: emp.jobTitle,
    employmentType: emp.employmentType,
    workStatus: emp.workStatus,
    annualLeaveQuota: emp.annualLeaveQuota,
    contractEndDate: emp.contractEndDate,
    photoUrl: emp.photoUrl,
    birthDate: emp.birthDate,
    joiningDate: emp.joiningDate,
    Education: emp.Education,
    JoiningYear: emp.JoiningYear,
    City: emp.City,
    PaymentTier: emp.PaymentTier,
    Age: emp.Age,
    Gender: emp.Gender,
    EverBenched: emp.EverBenched,
    ExperienceInCurrentDomain: emp.ExperienceInCurrentDomain,
    LeaveOrNot: emp.LeaveOrNot,
    attendanceStatus: emp.attendanceStatus,
    lastCheckInTime: emp.lastCheckInTime,
    attendanceNote: emp.attendanceNote,
  };
}

function getLeaveSyncDates(
  startDate: string,
  endDate: string,
  hrSettings: HRSettings
): string[] {
  const allDates = enumerateIsoDates(startDate, endDate);
  if (allDates.length === 0) return [];
  const workingDates = allDates.filter((d) => !getHolidayInfo(d, hrSettings).isHoliday);
  return workingDates.length > 0 ? workingDates : allDates;
}

function PegaweWorkspace() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_SIDEBAR_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(true);

  const [initialSeed] = useState<EmployeeRecord[]>(() => loadInitialLocalEmployees());
  const [localEmployees, setLocalEmployees] = useState<EmployeeRecord[]>(initialSeed);
  const [localLogs, setLocalLogs] = useState<AttendanceLogRecord[]>(() =>
    loadInitialLocalLogs(initialSeed)
  );
  const [localLeaveRequests, setLocalLeaveRequests] = useState<LeaveRequestRecord[]>(() =>
    loadInitialLocalLeaveRequests(initialSeed)
  );
  const [localAuditLogs, setLocalAuditLogs] = useState<AuditLogRecord[]>(() =>
    loadInitialLocalAuditLogs()
  );
  const [localHrSettings, setLocalHrSettings] = useState<HRSettings>(() =>
    loadInitialLocalHRSettings()
  );

  const [cloudEmployees, setCloudEmployees] = useState<EmployeeRecord[]>([]);
  const [cloudLogs, setCloudLogs] = useState<AttendanceLogRecord[]>([]);
  const [cloudLeaveRequests, setCloudLeaveRequests] = useState<LeaveRequestRecord[]>([]);
  const [cloudAuditLogs, setCloudAuditLogs] = useState<AuditLogRecord[]>([]);
  const [cloudHrSettings, setCloudHrSettings] = useState<HRSettings>(DEFAULT_HR_SETTINGS);

  const [filters, setFilters] = useState<EmployeeFilterState>(DEFAULT_FILTERS);
  const [detailEmployeeId, setDetailEmployeeId] = useState<string | null>(null);
  const [externalEditEmployee, setExternalEditEmployee] = useState<EmployeeRecord | null>(null);

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [pendingRestore, setPendingRestore] = useState<PegaweBackupPayload | null>(null);

  const showToast = (
    type: ToastMessage['type'],
    text: string,
    undo?: { label?: string; onUndo: () => Promise<void> | void }
  ) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToast({
      id,
      type,
      text,
      undoLabel: undo ? undo.label || 'Urungkan' : undefined,
      onUndo: undo?.onUndo,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
      toastTimerRef.current = null;
    }, undo ? 8000 : 4500);
  };

  const dismissToast = () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Persist theme & local browser state
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SIDEBAR_KEY, sidebarCollapsed ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EMPLOYEES_KEY, JSON.stringify(localEmployees));
    } catch {
      // ignore
    }
  }, [localEmployees]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(localLogs));
    } catch {
      // ignore
    }
  }, [localLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LEAVE_REQUESTS_KEY, JSON.stringify(localLeaveRequests));
    } catch {
      // ignore
    }
  }, [localLeaveRequests]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUDIT_LOGS_KEY, JSON.stringify(localAuditLogs));
    } catch {
      // ignore
    }
  }, [localAuditLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HR_SETTINGS_KEY, JSON.stringify(localHrSettings));
    } catch {
      // ignore
    }
  }, [localHrSettings]);

  // Listen to Firebase Auth state — strictly Admin-only
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && !isRegisteredAdminEmail(firebaseUser.email)) {
        try {
          await signOut(auth);
        } catch {
          // ignore
        }
        setUser(null);
        setAuthReady(true);
        showToast('error', 'Akses ditolak. Akun tersebut tidak terdaftar sebagai Admin HR.');
        return;
      }
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isCloudSynced = Boolean(user && user.emailVerified);

  // Attach real-time Firestore listeners only when verified Admin is signed in
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCloudEmployees([]);
      setCloudLogs([]);
      setCloudLeaveRequests([]);
      setCloudAuditLogs([]);
      setCloudHrSettings(DEFAULT_HR_SETTINGS);
      setIsLoadingData(false);
      return;
    }

    ensureUserProfile(user.uid, user.email || '', user.displayName || '').catch((err) => {
      console.error('Gagal menyinkronkan profil admin:', err);
    });

    setIsLoadingData(true);
    const unsubEmployees = subscribeToEmployees(
      user.uid,
      (items) => {
        setCloudEmployees(items);
        setIsLoadingData(false);
      },
      (err) => {
        setIsLoadingData(false);
        showToast('error', `Gagal menyinkronkan Cloud Firestore: ${err.message}`);
      }
    );

    const unsubLogs = subscribeToAttendanceLogs(
      user.uid,
      (logs) => setCloudLogs(logs),
      () => {}
    );

    const unsubLeaveRequests = subscribeToLeaveRequests(
      user.uid,
      (reqs) => setCloudLeaveRequests(reqs),
      () => {}
    );

    const unsubAuditLogs = subscribeToAuditLogs(
      user.uid,
      (items) => setCloudAuditLogs(items),
      () => {}
    );

    const unsubSettings = subscribeToHRSettings(
      user.uid,
      (settings) => setCloudHrSettings(settings),
      () => {}
    );

    return () => {
      unsubEmployees();
      unsubLogs();
      unsubLeaveRequests();
      unsubAuditLogs();
      unsubSettings();
    };
  }, [authReady, user]);

  const employees = isCloudSynced ? cloudEmployees : localEmployees;
  const attendanceLogs = isCloudSynced ? cloudLogs : localLogs;
  const leaveRequests = isCloudSynced ? cloudLeaveRequests : localLeaveRequests;
  const auditLogs = isCloudSynced ? cloudAuditLogs : localAuditLogs;
  const hrSettings = isCloudSynced ? cloudHrSettings : localHrSettings;
  const detailEmployee = employees.find((e) => e.id === detailEmployeeId) ?? null;

  const actorDisplayLabel = user
    ? user.displayName || user.email || 'Admin HR'
    : 'Admin HR';

  const recordAuditLog = (
    action: string,
    category: AuditLogRecord['category']
  ) => {
    const entry: AuditLogRecord = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorLabel: actorDisplayLabel,
      action,
      category,
      timestamp: new Date().toISOString(),
    };

    if (isCloudSynced && user) {
      createAuditLogInFirestore(user.uid, {
        actorLabel: entry.actorLabel,
        action: entry.action,
        category: entry.category,
        timestamp: entry.timestamp,
      }).catch(() => {});
    } else {
      setLocalAuditLogs((prev) => [entry, ...prev].slice(0, 150));
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('info', 'Anda telah keluar. Aplikasi beralih ke penyimpanan lokal browser.');
  };

  const handleResendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      showToast('success', 'Email verifikasi telah dikirim ulang ke kotak masuk Anda.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mengirim ulang email verifikasi.'
      );
    }
  };

  const handleCreateEmployee = async (data: EmployeeFormInput) => {
    if (isCloudSynced && user) {
      await createEmployeeInFirestore(data, user.uid);
      recordAuditLog(`menambahkan karyawan ${data.employeeName} (${data.employeeId})`, 'employee');
      showToast('success', `Karyawan ${data.employeeName} disimpan ke Cloud Firestore.`);
    } else {
      const sanitized = sanitizeEmployeeInput(data);
      const newRecord: EmployeeRecord = {
        ...sanitized,
        id: `local_${Date.now()}`,
      };
      setLocalEmployees((prev) => [newRecord, ...prev]);
      recordAuditLog(
        `menambahkan karyawan ${sanitized.employeeName} (${sanitized.employeeId})`,
        'employee'
      );
      showToast('success', `Karyawan ${sanitized.employeeName} berhasil ditambahkan.`);
    }
  };

  const handleUpdateEmployee = async (docId: string, data: EmployeeFormInput) => {
    if (isCloudSynced && user) {
      await updateEmployeeInFirestore(docId, data);
      recordAuditLog(`memperbarui profil ${data.employeeName}`, 'employee');
      showToast('success', `Data ${data.employeeName} diperbarui di Cloud Firestore.`);
    } else {
      const sanitized = sanitizeEmployeeInput(data);
      setLocalEmployees((prev) =>
        prev.map((emp) => (emp.id === docId ? { ...emp, ...sanitized } : emp))
      );
      recordAuditLog(`memperbarui profil ${sanitized.employeeName}`, 'employee');
      showToast('success', `Data ${sanitized.employeeName} berhasil diperbarui.`);
    }
  };

  const handleQuickAttendanceUpdate = async (
    employee: EmployeeRecord,
    status: AttendanceStatus,
    options: { date?: string; checkInTime?: string; note?: string } = {}
  ) => {
    const targetDate = options.date || getTodayIsoDate();
    const isToday = targetDate === getTodayIsoDate();
    const leaveFlag = isLeaveOrAbsenceStatus(status) ? 1 : 0;
    const hasClock = status === 'Hadir' || status === 'Terlambat';
    const checkInTime = !hasClock
      ? ''
      : options.checkInTime !== undefined
        ? options.checkInTime
        : hrSettings.workStartTime;
    const note = normalizeAttendanceNoteForStatus(status, options.note);
    const formattedDate = formatIndonesianDate(targetDate);

    if (isCloudSynced && user) {
      await updateAttendanceInFirestore(employee, user.uid, status, {
        date: targetDate,
        checkInTime,
        note,
      });
      recordAuditLog(
        `mencatat status ${status} untuk ${employee.employeeName} (${formattedDate})${checkInTime ? ` — ${checkInTime}` : ''}`,
        'attendance'
      );
      showToast('success', `Status ${employee.employeeName} (${formattedDate}): ${status}.`);
    } else {
      if (isToday) {
        const nextWorkStatus: WorkStatus =
          employee.workStatus === 'Nonaktif'
            ? 'Nonaktif'
            : status === 'Cuti'
              ? 'Cuti'
              : 'Aktif';
        setLocalEmployees((prev) =>
          prev.map((emp) =>
            emp.id === employee.id
              ? {
                  ...emp,
                  LeaveOrNot: leaveFlag,
                  attendanceStatus: status,
                  workStatus: nextWorkStatus,
                  lastCheckInTime: checkInTime,
                  attendanceNote: note,
                }
              : emp
          )
        );
      }
      setLocalLogs((prev) => {
        const logId = `log_${employee.id}_${targetDate}`;
        const exists = prev.some(
          (l) => l.id === logId || (l.employeeDocId === employee.id && l.date === targetDate)
        );
        if (exists) {
          return prev.map((l) =>
            l.id === logId || (l.employeeDocId === employee.id && l.date === targetDate)
              ? { ...l, status, checkInTime, note, employeeName: employee.employeeName }
              : l
          );
        }
        return [
          ...prev,
          {
            id: logId,
            employeeDocId: employee.id,
            employeeId: employee.employeeId,
            employeeName: employee.employeeName,
            date: targetDate,
            status,
            checkInTime,
            note,
          },
        ];
      });
      recordAuditLog(
        `mencatat status ${status} untuk ${employee.employeeName} (${formattedDate})${checkInTime ? ` — ${checkInTime}` : ''}`,
        'attendance'
      );
      showToast('success', `Status ${employee.employeeName} (${formattedDate}): ${status}.`);
    }
  };

  // Smart "Tandai Semua Hadir": skip holiday, Nonaktif, approved leave on that date, and already-marked rows
  const handleMarkPendingPresent = async (targets: EmployeeRecord[], date = getTodayIsoDate()) => {
    const holidayInfo = getHolidayInfo(date, hrSettings);
    if (holidayInfo.isHoliday) {
      showToast('info', `Hari libur (${holidayInfo.reason}), tidak ada pencatatan absensi.`);
      return;
    }

    const approvedLeaveEmpKeys = new Set<string>();
    for (const req of leaveRequests) {
      if (req.status === 'Disetujui' && req.startDate <= date && req.endDate >= date) {
        if (req.employeeDocId) approvedLeaveEmpKeys.add(req.employeeDocId);
        if (req.employeeId) approvedLeaveEmpKeys.add(req.employeeId);
      }
    }

    const isToday = date === getTodayIsoDate();
    const pendingTargets = targets.filter((emp) => {
      if (emp.workStatus === 'Nonaktif') return false;
      if (approvedLeaveEmpKeys.has(emp.id) || approvedLeaveEmpKeys.has(emp.employeeId)) {
        return false;
      }
      const existingLog = attendanceLogs.find(
        (l) => (l.employeeDocId === emp.id || l.employeeId === emp.employeeId) && l.date === date
      );
      const effectiveStatus = existingLog
        ? existingLog.status
        : isToday
          ? emp.attendanceStatus
          : 'Belum Absen';
      return effectiveStatus === 'Belum Absen';
    });

    if (pendingTargets.length === 0) {
      showToast('info', 'Tidak ada karyawan berstatus Belum Absen untuk ditandai Hadir.');
      return;
    }

    const standardTime = hrSettings.workStartTime;
    setIsBusy(true);
    try {
      if (isCloudSynced && user) {
        await batchUpdateAttendanceInFirestore(
          pendingTargets,
          user.uid,
          'Hadir',
          date,
          '',
          standardTime
        );
      } else {
        const targetIds = new Set(pendingTargets.map((t) => t.id));
        if (isToday) {
          setLocalEmployees((prev) =>
            prev.map((emp) =>
              targetIds.has(emp.id)
                ? {
                    ...emp,
                    LeaveOrNot: 0,
                    attendanceStatus: 'Hadir',
                    workStatus: 'Aktif',
                    lastCheckInTime: standardTime,
                    attendanceNote: '',
                  }
                : emp
            )
          );
        }
        setLocalLogs((prev) => {
          const map = new Map(prev.map((l) => [`${l.employeeDocId}_${l.date}`, l]));
          for (const emp of pendingTargets) {
            const key = `${emp.id}_${date}`;
            const existing = map.get(key);
            map.set(key, {
              id: existing?.id ?? `log_${emp.id}_${date}`,
              employeeDocId: emp.id,
              employeeId: emp.employeeId,
              employeeName: emp.employeeName,
              date,
              status: 'Hadir',
              checkInTime: standardTime,
              note: '',
            });
          }
          return Array.from(map.values());
        });
      }

      recordAuditLog(
        `menandai ${pendingTargets.length} karyawan (Belum Absen) Hadir (${formatIndonesianDate(date)}, ${standardTime})`,
        'attendance'
      );
      showToast(
        'success',
        `${pendingTargets.length} karyawan (Belum Absen) ditandai Hadir (${standardTime}).`
      );
    } finally {
      setIsBusy(false);
    }
  };

  const applyLocalLeaveSync = (emp: EmployeeRecord, dates: string[], note: string) => {
    const cleanNote = normalizeAttendanceNoteForStatus('Cuti', note);
    const todayIso = getTodayIsoDate();

    if (dates.includes(todayIso)) {
      setLocalEmployees((prev) =>
        prev.map((item) =>
          item.id === emp.id
            ? {
                ...item,
                LeaveOrNot: 1,
                attendanceStatus: 'Cuti',
                workStatus: item.workStatus === 'Nonaktif' ? 'Nonaktif' : 'Cuti',
                lastCheckInTime: '',
                attendanceNote: cleanNote,
              }
            : item
        )
      );
    }

    setLocalLogs((prev) => {
      const map = new Map(prev.map((l) => [`${l.employeeDocId}_${l.date}`, l]));
      for (const date of dates) {
        const key = `${emp.id}_${date}`;
        const existing = map.get(key);
        map.set(key, {
          id: existing?.id ?? `log_${emp.id}_${date}`,
          employeeDocId: emp.id,
          employeeId: emp.employeeId,
          employeeName: emp.employeeName,
          date,
          status: 'Cuti',
          checkInTime: '',
          note: cleanNote,
        });
      }
      return Array.from(map.values());
    });
  };

  const handleSubmitLeaveRequest = async (payload: {
    employee: EmployeeRecord;
    leaveType: LeaveRequestType;
    startDate: string;
    endDate: string;
    durationDays: number;
    reason: string;
    status: LeaveRequestStatus;
  }) => {
    const reviewedAt = payload.status === 'Menunggu' ? '' : new Date().toISOString();
    const reviewedBy = payload.status === 'Menunggu' ? '' : actorDisplayLabel;

    if (isCloudSynced && user) {
      await createLeaveRequestInFirestore(user.uid, {
        employeeDocId: payload.employee.id,
        employeeId: payload.employee.employeeId,
        employeeName: payload.employee.employeeName,
        department: payload.employee.department,
        leaveType: payload.leaveType,
        startDate: payload.startDate,
        endDate: payload.endDate,
        durationDays: payload.durationDays,
        reason: payload.reason,
        status: payload.status,
        reviewedBy,
        reviewedAt,
      });

      if (payload.status === 'Disetujui') {
        const syncDates = getLeaveSyncDates(payload.startDate, payload.endDate, hrSettings);
        const note = `${payload.leaveType}: ${payload.reason}`.slice(0, 200);
        await syncApprovedLeaveToAttendanceInFirestore(
          user.uid,
          payload.employee,
          syncDates,
          note
        );
      }
    } else {
      const newReq: LeaveRequestRecord = {
        id: `leave_${Date.now()}`,
        employeeDocId: payload.employee.id,
        employeeId: payload.employee.employeeId,
        employeeName: payload.employee.employeeName,
        department: payload.employee.department,
        leaveType: payload.leaveType,
        startDate: payload.startDate,
        endDate: payload.endDate,
        durationDays: payload.durationDays,
        reason: payload.reason,
        status: payload.status,
        reviewedBy,
        reviewedAt,
      };
      setLocalLeaveRequests((prev) => [newReq, ...prev]);

      if (payload.status === 'Disetujui') {
        const syncDates = getLeaveSyncDates(payload.startDate, payload.endDate, hrSettings);
        const note = `${payload.leaveType}: ${payload.reason}`.slice(0, 200);
        applyLocalLeaveSync(payload.employee, syncDates, note);
      }
    }

    recordAuditLog(
      `mencatat ${payload.leaveType} untuk ${payload.employee.employeeName} (${payload.durationDays} hari, status: ${payload.status})`,
      'leave'
    );
    showToast(
      'success',
      `Catatan ${payload.leaveType} untuk ${payload.employee.employeeName} (${payload.status}) berhasil disimpan.`
    );
  };

  const handleReviewLeaveRequest = async (
    request: LeaveRequestRecord,
    decision: 'Disetujui' | 'Ditolak'
  ) => {
    const reviewedAt = new Date().toISOString();
    if (isCloudSynced && user) {
      await reviewLeaveRequestInFirestore(request.id, decision, actorDisplayLabel, reviewedAt);
    } else {
      setLocalLeaveRequests((prev) =>
        prev.map((item) =>
          item.id === request.id
            ? { ...item, status: decision, reviewedBy: actorDisplayLabel, reviewedAt }
            : item
        )
      );
    }

    if (decision === 'Disetujui') {
      const emp = employees.find(
        (e) => e.id === request.employeeDocId || e.employeeId === request.employeeId
      );
      if (emp) {
        const syncDates = getLeaveSyncDates(request.startDate, request.endDate, hrSettings);
        const note = `${request.leaveType}: ${request.reason}`.slice(0, 200);
        if (isCloudSynced && user) {
          await syncApprovedLeaveToAttendanceInFirestore(user.uid, emp, syncDates, note);
        } else {
          applyLocalLeaveSync(emp, syncDates, note);
        }
      }
    }

    recordAuditLog(
      `${decision === 'Disetujui' ? 'menyetujui' : 'menolak'} cuti/izin ${request.employeeName} (${request.leaveType})`,
      'leave'
    );
    showToast(
      decision === 'Disetujui' ? 'success' : 'info',
      `Catatan cuti ${request.employeeName} ${decision.toLowerCase()}.`
    );
  };

  const handleSaveSettings = async (next: HRSettings) => {
    if (isCloudSynced && user) {
      await saveHRSettingsInFirestore(user.uid, next);
    } else {
      setLocalHrSettings(next);
    }
    recordAuditLog(
      `memperbarui pengaturan (${next.workStartTime}, batas terlambat ${next.lateThresholdTime}, ${next.workingDays.length} hari kerja)`,
      'settings'
    );
    showToast('success', 'Pengaturan sistem berhasil disimpan.');
  };

  const handleDeleteEmployee = async (docId: string) => {
    const snapshot = employees.find((e) => e.id === docId);
    if (isCloudSynced && user) {
      await deleteEmployeeInFirestore(docId);
      recordAuditLog(`menghapus data karyawan ${snapshot?.employeeName ?? ''}`, 'employee');
      showToast(
        'info',
        `Karyawan ${snapshot?.employeeName ?? ''} dihapus.`,
        snapshot
          ? {
              onUndo: async () => {
                await createEmployeeInFirestore(toFormInput(snapshot), user.uid);
                recordAuditLog(`memulihkan data karyawan ${snapshot.employeeName}`, 'employee');
                showToast('success', `Data ${snapshot.employeeName} dipulihkan.`);
              },
            }
          : undefined
      );
    } else {
      const prevLogsSnapshot = localLogs.filter((l) => l.employeeDocId === docId);
      setLocalEmployees((prev) => prev.filter((emp) => emp.id !== docId));
      setLocalLogs((prev) => prev.filter((l) => l.employeeDocId !== docId));
      recordAuditLog(`menghapus data karyawan ${snapshot?.employeeName ?? ''}`, 'employee');
      showToast(
        'info',
        `Karyawan ${snapshot?.employeeName ?? ''} dihapus.`,
        snapshot
          ? {
              onUndo: () => {
                setLocalEmployees((prev) => [snapshot, ...prev]);
                setLocalLogs((prev) => [...prev, ...prevLogsSnapshot]);
                recordAuditLog(`memulihkan data karyawan ${snapshot.employeeName}`, 'employee');
                showToast('success', `Data ${snapshot.employeeName} dipulihkan.`);
              },
            }
          : undefined
      );
    }
  };

  const handleBulkDeleteEmployees = async (docIds: string[]) => {
    const idSet = new Set(docIds);
    const removedEmployees = employees.filter((e) => idSet.has(e.id));
    if (removedEmployees.length === 0) return;

    setIsBusy(true);
    try {
      if (isCloudSynced && user) {
        await batchDeleteEmployeesInFirestore(docIds);
        recordAuditLog(`menghapus ${removedEmployees.length} data karyawan sekaligus`, 'employee');
        showToast('info', `${removedEmployees.length} karyawan dihapus.`, {
          onUndo: async () => {
            await batchImportEmployeesToFirestore(removedEmployees.map(toFormInput), user.uid);
            recordAuditLog(`memulihkan ${removedEmployees.length} data karyawan`, 'employee');
            showToast('success', `${removedEmployees.length} karyawan dipulihkan.`);
          },
        });
      } else {
        const removedLogs = localLogs.filter((l) => idSet.has(l.employeeDocId));
        setLocalEmployees((prev) => prev.filter((e) => !idSet.has(e.id)));
        setLocalLogs((prev) => prev.filter((l) => !idSet.has(l.employeeDocId)));
        recordAuditLog(`menghapus ${removedEmployees.length} data karyawan sekaligus`, 'employee');
        showToast('info', `${removedEmployees.length} karyawan dihapus.`, {
          onUndo: () => {
            setLocalEmployees((prev) => [...removedEmployees, ...prev]);
            setLocalLogs((prev) => [...prev, ...removedLogs]);
            recordAuditLog(`memulihkan ${removedEmployees.length} data karyawan`, 'employee');
            showToast('success', `${removedEmployees.length} karyawan dipulihkan.`);
          },
        });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleLoadSampleData = async () => {
    setIsBusy(true);
    try {
      const sample = getKaggleSample30();
      setFilters(DEFAULT_FILTERS);
      if (isCloudSynced && user) {
        const count = await batchImportEmployeesToFirestore(sample, user.uid);
        recordAuditLog(`memuat ${count} sampel data karyawan`, 'employee');
        showToast('success', `${count} sampel karyawan Indonesia berhasil dimuat.`);
      } else {
        const seeded = sample.map((item, idx) => ({
          ...item,
          id: `local_sample_${Date.now()}_${idx + 1}`,
        }));
        setLocalEmployees(seeded);
        setLocalLogs(buildSampleAttendanceLogs(seeded, 14));
        setLocalLeaveRequests(buildSampleLeaveRequests(seeded));
        setLocalAuditLogs(buildSampleAuditLogs());
        showToast('success', '30 sampel karyawan Indonesia berhasil dimuat.');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memuat sampel data.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleImportCsvRecords = async (
    recordsToCreate: EmployeeFormInput[],
    recordsToOverwrite: Array<{ docId: string; data: EmployeeFormInput }> = [],
    sourceFormat = 'file impor'
  ) => {
    setIsBusy(true);
    try {
      if (isCloudSynced && user) {
        const count = await batchImportEmployeesToFirestore(
          recordsToCreate,
          user.uid,
          recordsToOverwrite
        );
        recordAuditLog(`mengimpor ${count} data karyawan dari ${sourceFormat}`, 'employee');
        showToast('success', `${count} data karyawan berhasil diimpor ke Cloud Firestore.`);
      } else {
        const overwriteMap = new Map(recordsToOverwrite.map((item) => [item.docId, item.data]));
        const created: EmployeeRecord[] = recordsToCreate.map((item, idx) => ({
          ...sanitizeEmployeeInput(item),
          id: `local_csv_${Date.now()}_${idx + 1}`,
        }));

        setLocalEmployees((prev) => {
          const updated = prev.map((emp) => {
            const replacement = overwriteMap.get(emp.id);
            return replacement ? { ...emp, ...sanitizeEmployeeInput(replacement) } : emp;
          });
          return [...updated, ...created];
        });

        const totalImported = created.length + recordsToOverwrite.length;
        recordAuditLog(`mengimpor ${totalImported} data karyawan dari ${sourceFormat}`, 'employee');
        showToast('success', `${totalImported} data karyawan berhasil diimpor dari ${sourceFormat}.`);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetAllData = async () => {
    const employeesSnapshot = [...employees];
    const logsSnapshot = [...attendanceLogs];
    const leaveSnapshot = [...leaveRequests];
    const auditSnapshot = [...auditLogs];
    setIsBusy(true);
    try {
      setFilters(DEFAULT_FILTERS);
      if (isCloudSynced && user) {
        const deleted = await resetEmployeesInFirestore(user.uid);
        showToast('info', `${deleted} data karyawan berhasil direset.`, {
          onUndo: async () => {
            if (employeesSnapshot.length > 0) {
              await batchImportEmployeesToFirestore(
                employeesSnapshot.map(toFormInput),
                user.uid
              );
              showToast('success', `${employeesSnapshot.length} data karyawan dipulihkan.`);
            }
          },
        });
      } else {
        setLocalEmployees([]);
        setLocalLogs([]);
        setLocalLeaveRequests([]);
        setLocalAuditLogs([]);
        showToast('info', 'Seluruh data karyawan telah direset.', {
          onUndo: () => {
            setLocalEmployees(employeesSnapshot);
            setLocalLogs(logsSnapshot);
            setLocalLeaveRequests(leaveSnapshot);
            setLocalAuditLogs(auditSnapshot);
            showToast('success', `${employeesSnapshot.length} data karyawan dipulihkan.`);
          },
        });
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mereset data.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownloadBackup = () => {
    const payload = buildBackupPayload({
      employees,
      attendanceLogs,
      leaveRequests,
      auditLogs,
      hrSettings,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pegawe-cadangan-${getTodayIsoDate()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    recordAuditLog(
      `mengunduh cadangan data JSON (${employees.length} karyawan, ${attendanceLogs.length} absensi)`,
      'settings'
    );
    showToast('success', 'File cadangan data berhasil diunduh.');
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseAndValidateBackupPayload(text);
      if (!result.valid) {
        showToast('error', result.error);
        return;
      }
      setPendingRestore(result.payload);
    } catch {
      showToast('error', 'Gagal membaca file cadangan JSON.');
    }
  };

  const handleConfirmRestoreBackup = async () => {
    if (!pendingRestore) return;
    setIsBusy(true);
    try {
      setFilters(DEFAULT_FILTERS);
      if (isCloudSynced && user) {
        await resetEmployeesInFirestore(user.uid);
        if (pendingRestore.employees.length > 0) {
          await batchImportEmployeesToFirestore(
            pendingRestore.employees.map(toFormInput),
            user.uid
          );
        }
        await saveHRSettingsInFirestore(user.uid, pendingRestore.hrSettings);
        recordAuditLog(
          `memulihkan cadangan ke Cloud Firestore (${pendingRestore.employees.length} karyawan)`,
          'settings'
        );
        showToast(
          'success',
          `Data berhasil dipulihkan ke Cloud Firestore (${pendingRestore.employees.length} karyawan).`
        );
      } else {
        setLocalEmployees(pendingRestore.employees);
        setLocalLogs(pendingRestore.attendanceLogs);
        setLocalLeaveRequests(pendingRestore.leaveRequests);
        setLocalAuditLogs(pendingRestore.auditLogs);
        setLocalHrSettings(pendingRestore.hrSettings);
        recordAuditLog(
          `memulihkan cadangan lokal (${pendingRestore.employees.length} karyawan, ${pendingRestore.attendanceLogs.length} log absensi)`,
          'settings'
        );
        showToast(
          'success',
          `Cadangan berhasil dipulihkan (${pendingRestore.employees.length} karyawan).`
        );
      }
      setPendingRestore(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memulihkan cadangan data.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleTabChange = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo(0, 0);
  };

  const pendingLeaveCount = leaveRequests.filter((r) => r.status === 'Menunggu').length;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#0F172A] dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        employeeCount={employees.length}
        pendingLeaveCount={pendingLeaveCount}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <Navbar
          activeTab={activeTab}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          user={user}
          onOpenSettings={() => handleTabChange('settings')}
          onOpenAuditLog={() => handleTabChange('audit')}
          onOpenAuth={() => {
            if (!user) setAuthModalOpen(true);
          }}
          onSignOut={handleSignOut}
        />

      {user && !user.emailVerified && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 print:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
            <span className="text-amber-900 dark:text-amber-200">
              Email {user.email} belum terverifikasi di Firebase Auth, sehingga data saat ini disimpan di penyimpanan lokal browser. Untuk sinkronisasi Cloud Firestore, verifikasi email atau masuk dengan Google Admin.
            </span>
            <button
              type="button"
              onClick={handleResendVerification}
              className="font-semibold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0 text-left sm:text-right"
            >
              Kirim Ulang Email Verifikasi
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'dashboard' && (
          <AnalyticsDashboard
            employees={employees}
            attendanceLogs={attendanceLogs}
            leaveRequests={leaveRequests}
            hrSettings={hrSettings}
            isLoading={isLoadingData}
            onSelectEmployeeDetail={(emp) => setDetailEmployeeId(emp.id)}
            onGoToCrud={() => handleTabChange('employees')}
            onGoToAttendance={() => handleTabChange('attendance')}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceLeaveTab
            employees={employees}
            attendanceLogs={attendanceLogs}
            leaveRequests={leaveRequests}
            hrSettings={hrSettings}
            isBusy={isBusy}
            onQuickAttendanceUpdate={handleQuickAttendanceUpdate}
            onMarkPendingPresent={handleMarkPendingPresent}
            onSubmitLeaveRequest={handleSubmitLeaveRequest}
            onReviewLeaveRequest={handleReviewLeaveRequest}
            onSelectEmployeeDetail={(emp) => setDetailEmployeeId(emp.id)}
          />
        )}

        {activeTab === 'employees' && (
          <EmployeeManagement
            employees={employees}
            isLoading={isLoadingData}
            isBusy={isBusy}
            hrSettings={hrSettings}
            filters={filters}
            onFiltersChange={setFilters}
            externalEditTarget={externalEditEmployee}
            onClearExternalEdit={() => setExternalEditEmployee(null)}
            onSelectEmployeeDetail={(emp) => setDetailEmployeeId(emp.id)}
            onCreateEmployee={handleCreateEmployee}
            onUpdateEmployee={handleUpdateEmployee}
            onDeleteEmployee={handleDeleteEmployee}
            onBulkDeleteEmployees={handleBulkDeleteEmployees}
            onImportCsvRecords={handleImportCsvRecords}
            onNotify={showToast}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsTab
            employees={employees}
            attendanceLogs={attendanceLogs}
            leaveRequests={leaveRequests}
            hrSettings={hrSettings}
            onSelectEmployeeDetail={(emp) => setDetailEmployeeId(emp.id)}
            onNotify={showToast}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            settings={hrSettings}
            employeeCount={employees.length}
            isBusy={isBusy}
            onSaveSettings={handleSaveSettings}
            onLoadSampleData={handleLoadSampleData}
            onResetAllData={handleResetAllData}
          />
        )}

        {activeTab === 'audit' && <ActivityLogPage auditLogs={auditLogs} />}
      </main>

      <footer className="border-t border-[#E2E8F0] dark:border-slate-700 py-5 px-4 sm:px-6 lg:px-8 text-[13px] text-slate-600 dark:text-slate-300 print:hidden">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>Pegawe — Sistem Absensi &amp; Data Karyawan</span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
              {isCloudSynced ? (
                <>
                  <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Cloud Firestore Tersinkronisasi</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                  <span>Penyimpanan Lokal (Browser)</span>
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-[#0F172A] dark:text-slate-100"
            >
              <Download className="w-3.5 h-3.5 text-[#4F46E5] dark:text-indigo-400" />
              <span>Cadangkan Data</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-[#0F172A] dark:text-slate-100 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Pulihkan Data</span>
            </button>

            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleBackupFileSelected}
              className="sr-only"
              aria-label="Pilih file cadangan JSON untuk dipulihkan"
            />

            <span className="hidden sm:inline text-slate-300 dark:text-slate-600">|</span>
            <span>Hak cipta &copy; {new Date().getFullYear()} Pegawe</span>
          </div>
        </div>
      </footer>
      </div>

      <EmployeeDetailDrawer
        employee={detailEmployee}
        attendanceLogs={attendanceLogs}
        leaveRequests={leaveRequests}
        hrSettings={hrSettings}
        onClose={() => setDetailEmployeeId(null)}
        onEdit={(emp) => {
          setDetailEmployeeId(null);
          handleTabChange('employees');
          setExternalEditEmployee(emp);
        }}
      />

      <AuthModal
        isOpen={authModalOpen && !user}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(loggedInUser) => {
          setUser(loggedInUser);
          setAuthReady(true);
          setAuthModalOpen(false);
        }}
        onSuccess={(msg) => showToast('success', msg)}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingRestore)}
        variant="primary"
        title="Pulihkan Data dari Cadangan?"
        description={
          pendingRestore
            ? `Cadangan berisi ${pendingRestore.employees.length} karyawan, ${pendingRestore.attendanceLogs.length} catatan absensi, dan ${pendingRestore.leaveRequests.length} catatan cuti. Data saat ini akan diganti dengan isi cadangan.`
            : ''
        }
        confirmLabel="Ya, Pulihkan"
        busy={isBusy}
        onCancel={() => setPendingRestore(null)}
        onConfirm={handleConfirmRestoreBackup}
      />

      {/* Single Clean Toast Notification with Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-auto print:hidden"
        >
          <div
            className={`flex items-start gap-2.5 p-3.5 rounded-xl border shadow-lg text-[13px] font-medium ${
              toast.type === 'success'
                ? 'bg-white dark:bg-[#151E2E] border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                : toast.type === 'error'
                  ? 'bg-white dark:bg-[#151E2E] border-rose-200 dark:border-rose-700 text-rose-800 dark:text-rose-200'
                  : 'bg-white dark:bg-[#151E2E] border-[#E2E8F0] dark:border-slate-700 text-slate-800 dark:text-slate-100'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-relaxed">{toast.text}</span>
            {toast.onUndo && (
              <button
                type="button"
                onClick={async () => {
                  const fn = toast.onUndo;
                  dismissToast();
                  if (fn) await fn();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#4F46E5] text-white hover:bg-indigo-700 text-[13px] font-semibold shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{toast.undoLabel || 'Urungkan'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Tutup notifikasi"
              className="text-slate-400 hover:text-slate-700 dark:text-slate-300 dark:hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PegaweWorkspace />
    </ErrorBoundary>
  );
}
