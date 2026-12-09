import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import type {
  AttendanceLogRecord,
  AttendanceStatus,
  AuditLogRecord,
  EmployeeFormInput,
  EmployeeRecord,
  HRSettings,
  LeaveOrNotFlag,
  LeaveRequestRecord,
  LeaveRequestStatus,
  LeaveRequestType,
  UserProfileRecord,
  WorkStatus,
} from '../types/employee';
import {
  DEFAULT_HR_SETTINGS,
  EMPLOYEE_CONSTRAINTS,
  calculateLeaveDurationDays,
  getCurrentTimeHHmm,
  getTodayIsoDate,
  isLeaveOrAbsenceStatus,
  normalizeAttendanceNoteForStatus,
  normalizeLegacyAttendanceStatus,
  sanitizeEmployeeInput,
  upgradeLegacyDefaultHolidays,
  validateEmployeeInput,
} from '../utils/employeeValidation';
import { handleFirestoreError, OperationType } from './firestoreError';

const EMPLOYEES_COLLECTION = 'employees';
const LOGS_COLLECTION = 'attendanceLogs';
const LEAVE_REQUESTS_COLLECTION = 'leaveRequests';
const AUDIT_LOGS_COLLECTION = 'auditLogs';
const HR_SETTINGS_COLLECTION = 'hrSettings';
const USERS_COLLECTION = 'users';

export const ADMIN_EMAIL = 'rafiirsyadramadhan95@gmail.com';
export const ADMIN_EMAILS = [ADMIN_EMAIL, 'admin@pegawe.com'] as const;

export function isRegisteredAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase() as (typeof ADMIN_EMAILS)[number]);
}

