import type {
  AttendanceLogRecord,
  AuditLogRecord,
  EmployeeFormInput,
  EmployeeRecord,
  HRSettings,
  LeaveRequestRecord,
  LeaveRequestStatus,
} from '../types/employee';
import {
  DEFAULT_HR_SETTINGS,
  EMPLOYEE_CONSTRAINTS,
  normalizeAttendanceNoteForStatus,
  normalizeLegacyAttendanceStatus,
  sanitizeEmployeeInput,
} from './employeeValidation';

export interface PegaweBackupPayload {
  version: 1;
  app: 'Pegawe';
  exportedAt: string;
  employees: EmployeeRecord[];
  attendanceLogs: AttendanceLogRecord[];
  leaveRequests: LeaveRequestRecord[];
  auditLogs: AuditLogRecord[];
  hrSettings: HRSettings;
}

export function buildBackupPayload(params: {
  employees: EmployeeRecord[];
  attendanceLogs: AttendanceLogRecord[];
  leaveRequests: LeaveRequestRecord[];
  auditLogs: AuditLogRecord[];
  hrSettings: HRSettings;
}): PegaweBackupPayload {
  return {
    version: 1,
    app: 'Pegawe',
    exportedAt: new Date().toISOString(),
    employees: params.employees,
    attendanceLogs: params.attendanceLogs,
    leaveRequests: params.leaveRequests,
    auditLogs: params.auditLogs,
    hrSettings: params.hrSettings,
  };
}

export type BackupParseResult =
  | { valid: true; payload: PegaweBackupPayload }
  | { valid: false; error: string };

export function parseAndValidateBackupPayload(rawJson: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'File cadangan tidak valid (bukan format JSON yang benar).' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Struktur file cadangan tidak dikenali.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'Pegawe' || !Array.isArray(obj.employees)) {
    return {
      valid: false,
      error: 'File JSON ini bukan file cadangan Pegawe yang valid.',
    };
  }

  const employees: EmployeeRecord[] = [];
  for (let i = 0; i < obj.employees.length; i += 1) {
    const raw = obj.employees[i];
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const sanitized = sanitizeEmployeeInput(item as unknown as EmployeeFormInput);
    if (!sanitized.employeeId || !sanitized.employeeName) continue;
    employees.push({
      ...sanitized,
      id:
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id.trim()
          : `restored_${Date.now()}_${i + 1}`,
    });
  }

  const attendanceLogs: AttendanceLogRecord[] = Array.isArray(obj.attendanceLogs)
    ? obj.attendanceLogs
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((item, idx) => {
          const status = normalizeLegacyAttendanceStatus(item.status);
          return {
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim()
                : `log_restored_${idx + 1}`,
            employeeDocId: String(item.employeeDocId ?? ''),
            employeeId: String(item.employeeId ?? ''),
            employeeName: String(item.employeeName ?? ''),
            date: String(item.date ?? ''),
            status,
            checkInTime: String(item.checkInTime ?? ''),
            note: normalizeAttendanceNoteForStatus(status, String(item.note ?? '')),
          };
        })
        .filter((log) => EMPLOYEE_CONSTRAINTS.datePattern.test(log.date) && Boolean(log.employeeId))
    : [];

  const leaveRequests: LeaveRequestRecord[] = Array.isArray(obj.leaveRequests)
    ? obj.leaveRequests
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((item, idx): LeaveRequestRecord => {
          const status: LeaveRequestStatus =
            item.status === 'Disetujui' || item.status === 'Ditolak' ? item.status : 'Menunggu';
          return {
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim()
                : `lv_restored_${idx + 1}`,
            employeeDocId: String(item.employeeDocId ?? ''),
            employeeId: String(item.employeeId ?? ''),
            employeeName: String(item.employeeName ?? ''),
            department: String(item.department ?? ''),
            leaveType: EMPLOYEE_CONSTRAINTS.leaveRequestTypeEnum.includes(
              item.leaveType as LeaveRequestRecord['leaveType']
            )
              ? (item.leaveType as LeaveRequestRecord['leaveType'])
              : 'Cuti Tahunan',
            startDate: String(item.startDate ?? ''),
            endDate: String(item.endDate ?? ''),
            durationDays: Math.max(1, Math.trunc(Number(item.durationDays) || 1)),
            reason: String(item.reason ?? ''),
            status,
            reviewedBy: String(item.reviewedBy ?? ''),
            reviewedAt: String(item.reviewedAt ?? ''),
          };
        })
        .filter(
          (req) =>
            EMPLOYEE_CONSTRAINTS.datePattern.test(req.startDate) &&
            EMPLOYEE_CONSTRAINTS.datePattern.test(req.endDate)
        )
    : [];

  const auditLogs: AuditLogRecord[] = Array.isArray(obj.auditLogs)
    ? obj.auditLogs
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((item, idx): AuditLogRecord => {
          const category: AuditLogRecord['category'] =
            item.category === 'employee' ||
            item.category === 'leave' ||
            item.category === 'settings'
              ? item.category
              : 'attendance';
          return {
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim()
                : `aud_restored_${idx + 1}`,
            actorLabel: String(item.actorLabel ?? 'Admin HR'),
            action: String(item.action ?? ''),
            category,
            timestamp: String(item.timestamp ?? new Date().toISOString()),
          };
        })
        .filter((log) => Boolean(log.action))
    : [];

  const rawSettings =
    obj.hrSettings && typeof obj.hrSettings === 'object'
      ? (obj.hrSettings as Record<string, unknown>)
      : null;

  const hrSettings: HRSettings = rawSettings
    ? {
        workStartTime: EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(
          String(rawSettings.workStartTime ?? '')
        )
          ? String(rawSettings.workStartTime)
          : DEFAULT_HR_SETTINGS.workStartTime,
        lateThresholdTime: EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(
          String(rawSettings.lateThresholdTime ?? '')
        )
          ? String(rawSettings.lateThresholdTime)
          : DEFAULT_HR_SETTINGS.lateThresholdTime,
        workingDays:
          Array.isArray(rawSettings.workingDays) && rawSettings.workingDays.length > 0
            ? rawSettings.workingDays
                .map((d) => Number(d))
                .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
            : DEFAULT_HR_SETTINGS.workingDays,
        holidays: Array.isArray(rawSettings.holidays)
          ? rawSettings.holidays
              .filter(
                (h): h is { date: string; name: string } =>
                  Boolean(h) &&
                  typeof h === 'object' &&
                  typeof (h as { date?: unknown }).date === 'string' &&
                  EMPLOYEE_CONSTRAINTS.datePattern.test((h as { date: string }).date) &&
                  typeof (h as { name?: unknown }).name === 'string'
              )
              .slice(0, 80)
          : DEFAULT_HR_SETTINGS.holidays,
        branches:
          Array.isArray(rawSettings.branches) && rawSettings.branches.length > 0
            ? rawSettings.branches.map((b) => String(b).trim()).filter(Boolean)
            : DEFAULT_HR_SETTINGS.branches,
        departments:
          Array.isArray(rawSettings.departments) && rawSettings.departments.length > 0
            ? rawSettings.departments.map((d) => String(d).trim()).filter(Boolean)
            : DEFAULT_HR_SETTINGS.departments,
      }
    : DEFAULT_HR_SETTINGS;

  return {
    valid: true,
    payload: {
      version: 1,
      app: 'Pegawe',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      employees,
      attendanceLogs,
      leaveRequests,
      auditLogs,
      hrSettings,
    },
  };
}
