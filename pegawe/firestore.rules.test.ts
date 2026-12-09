import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidFirestoreDocId, validateEmployeeInput } from './src/utils/employeeValidation';
import type { EmployeeFormInput } from './src/types/employee';

interface MockAuth {
  uid: string;
  email: string;
  email_verified: boolean;
}

const ADMIN_EMAIL = 'rafiirsyadramadhan95@gmail.com';
const SECOND_ADMIN_EMAIL = 'admin@pegawe.com';
const ADMIN_EMAILS = [ADMIN_EMAIL, SECOND_ADMIN_EMAIL];

const REQUIRED_KEYS = [
  'employeeId',
  'employeeName',
  'email',
  'phone',
  'department',
  'jobTitle',
  'employmentType',
  'workStatus',
  'annualLeaveQuota',
  'contractEndDate',
  'photoUrl',
  'birthDate',
  'joiningDate',
  'Education',
  'JoiningYear',
  'City',
  'PaymentTier',
  'Age',
  'Gender',
  'EverBenched',
  'ExperienceInCurrentDomain',
  'LeaveOrNot',
  'attendanceStatus',
  'lastCheckInTime',
  'attendanceNote',
  'ownerId',
  'createdAt',
  'updatedAt',
];

function isAdminAuth(auth: MockAuth | null): boolean {
  return Boolean(auth && auth.email_verified && ADMIN_EMAILS.includes(auth.email));
}

function simulateRuleCreate(
  auth: MockAuth | null,
  docId: string,
  payload: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isAdminAuth(auth) || !auth) return 'PERMISSION_DENIED';
  if (!isValidFirestoreDocId(docId)) return 'PERMISSION_DENIED';

  const payloadKeys = Object.keys(payload);
  const hasAll = REQUIRED_KEYS.every((k) => payloadKeys.includes(k));
  const hasOnly = payloadKeys.every((k) => REQUIRED_KEYS.includes(k));
  if (!hasAll || !hasOnly) return 'PERMISSION_DENIED';

  if (payload.ownerId !== auth.uid) return 'PERMISSION_DENIED';
  if (payload.createdAt !== 'SERVER_TIME' || payload.updatedAt !== 'SERVER_TIME') {
    return 'PERMISSION_DENIED';
  }

  const validation = validateEmployeeInput(payload as unknown as EmployeeFormInput);
  return validation.valid ? 'ALLOW' : 'PERMISSION_DENIED';
}

function simulateRuleRead(
  auth: MockAuth | null,
  existingDoc: { ownerId: string }
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!isAdminAuth(auth) || !auth) return 'PERMISSION_DENIED';
  return existingDoc.ownerId === auth.uid ? 'ALLOW' : 'PERMISSION_DENIED';
}

const VALID_ADMIN_AUTH: MockAuth = {
  uid: 'admin_123',
  email: ADMIN_EMAIL,
  email_verified: true,
};

const NON_ADMIN_AUTH: MockAuth = {
  uid: 'user_456',
  email: 'karyawan@perusahaan.id',
  email_verified: true,
};

const VALID_PAYLOAD: Record<string, unknown> = {
  employeeId: 'EMP-001',
  employeeName: 'Aditya Pratama',
  email: 'aditya.pratama@pegawe.co.id',
  phone: '+62 812-3456-7890',
  department: 'Teknologi Informasi',
  jobTitle: 'Software Engineer',
  employmentType: 'Tetap',
  workStatus: 'Aktif',
  annualLeaveQuota: 12,
  contractEndDate: '',
  photoUrl: '',
  birthDate: '1995-05-10',
  joiningDate: '2022-03-01',
  Education: 'Bachelors',
  JoiningYear: 2022,
  City: 'Jakarta',
  PaymentTier: 3,
  Age: 31,
  Gender: 'Male',
  EverBenched: 'No',
  ExperienceInCurrentDomain: 4,
  LeaveOrNot: 0,
  attendanceStatus: 'Belum Absen',
  lastCheckInTime: '',
  attendanceNote: '',
  ownerId: 'admin_123',
  createdAt: 'SERVER_TIME',
  updatedAt: 'SERVER_TIME',
};

