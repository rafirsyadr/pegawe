import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSampleAttendanceLogs,
  exportEmployeesToCsv,
  exportMonthlyReportToCsv,
  generateCsvTemplate,
  getKaggleSample30,
  parseKaggleCsv,
} from './kaggleData';
import {
  computeAgeGenderDistribution,
  computeAttendanceTrend,
  computeCityDistribution,
  computeDashboardKpis,
  computeEducationBreakdown,
  computeExpiringContracts,
  computeLeaveAlerts,
  computeMonthlyAttendanceReport,
  computePaymentTierBreakdown,
  filterEmployees,
  sortEmployees,
} from './analytics';
import {
  DEFAULT_HR_SETTINGS,
  calculateAgeFromBirthDate,
  calculateLeaveDurationDays,
  calculateRemainingAnnualLeave,
  formatIndonesianDate,
  formatIndonesianShortDate,
  getHolidayInfo,
  hasLeaveDateConflict,
  isNonPresentStatus,
  normalizeAttendanceNoteForStatus,
  resolveCheckInStatus,
  sanitizeEmployeeInput,
  upgradeLegacyDefaultHolidays,
  validateEmployeeInput,
} from './employeeValidation';
import { buildBackupPayload, parseAndValidateBackupPayload } from './backupData';
import type { AttendanceLogRecord, EmployeeRecord, LeaveRequestRecord } from '../types/employee';

test('getKaggleSample30 returns 30 valid realistic Indonesian-branch records (~80%+ Hadir, notes only on non-present)', () => {
  const refDate = new Date('2026-12-07'); // Senin
  const sample = getKaggleSample30(refDate);
  assert.equal(sample.length, 30);
  assert.equal(sample[0].employeeId, 'EMP-001');
  assert.equal(sample[0].City, 'Jakarta');
  assert.equal(sample[0].workStatus, 'Aktif');
  assert.equal(sample[0].annualLeaveQuota, 12);

  const presentCount = sample.filter((e) => e.attendanceStatus === 'Hadir').length;
  assert.ok(presentCount >= 23, `Expected ~85% Hadir, got ${presentCount}/30`);

  for (const record of sample) {
    const validation = validateEmployeeInput(record, { referenceDate: refDate });
    assert.equal(validation.valid, true, `Expected valid record ${record.employeeId}`);
    if (!isNonPresentStatus(record.attendanceStatus)) {
      assert.equal(
        record.attendanceNote,
        '',
        `Present/pending employee ${record.employeeId} must have empty note`
      );
    }
  }
});

test('Indonesian date formatting, auto-late logic, and note clearing work consistently', () => {
  assert.equal(formatIndonesianDate('2021-01-02'), '2 Jan 2021');
  assert.equal(formatIndonesianDate('2026-12-06'), '6 Des 2026');
  assert.equal(formatIndonesianShortDate('2026-12-06'), '6 Des');

  assert.equal(resolveCheckInStatus('08:00', '08:15'), 'Hadir');
  assert.equal(resolveCheckInStatus('08:15', '08:15'), 'Hadir');
  assert.equal(resolveCheckInStatus('08:16', '08:15'), 'Terlambat');

  // Catatan otomatis dihapus untuk Hadir & Belum Absen, dipertahankan untuk non-hadir
  assert.equal(normalizeAttendanceNoteForStatus('Hadir', 'Macet'), '');
  assert.equal(normalizeAttendanceNoteForStatus('Belum Absen', 'Izin'), '');
  assert.equal(normalizeAttendanceNoteForStatus('Terlambat', 'Macet pagi'), 'Macet pagi');
  assert.equal(normalizeAttendanceNoteForStatus('Sakit', 'Demam'), 'Demam');
  assert.equal(normalizeAttendanceNoteForStatus('Alpa', 'Tanpa kabar'), 'Tanpa kabar');
});