function createSafeDocId(prefix = 'emp'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function normalizeLeaveTypeFromDoc(raw: unknown): LeaveRequestType {
  if (raw === 'Izin Keperluan') return 'Izin';
  if (
    typeof raw === 'string' &&
    EMPLOYEE_CONSTRAINTS.leaveRequestTypeEnum.includes(raw as LeaveRequestType)
  ) {
    return raw as LeaveRequestType;
  }
  return 'Cuti Tahunan';
}

function normalizeWorkStatusFromDoc(
  raw: unknown,
  attendanceStatus: AttendanceStatus
): WorkStatus {
  if (raw === 'Aktif' || raw === 'Cuti' || raw === 'Nonaktif') {
    return raw;
  }
  return attendanceStatus === 'Cuti' ? 'Cuti' : 'Aktif';
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfileRecord> {
  if (!isRegisteredAdminEmail(email)) {
    throw new Error('Akses ditolak. Akun ini tidak terdaftar sebagai Admin HR.');
  }

  const path = `${USERS_COLLECTION}/${uid}`;
  const ref = doc(db, USERS_COLLECTION, uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid,
        email: String(data.email ?? email),
        displayName: String(data.displayName ?? displayName),
        role: 'admin',
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    }

    const cleanName = displayName || email.split('@')[0] || 'Admin HR';
    await setDoc(ref, {
      uid,
      email,
      displayName: cleanName,
      role: 'admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      email,
      displayName: cleanName,
      role: 'admin',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export function subscribeToEmployees(
  uid: string,
  onData: (employees: EmployeeRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, EMPLOYEES_COLLECTION),
    where('ownerId', '==', uid),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: EmployeeRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const leaveFlag: LeaveOrNotFlag = Number(data.LeaveOrNot) === 1 ? 1 : 0;
        const status = normalizeLegacyAttendanceStatus(data.attendanceStatus, leaveFlag);
        const workStatus = normalizeWorkStatusFromDoc(data.workStatus, status);
        const joiningYear = Number(data.JoiningYear) || 2022;
        const age = Number(data.Age) || 28;
        const annualLeaveQuota = Number.isFinite(Number(data.annualLeaveQuota))
          ? Math.max(0, Math.min(60, Math.trunc(Number(data.annualLeaveQuota))))
          : EMPLOYEE_CONSTRAINTS.annualLeaveQuota.default;

        return {
          id: docSnap.id,
          employeeId: String(data.employeeId ?? ''),
          employeeName: String(data.employeeName ?? ''),
          email: String(data.email ?? ''),
          phone: String(data.phone ?? ''),
          department: String(data.department ?? 'Operasional'),
          jobTitle: String(data.jobTitle ?? 'Staf'),
          employmentType:
            data.employmentType === 'Kontrak' || data.employmentType === 'Magang'
              ? data.employmentType
              : 'Tetap',
          workStatus,
          annualLeaveQuota,
          contractEndDate: String(data.contractEndDate ?? ''),
          photoUrl: String(data.photoUrl ?? ''),
          birthDate: String(data.birthDate ?? `${new Date().getFullYear() - age}-01-15`),
          joiningDate: String(data.joiningDate ?? `${joiningYear}-01-15`),
          Education: data.Education,
          JoiningYear: joiningYear,
          City: String(data.City ?? ''),
          PaymentTier: Number(data.PaymentTier) as 1 | 2 | 3,
          Age: age,
          Gender: data.Gender,
          EverBenched: data.EverBenched === 'Yes' ? 'Yes' : 'No',
          ExperienceInCurrentDomain: Number(data.ExperienceInCurrentDomain) || 0,
          LeaveOrNot: isLeaveOrAbsenceStatus(status) ? 1 : 0,
          attendanceStatus: status,
          lastCheckInTime: String(data.lastCheckInTime ?? ''),
          attendanceNote: normalizeAttendanceNoteForStatus(status, String(data.attendanceNote ?? '')),
          ownerId: String(data.ownerId ?? ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });

      items.sort((a, b) => a.employeeId.localeCompare(b.employeeId, undefined, { numeric: true }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, EMPLOYEES_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAttendanceLogs(
  uid: string,
  onData: (logs: AttendanceLogRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, LOGS_COLLECTION), where('ownerId', '==', uid), limit(1000));

  return onSnapshot(
    q,
    (snapshot) => {
      const logs: AttendanceLogRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const status = normalizeLegacyAttendanceStatus(data.status);
        return {
          id: docSnap.id,
          employeeDocId: String(data.employeeDocId ?? ''),
          employeeId: String(data.employeeId ?? ''),
          employeeName: String(data.employeeName ?? ''),
          date: String(data.date ?? ''),
          status,
          checkInTime: String(data.checkInTime ?? ''),
          note: normalizeAttendanceNoteForStatus(status, String(data.note ?? '')),
          ownerId: String(data.ownerId ?? ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      logs.sort((a, b) => b.date.localeCompare(a.date));
      onData(logs);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, LOGS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToLeaveRequests(
  uid: string,
  onData: (requests: LeaveRequestRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, LEAVE_REQUESTS_COLLECTION),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: LeaveRequestRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const startDate = String(data.startDate ?? '');
        const endDate = String(data.endDate ?? '');
        const durationDays =
          Number.isInteger(Number(data.durationDays)) && Number(data.durationDays) > 0
            ? Number(data.durationDays)
            : calculateLeaveDurationDays(startDate, endDate, DEFAULT_HR_SETTINGS) || 1;
        return {
          id: docSnap.id,
          employeeDocId: String(data.employeeDocId ?? ''),
          employeeId: String(data.employeeId ?? ''),
          employeeName: String(data.employeeName ?? ''),
          department: String(data.department ?? ''),
          leaveType: normalizeLeaveTypeFromDoc(data.leaveType),
          startDate,
          endDate,
          durationDays,
          reason: String(data.reason ?? ''),
          status: (data.status as LeaveRequestStatus) || 'Menunggu',
          reviewedBy: String(data.reviewedBy ?? ''),
          reviewedAt: String(data.reviewedAt ?? ''),
          ownerId: String(data.ownerId ?? ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      items.sort((a, b) => b.startDate.localeCompare(a.startDate));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, LEAVE_REQUESTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAuditLogs(
  uid: string,
  onData: (logs: AuditLogRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, AUDIT_LOGS_COLLECTION), where('ownerId', '==', uid), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AuditLogRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          actorLabel: String(data.actorLabel ?? 'Admin HR'),
          action: String(data.action ?? ''),
          category:
            data.category === 'employee' ||
            data.category === 'leave' ||
            data.category === 'settings'
              ? data.category
              : 'attendance',
          timestamp: String(data.timestamp ?? ''),
          ownerId: String(data.ownerId ?? ''),
          createdAt: data.createdAt,
        };
      });
      items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, AUDIT_LOGS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToHRSettings(
  uid: string,
  onData: (settings: HRSettings) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const ref = doc(db, HR_SETTINGS_COLLECTION, uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_HR_SETTINGS);
        return;
      }
      const data = snap.data();
      const workingDays =
        Array.isArray(data.workingDays) && data.workingDays.length > 0
          ? data.workingDays.map((d) => Number(d)).filter((d) => d >= 0 && d <= 6)
          : DEFAULT_HR_SETTINGS.workingDays;
      const rawHolidays = Array.isArray(data.holidays)
        ? data.holidays
            .filter(
              (h): h is { date: string; name: string } =>
                Boolean(h) && typeof h.date === 'string' && typeof h.name === 'string'
            )
            .slice(0, 80)
        : DEFAULT_HR_SETTINGS.holidays;
      const holidays = upgradeLegacyDefaultHolidays(rawHolidays);
      const branches =
        Array.isArray(data.branches) && data.branches.length > 0
          ? data.branches.map((b) => String(b).trim()).filter(Boolean)
          : DEFAULT_HR_SETTINGS.branches;
      const departments =
        Array.isArray(data.departments) && data.departments.length > 0
          ? data.departments.map((d) => String(d).trim()).filter(Boolean)
          : DEFAULT_HR_SETTINGS.departments;

      onData({
        workStartTime: String(data.workStartTime || DEFAULT_HR_SETTINGS.workStartTime),
        lateThresholdTime: String(
          data.lateThresholdTime || DEFAULT_HR_SETTINGS.lateThresholdTime
        ),
        workingDays,
        holidays,
        branches,
        departments,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `${HR_SETTINGS_COLLECTION}/${uid}`);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveHRSettingsInFirestore(uid: string, settings: HRSettings): Promise<void> {
  const path = `${HR_SETTINGS_COLLECTION}/${uid}`;
  const ref = doc(db, HR_SETTINGS_COLLECTION, uid);
  const payload = {
    workStartTime: settings.workStartTime,
    lateThresholdTime: settings.lateThresholdTime,
    workingDays:
      settings.workingDays.length > 0 ? settings.workingDays.slice(0, 7) : [1, 2, 3, 4, 5],
    holidays: settings.holidays.slice(0, 100).map((h) => ({
      date: h.date.slice(0, 10),
      name: h.name.trim().slice(0, 80),
    })),
    branches:
      settings.branches.length > 0
        ? settings.branches.slice(0, 50).map((b) => b.trim().slice(0, 50))
        : [...DEFAULT_HR_SETTINGS.branches],
    departments:
      settings.departments.length > 0
        ? settings.departments.slice(0, 50).map((d) => d.trim().slice(0, 60))
        : [...DEFAULT_HR_SETTINGS.departments],
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createAuditLogInFirestore(
  uid: string,
  entry: Omit<AuditLogRecord, 'id' | 'ownerId' | 'createdAt'>
): Promise<void> {
  const docId = createSafeDocId('aud');
  const path = `${AUDIT_LOGS_COLLECTION}/${docId}`;
  try {
    await setDoc(doc(db, AUDIT_LOGS_COLLECTION, docId), {
      actorLabel: entry.actorLabel.slice(0, 80),
      action: entry.action.slice(0, 240),
      category: entry.category,
      timestamp: entry.timestamp,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createLeaveRequestInFirestore(
  uid: string,
  payload: Omit<LeaveRequestRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const docId = createSafeDocId('lv');
  const path = `${LEAVE_REQUESTS_COLLECTION}/${docId}`;
  try {
    await setDoc(doc(db, LEAVE_REQUESTS_COLLECTION, docId), {
      employeeDocId: payload.employeeDocId,
      employeeId: payload.employeeId,
      employeeName: payload.employeeName,
      department: payload.department,
      leaveType: payload.leaveType,
      startDate: payload.startDate,
      endDate: payload.endDate,
      durationDays: Math.max(1, Math.min(366, Math.trunc(payload.durationDays || 1))),
      reason: payload.reason.trim().slice(0, 250),
      status: payload.status || 'Menunggu',
      reviewedBy: (payload.reviewedBy || '').slice(0, 100),
      reviewedAt: (payload.reviewedAt || '').slice(0, 40),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function reviewLeaveRequestInFirestore(
  requestId: string,
  status: 'Disetujui' | 'Ditolak',
  reviewedBy: string,
  reviewedAt: string
): Promise<void> {
  const path = `${LEAVE_REQUESTS_COLLECTION}/${requestId}`;
  try {
    await updateDoc(doc(db, LEAVE_REQUESTS_COLLECTION, requestId), {
      status,
      reviewedBy: reviewedBy.slice(0, 100),
      reviewedAt: reviewedAt.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createEmployeeInFirestore(
  rawInput: EmployeeFormInput,
  uid: string
): Promise<string> {
  const sanitized = sanitizeEmployeeInput(rawInput);
  const check = validateEmployeeInput(sanitized);
  if (!check.valid) {
    const firstErr = Object.values(check.errors)[0] || 'Data karyawan tidak valid.';
    throw new Error(firstErr);
  }

  const docId = createSafeDocId('emp');
  const path = `${EMPLOYEES_COLLECTION}/${docId}`;
  try {
    await setDoc(doc(db, EMPLOYEES_COLLECTION, docId), {
      ...sanitized,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    throw error;
  }
}

export async function updateEmployeeInFirestore(
  docId: string,
  rawInput: EmployeeFormInput
): Promise<void> {
  const sanitized = sanitizeEmployeeInput(rawInput);
  const check = validateEmployeeInput(sanitized);
  if (!check.valid) {
    const firstErr = Object.values(check.errors)[0] || 'Data karyawan tidak valid.';
    throw new Error(firstErr);
  }

  const path = `${EMPLOYEES_COLLECTION}/${docId}`;
  try {
    await updateDoc(doc(db, EMPLOYEES_COLLECTION, docId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAttendanceInFirestore(
  employee: EmployeeRecord,
  uid: string,
  status: AttendanceStatus,
  options: {
    date?: string;
    checkInTime?: string;
    note?: string;
  } = {}
): Promise<void> {
  const date = options.date || getTodayIsoDate();
  const isToday = date === getTodayIsoDate();
  const leaveOrNot: LeaveOrNotFlag = isLeaveOrAbsenceStatus(status) ? 1 : 0;
  const hasCheckInClock = status === 'Hadir' || status === 'Terlambat';
  const checkInTime = !hasCheckInClock
    ? ''
    : options.checkInTime !== undefined
      ? options.checkInTime
      : getCurrentTimeHHmm();
  const note = normalizeAttendanceNoteForStatus(status, options.note);

  if (isToday) {
    const nextWorkStatus: WorkStatus =
      employee.workStatus === 'Nonaktif'
        ? 'Nonaktif'
        : status === 'Cuti'
          ? 'Cuti'
          : 'Aktif';
    const empPath = `${EMPLOYEES_COLLECTION}/${employee.id}`;
    try {
      await updateDoc(doc(db, EMPLOYEES_COLLECTION, employee.id), {
        LeaveOrNot: leaveOrNot,
        attendanceStatus: status,
        workStatus: nextWorkStatus,
        lastCheckInTime: checkInTime,
        attendanceNote: note,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, empPath);
    }
  }

  const safeEmpPart = employee.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const logId = `log_${safeEmpPart}_${date}`;
  const logPath = `${LOGS_COLLECTION}/${logId}`;
  try {
    const logRef = doc(db, LOGS_COLLECTION, logId);
    const existingSnap = await getDoc(logRef);
    if (existingSnap.exists()) {
      await updateDoc(logRef, {
        status,
        checkInTime,
        note,
        employeeName: employee.employeeName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(logRef, {
        employeeDocId: employee.id,
        employeeId: employee.employeeId,
        employeeName: employee.employeeName,
        date,
        status,
        checkInTime,
        note,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, logPath);
  }
}

export async function syncApprovedLeaveToAttendanceInFirestore(
  uid: string,
  employee: EmployeeRecord,
  dates: string[],
  note: string,
  todayIso = getTodayIsoDate()
): Promise<void> {
  const cleanNote = normalizeAttendanceNoteForStatus('Cuti', note);
  if (dates.includes(todayIso)) {
    const empPath = `${EMPLOYEES_COLLECTION}/${employee.id}`;
    try {
      await updateDoc(doc(db, EMPLOYEES_COLLECTION, employee.id), {
        LeaveOrNot: 1,
        attendanceStatus: 'Cuti',
        workStatus: employee.workStatus === 'Nonaktif' ? 'Nonaktif' : 'Cuti',
        lastCheckInTime: '',
        attendanceNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, empPath);
    }
  }

  const safeEmpPart = employee.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  for (const date of dates) {
    const logId = `log_${safeEmpPart}_${date}`;
    const logRef = doc(db, LOGS_COLLECTION, logId);
    try {
      const snap = await getDoc(logRef);
      if (snap.exists()) {
        await updateDoc(logRef, {
          status: 'Cuti',
          checkInTime: '',
          note: cleanNote,
          employeeName: employee.employeeName,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(logRef, {
          employeeDocId: employee.id,
          employeeId: employee.employeeId,
          employeeName: employee.employeeName,
          date,
          status: 'Cuti',
          checkInTime: '',
          note: cleanNote,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${LOGS_COLLECTION}/${logId}`);
    }
  }
}

export async function batchUpdateAttendanceInFirestore(
  employees: EmployeeRecord[],
  uid: string,
  status: AttendanceStatus,
  date = getTodayIsoDate(),
  note = '',
  customCheckInTime?: string
): Promise<void> {
  const isToday = date === getTodayIsoDate();
  const leaveOrNot: LeaveOrNotFlag = isLeaveOrAbsenceStatus(status) ? 1 : 0;
  const hasCheckInClock = status === 'Hadir' || status === 'Terlambat';
  const checkInTime = !hasCheckInClock ? '' : customCheckInTime || getCurrentTimeHHmm();
  const cleanNote = normalizeAttendanceNoteForStatus(status, note);
  const chunkSize = 200;

  if (isToday) {
    for (let i = 0; i < employees.length; i += chunkSize) {
      const chunk = employees.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const emp of chunk) {
        const nextWorkStatus: WorkStatus =
          emp.workStatus === 'Nonaktif' ? 'Nonaktif' : status === 'Cuti' ? 'Cuti' : 'Aktif';
        batch.update(doc(db, EMPLOYEES_COLLECTION, emp.id), {
          LeaveOrNot: leaveOrNot,
          attendanceStatus: status,
          workStatus: nextWorkStatus,
          lastCheckInTime: checkInTime,
          attendanceNote: cleanNote,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, EMPLOYEES_COLLECTION);
      }
    }
  }

  for (const emp of employees) {
    const safeEmpPart = emp.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    const logId = `log_${safeEmpPart}_${date}`;
    const logRef = doc(db, LOGS_COLLECTION, logId);
    try {
      const snap = await getDoc(logRef);
      if (snap.exists()) {
        await updateDoc(logRef, {
          status,
          checkInTime,
          note: cleanNote,
          employeeName: emp.employeeName,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(logRef, {
          employeeDocId: emp.id,
          employeeId: emp.employeeId,
          employeeName: emp.employeeName,
          date,
          status,
          checkInTime,
          note: cleanNote,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${LOGS_COLLECTION}/${logId}`);
    }
  }
}

export async function deleteEmployeeInFirestore(docId: string): Promise<void> {
  const path = `${EMPLOYEES_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, EMPLOYEES_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchDeleteEmployeesInFirestore(docIds: string[]): Promise<void> {
  const chunkSize = 400;
  for (let i = 0; i < docIds.length; i += chunkSize) {
    const chunk = docIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, EMPLOYEES_COLLECTION, id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, EMPLOYEES_COLLECTION);
    }
  }
}

export async function batchImportEmployeesToFirestore(
  recordsToCreate: EmployeeFormInput[],
  uid: string,
  recordsToOverwrite: Array<{ docId: string; data: EmployeeFormInput }> = []
): Promise<number> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Silakan masuk terlebih dahulu sebelum mengimpor data ke Cloud Firestore.');
  }

  const validCreates = recordsToCreate
    .map((r) => sanitizeEmployeeInput(r))
    .filter((r) => validateEmployeeInput(r).valid);

  const validOverwrites = recordsToOverwrite
    .map((item) => ({ docId: item.docId, data: sanitizeEmployeeInput(item.data) }))
    .filter((item) => validateEmployeeInput(item.data).valid);

  if (validCreates.length === 0 && validOverwrites.length === 0) {
    throw new Error('Tidak ada baris valid untuk diimpor.');
  }

  const chunkSize = 400;
  let importedCount = 0;

  for (let i = 0; i < validCreates.length; i += chunkSize) {
    const chunk = validCreates.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const docId = createSafeDocId('emp');
      const ref = doc(db, EMPLOYEES_COLLECTION, docId);
      batch.set(ref, {
        ...item,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      importedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, EMPLOYEES_COLLECTION);
    }
  }

  for (let i = 0; i < validOverwrites.length; i += chunkSize) {
    const chunk = validOverwrites.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const ref = doc(db, EMPLOYEES_COLLECTION, item.docId);
      batch.update(ref, {
        ...item.data,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      importedCount += chunk.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, EMPLOYEES_COLLECTION);
    }
  }

  return importedCount;
}

async function deleteAllInCollectionForUser(colName: string, uid: string): Promise<number> {
  const q = query(collection(db, colName), where('ownerId', '==', uid), limit(500));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return 0;
  const chunkSize = 400;
  let deleted = 0;
  const docs = snapshot.docs;
  for (let i = 0; i < docs.length; i += chunkSize) {
    const batch = writeBatch(db);
    const chunk = docs.slice(i, i + chunkSize);
    for (const docSnap of chunk) {
      batch.delete(docSnap.ref);
    }
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

export async function resetEmployeesInFirestore(uid: string): Promise<number> {
  try {
    const deleted = await deleteAllInCollectionForUser(EMPLOYEES_COLLECTION, uid);
    await deleteAllInCollectionForUser(LOGS_COLLECTION, uid);
    await deleteAllInCollectionForUser(LEAVE_REQUESTS_COLLECTION, uid);
    await deleteAllInCollectionForUser(AUDIT_LOGS_COLLECTION, uid);
    return deleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, EMPLOYEES_COLLECTION);
    return 0;
  }
}