test('Valid verified Admin payload (including workStatus, annualLeaveQuota, Sakit/Alpa) is allowed', () => {
  assert.equal(simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', VALID_PAYLOAD), 'ALLOW');
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_2', {
      ...VALID_PAYLOAD,
      employmentType: 'Kontrak',
      contractEndDate: '2027-06-30',
      attendanceStatus: 'Sakit',
      LeaveOrNot: 1,
      attendanceNote: 'Surat dokter',
    }),
    'ALLOW'
  );
  assert.equal(
    simulateRuleCreate(
      { uid: 'admin_pegawe_1', email: SECOND_ADMIN_EMAIL, email_verified: true },
      'emp_doc_3',
      { ...VALID_PAYLOAD, ownerId: 'admin_pegawe_1' }
    ),
    'ALLOW'
  );
});

test('Non-admin authenticated user and Dirty Dozen payloads return PERMISSION_DENIED', () => {
  // 0. Non-admin user even if email_verified=true and matching ownerId
  assert.equal(
    simulateRuleCreate(NON_ADMIN_AUTH, 'emp_doc_1', { ...VALID_PAYLOAD, ownerId: 'user_456' }),
    'PERMISSION_DENIED'
  );
  assert.equal(simulateRuleRead(NON_ADMIN_AUTH, { ownerId: 'user_456' }), 'PERMISSION_DENIED');

  // 1. Unauthenticated Create
  assert.equal(simulateRuleCreate(null, 'emp_doc_1', VALID_PAYLOAD), 'PERMISSION_DENIED');

  // 2. Unverified Admin Email Write
  assert.equal(
    simulateRuleCreate({ ...VALID_ADMIN_AUTH, email_verified: false }, 'emp_doc_1', VALID_PAYLOAD),
    'PERMISSION_DENIED'
  );

  // 3. Identity Spoofing
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', { ...VALID_PAYLOAD, ownerId: 'other_user' }),
    'PERMISSION_DENIED'
  );

  // 4. Shadow / Ghost Field
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', { ...VALID_PAYLOAD, isSuperAdmin: true }),
    'PERMISSION_DENIED'
  );

  // 5. Invalid Document ID Poisoning
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'bad$id!with.chars', VALID_PAYLOAD),
    'PERMISSION_DENIED'
  );

  // 6. Oversized String (Denial of Wallet)
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', {
      ...VALID_PAYLOAD,
      employeeName: 'A'.repeat(250),
    }),
    'PERMISSION_DENIED'
  );

  // 7. Invalid Enum Education
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', { ...VALID_PAYLOAD, Education: 'SMP' }),
    'PERMISSION_DENIED'
  );

  // 8. Out-of-Range PaymentTier
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', { ...VALID_PAYLOAD, PaymentTier: 99 }),
    'PERMISSION_DENIED'
  );

  // 9. Spoofed Timestamp on Create
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', { ...VALID_PAYLOAD, createdAt: '2020-01-01' }),
    'PERMISSION_DENIED'
  );

  // 10. Cross-Tenant Read
  assert.equal(
    simulateRuleRead(VALID_ADMIN_AUTH, { ownerId: 'other_admin' }),
    'PERMISSION_DENIED'
  );

  // 11. Admin Email Spoofing (unverified)
  assert.equal(
    simulateRuleRead(
      { uid: 'admin_123', email: ADMIN_EMAIL, email_verified: false },
      { ownerId: 'admin_123' }
    ),
    'PERMISSION_DENIED'
  );
  assert.equal(
    simulateRuleCreate(
      { uid: 'admin_pegawe_1', email: SECOND_ADMIN_EMAIL, email_verified: false },
      'emp_doc_3',
      { ...VALID_PAYLOAD, ownerId: 'admin_pegawe_1' }
    ),
    'PERMISSION_DENIED'
  );

  // 12. Unsafe Photo URL Scheme Injection (XSS)
  assert.equal(
    simulateRuleCreate(VALID_ADMIN_AUTH, 'emp_doc_1', {
      ...VALID_PAYLOAD,
      photoUrl: 'javascript:alert(1)',
    }),
    'PERMISSION_DENIED'
  );
});