test('getHolidayInfo detects configured weekends and complete 2026/2027 national holidays', () => {
  // 2026-12-05 Sabtu, 2026-12-06 Minggu, 2026-12-07 Senin, 2026-12-25 Natal
  assert.equal(getHolidayInfo('2026-12-05', DEFAULT_HR_SETTINGS).isHoliday, true);
  assert.equal(getHolidayInfo('2026-12-06', DEFAULT_HR_SETTINGS).isHoliday, true);
  assert.equal(getHolidayInfo('2026-12-07', DEFAULT_HR_SETTINGS).isHoliday, false);
  assert.equal(getHolidayInfo('2026-12-25', DEFAULT_HR_SETTINGS).isHoliday, true);
  assert.ok(
    getHolidayInfo('2026-12-25', DEFAULT_HR_SETTINGS).reason.includes('Natal')
  );

  // Cuti bersama 2026 & libur awal 2027
  assert.equal(getHolidayInfo('2026-03-20', DEFAULT_HR_SETTINGS).isHoliday, true);
  assert.equal(getHolidayInfo('2026-12-24', DEFAULT_HR_SETTINGS).isHoliday, true);
  assert.equal(getHolidayInfo('2027-01-01', DEFAULT_HR_SETTINGS).isHoliday, true);
  assert.equal(getHolidayInfo('2027-03-10', DEFAULT_HR_SETTINGS).isHoliday, true);
  assert.ok(DEFAULT_HR_SETTINGS.holidays.some((h) => h.date.startsWith('2027-')));
});

test('leave duration, annual leave balance, and overlapping date conflict prevention work accurately', () => {
  // Jumat 4 Des 2026 s/d Senin 7 Des 2026 => Jumat + Senin = 2 hari kerja (Sabtu/Minggu libur)
  const duration = calculateLeaveDurationDays('2026-12-04', '2026-12-07', DEFAULT_HR_SETTINGS);
  assert.equal(duration, 2);

  const emp: EmployeeRecord = {
    ...(getKaggleSample30()[0] as EmployeeRecord),
    id: 'emp_1',
    annualLeaveQuota: 12,
  };

  const leaves: LeaveRequestRecord[] = [
    {
      id: 'lv_1',
      employeeDocId: 'emp_1',
      employeeId: emp.employeeId,
      employeeName: emp.employeeName,
      department: emp.department,
      leaveType: 'Cuti Tahunan',
      startDate: '2026-12-04',
      endDate: '2026-12-07',
      durationDays: 2,
      reason: 'Acara keluarga',
      status: 'Disetujui',
      reviewedBy: 'Admin HR',
      reviewedAt: '2026-12-01T08:00:00Z',
    },
    {
      id: 'lv_2',
      employeeDocId: 'emp_1',
      employeeId: emp.employeeId,
      employeeName: emp.employeeName,
      department: emp.department,
      leaveType: 'Izin',
      startDate: '2026-12-10',
      endDate: '2026-12-10',
      durationDays: 1,
      reason: 'Sudah ditolak',
      status: 'Ditolak',
      reviewedBy: 'Admin HR',
      reviewedAt: '2026-12-01T09:00:00Z',
    },
  ];

  const balance = calculateRemainingAnnualLeave(emp, leaves, 2026, DEFAULT_HR_SETTINGS);
  assert.equal(balance.quota, 12);
  assert.equal(balance.used, 2);
  assert.equal(balance.remaining, 10);

  // Bentrok dengan lv_1
  assert.ok(hasLeaveDateConflict(leaves, 'emp_1', '2026-12-07', '2026-12-08'));
  // Tidak bentrok dengan lv_2 karena Ditolak
  assert.equal(hasLeaveDateConflict(leaves, 'emp_1', '2026-12-10', '2026-12-10'), null);
});

test('validateEmployeeInput rejects duplicate employeeId and contradictory birth/join dates', () => {
  const sample = getKaggleSample30();
  const base = sample[0];
  const existing = [{ id: 'doc_1', employeeId: 'EMP-001' }];

  const dupRes = validateEmployeeInput(base, {
    existingEmployees: existing,
    editingDocId: null,
  });
  assert.equal(dupRes.valid, false);
  assert.ok(dupRes.errors.employeeId?.includes('sudah digunakan'));

  const badDateRes = validateEmployeeInput(
    {
      ...base,
      employeeId: 'EMP-999',
      birthDate: '2015-01-01',
    },
    { referenceDate: new Date('2026-06-01') }
  );
  assert.equal(badDateRes.valid, false);
  assert.ok(badDateRes.errors.birthDate);
});

test('calculateAgeFromBirthDate computes exact age', () => {
  const ref = new Date('2026-12-06');
  assert.equal(calculateAgeFromBirthDate('1995-05-10', ref), 31);
  assert.equal(calculateAgeFromBirthDate('1995-12-25', ref), 30);
});

test('parseKaggleCsv handles valid CSV, all rows by default, and specific per-row errors', () => {
  const csv = `Education,JoiningYear,City,PaymentTier,Age,Gender,EverBenched,ExperienceInCurrentDomain,LeaveOrNot
Bachelors,2017,jakarta,3,34,Male,No,0,0
Bachelors,2017,Bandung,3,abc,Male,No,2,0
Masters,2015,Surabaya,2,29,Female,Yes,4,1`;

  const result = parseKaggleCsv(csv, null, 5);
  assert.equal(result.totalDataRows, 3);
  assert.equal(result.records.length, 2);
  assert.equal(result.errors.length, 1);
  assert.ok(result.errors[0].includes('Baris 3:'));
  assert.equal(result.records[0].City, 'Jakarta');
  assert.equal(result.records[1].City, 'Surabaya');
  assert.equal(result.records[1].LeaveOrNot, 1);
  assert.ok(['Cuti', 'Sakit', 'Izin'].includes(result.records[1].attendanceStatus));
});

test('generateCsvTemplate, employee CSV export, and monthly report CSV export work cleanly', () => {
  const template = generateCsvTemplate();
  const parsed = parseKaggleCsv(template, null, 0);
  assert.equal(parsed.records.length, 2);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.records[1].attendanceStatus, 'Belum Absen');

  const refDate = new Date('2026-12-07');
  const sample = getKaggleSample30(refDate).map((item, idx) => ({
    ...item,
    id: `doc-${idx + 1}`,
  })) as EmployeeRecord[];
  const exported = exportEmployeesToCsv(sample);
  assert.ok(exported.startsWith('\uFEFF'));
  assert.ok(exported.includes('EMP-001;'));
  assert.ok(exported.includes('Jakarta'));

  const logs = buildSampleAttendanceLogs(sample, 10, refDate, DEFAULT_HR_SETTINGS);
  const reportRows = computeMonthlyAttendanceReport(
    sample,
    logs,
    [],
    DEFAULT_HR_SETTINGS,
    '2026-12',
    {},
    refDate
  );
  assert.equal(reportRows.length, 30);
  assert.ok(reportRows[0].workingDays > 0);
  const reportCsv = exportMonthlyReportToCsv(reportRows, '2026-12');
  assert.ok(reportCsv.startsWith('\uFEFF'));
  assert.ok(reportCsv.includes('Desember 2026;EMP-001;'));
});

test('computeDashboardKpis and distributions calculate active workforce and hide empty age brackets', () => {
  const refDate = new Date('2026-12-07');
  const sample = getKaggleSample30(refDate).map((item, idx) => ({
    ...item,
    id: `doc-${idx + 1}`,
  })) as EmployeeRecord[];

  const kpis = computeDashboardKpis(sample, refDate);
  assert.equal(kpis.totalEmployees, 30);
  assert.equal(kpis.totalActiveWorkStatus, 30);
  assert.equal(
    kpis.presentCount +
      kpis.lateCount +
      kpis.leaveSickPermitCount +
      kpis.absentCount +
      kpis.notCheckedInCount,
    30
  );

  const expiring = computeExpiringContracts(sample, 30, refDate);
  assert.equal(expiring.length, kpis.expiringContractsCount);

  const cities = computeCityDistribution(sample);
  assert.equal(cities.reduce((acc, c) => acc + c.total, 0), 30);

  const edu = computeEducationBreakdown(sample);
  assert.equal(edu.reduce((acc, e) => acc + e.count, 0), 30);

  const tiers = computePaymentTierBreakdown(sample);
  assert.equal(tiers.reduce((acc, t) => acc + t.count, 0), 30);

  const ageGender = computeAgeGenderDistribution(sample);
  assert.equal(ageGender.reduce((acc, g) => acc + g.total, 0), 30);
  assert.ok(ageGender.every((g) => g.total > 0));
});

test('filterEmployees filters by workStatus, sortEmployees sorts cleanly, and leave alerts/trends work', () => {
  const refDate = new Date('2026-12-07');
  const sample = getKaggleSample30(refDate).map((item, idx) => ({
    ...item,
    id: `doc-${idx + 1}`,
  })) as EmployeeRecord[];

  const cutiEmployees = filterEmployees(sample, {
    search: '',
    city: 'all',
    education: 'all',
    paymentTier: 'all',
    department: 'all',
    workStatus: 'Cuti',
  });
  assert.ok(cutiEmployees.every((e) => e.workStatus === 'Cuti'));

  const sortedByNameDesc = sortEmployees(sample, 'employeeName', 'desc');
  assert.ok(
    sortedByNameDesc[0].employeeName.localeCompare(sortedByNameDesc[1].employeeName, 'id') >= 0
  );

  const logs: AttendanceLogRecord[] = [
    {
      id: 'l1',
      employeeDocId: sample[1].id,
      employeeId: sample[1].employeeId,
      employeeName: sample[1].employeeName,
      date: '2026-12-04',
      status: 'Sakit',
      checkInTime: '',
      note: 'Demam',
    },
    {
      id: 'l2',
      employeeDocId: sample[1].id,
      employeeId: sample[1].employeeId,
      employeeName: sample[1].employeeName,
      date: '2026-12-03',
      status: 'Sakit',
      checkInTime: '',
      note: 'Demam',
    },
  ];
  const alerts = computeLeaveAlerts(sample, logs, 3, refDate);
  assert.ok(alerts.some((a) => a.employee.id === sample[1].id && a.consecutiveLeaveDays === 3));

  const trend = computeAttendanceTrend(sample, logs, 7, refDate);
  assert.equal(trend.length, 7);
  assert.equal(trend[6].displayDate, '7 Des');
});

test('sanitizeEmployeeInput clears note when Hadir/Belum Absen and keeps note for non-present', () => {
  const sanitizedPresent = sanitizeEmployeeInput({
    ...(getKaggleSample30()[0] as EmployeeRecord),
    attendanceStatus: 'Hadir',
    attendanceNote: 'Seharusnya terhapus otomatis',
  });
  assert.equal(sanitizedPresent.attendanceNote, '');
  assert.equal(sanitizedPresent.LeaveOrNot, 0);

  const sanitizedSick = sanitizeEmployeeInput({
    ...(getKaggleSample30()[0] as EmployeeRecord),
    City: ' jakarta ',
    attendanceStatus: 'Sakit',
    lastCheckInTime: '08:00',
    attendanceNote: 'Surat dokter',
  });
  assert.equal(sanitizedSick.City, 'Jakarta');
  assert.equal(sanitizedSick.LeaveOrNot, 1);
  assert.equal(sanitizedSick.lastCheckInTime, '');
  assert.equal(sanitizedSick.attendanceNote, 'Surat dokter');
});

test('backupData roundtrip, validation errors, and upgradeLegacyDefaultHolidays work reliably', () => {
  const upgraded = upgradeLegacyDefaultHolidays([
    { date: '2026-01-01', name: 'Tahun Baru Masehi' },
    { date: '2026-05-01', name: 'Hari Buruh' },
    { date: '2026-08-17', name: 'HUT RI' },
    { date: '2026-12-25', name: 'Natal' },
  ]);
  assert.ok(upgraded.length > 25);
  assert.ok(upgraded.some((h) => h.date.startsWith('2027-')));

  const sample = getKaggleSample30().map((item, idx) => ({
    ...item,
    id: `emp_${idx + 1}`,
  })) as EmployeeRecord[];
  const payload = buildBackupPayload({
    employees: sample,
    attendanceLogs: [],
    leaveRequests: [],
    auditLogs: [],
    hrSettings: DEFAULT_HR_SETTINGS,
  });
  const parsedOk = parseAndValidateBackupPayload(JSON.stringify(payload));
  assert.equal(parsedOk.valid, true);
  if (parsedOk.valid) {
    assert.equal(parsedOk.payload.employees.length, 30);
    assert.equal(parsedOk.payload.hrSettings.holidays.length, DEFAULT_HR_SETTINGS.holidays.length);
  }

  const parsedBad = parseAndValidateBackupPayload('{"app":"Other"}');
  assert.equal(parsedBad.valid, false);

  // Empty birthDate, joiningDate, Gender, Education must fail validation cleanly
  const emptyDraftRes = validateEmployeeInput({
    ...sample[0],
    birthDate: '',
    joiningDate: '',
    Gender: '' as unknown as EmployeeRecord['Gender'],
    Education: '' as unknown as EmployeeRecord['Education'],
  });
  assert.equal(emptyDraftRes.valid, false);
  assert.ok(emptyDraftRes.errors.birthDate);
  assert.ok(emptyDraftRes.errors.joiningDate);
  assert.ok(emptyDraftRes.errors.Gender);
  assert.ok(emptyDraftRes.errors.Education);
});
