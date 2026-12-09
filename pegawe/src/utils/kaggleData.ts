import type {
  AttendanceLogRecord,
  AttendanceStatus,
  AuditLogRecord,
  EducationLevel,
  EmployeeFormInput,
  EmployeeRecord,
  EmploymentType,
  EverBenchedType,
  GenderType,
  HRSettings,
  LeaveOrNotFlag,
  LeaveRequestRecord,
  MonthlyReportRow,
  WorkStatus,
} from '../types/employee';
import {
  CANONICAL_DEPARTMENTS,
  DEFAULT_HR_SETTINGS,
  calculateAgeFromBirthDate,
  calculateLeaveDurationDays,
  formatIndonesianMonthYear,
  getHolidayInfo,
  getTodayIsoDate,
  isLeaveOrAbsenceStatus,
  normalizeAttendanceNoteForStatus,
  normalizeCityName,
  normalizeIndonesianPhone,
  normalizeLegacyAttendanceStatus,
} from './employeeValidation';

const MALE_NAMES = [
  'Aditya Pratama',
  'Budi Santoso',
  'Dimas Wijaya',
  'Eko Saputra',
  'Fajar Nugroho',
  'Gilang Ramadhan',
  'Hendra Kusuma',
  'Indra Gunawan',
  'Joko Susilo',
  'Kevin Halim',
  'Lukman Hakim',
  'Mahendra Putra',
  'Naufal Hidayat',
  'Oki Setiawan',
  'Panji Wibowo',
  'Rafi Irsyad',
  'Rizky Firmansyah',
  'Satria Permana',
  'Taufik Hidayat',
  'Yoga Prasetyo',
];

const FEMALE_NAMES = [
  'Alya Putri',
  'Bella Kartika',
  'Citra Lestari',
  'Dewi Anggraini',
  'Erika Maharani',
  'Fitri Handayani',
  'Gita Nirmala',
  'Hana Salsabila',
  'Intan Permata',
  'Jessica Tanuwijaya',
  'Kartika Sari',
  'Larasati Dewi',
  'Maya Puspita',
  'Nadia Rahmawati',
  'Olivia Kusumo',
  'Putri Wulandari',
  'Ratna Safitri',
  'Sinta Nuraini',
  'Tiara Azzahra',
  'Vina Melati',
];

const JOB_PROFILES: Array<{ department: string; jobTitle: string }> = [
  { department: 'Teknologi Informasi', jobTitle: 'Software Engineer' },
  { department: 'Sumber Daya Manusia', jobTitle: 'HR Generalist' },
  { department: 'Produk & Desain', jobTitle: 'UI/UX Designer' },
  { department: 'Keuangan & Akuntansi', jobTitle: 'Financial Analyst' },
  { department: 'Operasional', jobTitle: 'Operations Coordinator' },
  { department: 'Pemasaran & Penjualan', jobTitle: 'Digital Marketing Specialist' },
  { department: 'Teknologi Informasi', jobTitle: 'QA Engineer' },
  { department: 'Produk & Desain', jobTitle: 'Product Manager' },
  { department: 'Teknologi Informasi', jobTitle: 'Data Analyst' },
  { department: 'Operasional', jobTitle: 'Branch Supervisor' },
];

const LEAVE_NOTES = [
  'Cuti tahunan keluarga',
  'Cuti bersama keperluan pribadi',
  'Acara pernikahan keluarga',
];

const SICK_NOTES = ['Demam & istirahat (surat dokter)', 'Kontrol medis di klinik'];
const PERMIT_NOTES = ['Izin mengurus dokumen sipil', 'Izin menghadiri acara keluarga'];
const LATE_NOTES = [
  'Kendala transportasi pagi',
  'Hujan deras di rute perjalanan',
  'Ban bocor dalam perjalanan',
];
const ALPA_NOTES = ['Tidak ada konfirmasi kehadiran'];

export interface CsvParseResult {
  records: EmployeeFormInput[];
  errors: string[];
  totalDataRows: number;
  duplicateIdsInFile: string[];
}

function normalizeEducation(raw: string): EducationLevel | null {
  const val = raw.trim().toLowerCase();
  if (
    val === 'bachelors' ||
    val === 'bachelor' ||
    val === 's1' ||
    val === 'sarjana' ||
    val === 'sarjana (s1)'
  ) {
    return 'Bachelors';
  }
  if (
    val === 'masters' ||
    val === 'master' ||
    val === 's2' ||
    val === 'magister' ||
    val === 'magister (s2)'
  ) {
    return 'Masters';
  }
  if (
    val === 'phd' ||
    val === 'ph.d' ||
    val === 's3' ||
    val === 'doktor' ||
    val === 'doktor (s3)' ||
    val === 'doctorate'
  ) {
    return 'PHD';
  }
  return null;
}

function normalizeGender(raw: string): GenderType | null {
  const val = raw.trim().toLowerCase();
  if (val === 'male' || val === 'm' || val === 'l' || val === 'laki-laki' || val === 'pria') {
    return 'Male';
  }
  if (val === 'female' || val === 'f' || val === 'p' || val === 'perempuan' || val === 'wanita') {
    return 'Female';
  }
  return null;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

function toIsoDateIfValid(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1920 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() + 1 !== month ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function normalizeFlexibleDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    return toIsoDateIfValid(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    return toIsoDateIfValid(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
  }

  // "15 Mei 1996" or "2 Jan 2021"
  const textMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (textMatch) {
    const m = MONTH_NAME_MAP[textMatch[2].toLowerCase()];
    if (m) {
      return toIsoDateIfValid(Number(textMatch[3]), m, Number(textMatch[1]));
    }
  }

  // Excel numeric serial date (days since 1899-12-30)
  if (/^\d{4,5}(?:\.\d+)?$/.test(trimmed)) {
    const serial = Math.floor(Number(trimmed));
    if (serial > 1000 && serial < 100000) {
      const utcMs = Date.UTC(1899, 11, 30) + serial * 86400000;
      const dt = new Date(utcMs);
      return toIsoDateIfValid(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
  }

  return null;
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeBenched(raw: string): EverBenchedType | null {
  const val = raw.trim().toLowerCase();
  if (
    val === 'yes' ||
    val === 'ya' ||
    val === 'ya, pernah' ||
    val === 'pernah' ||
    val === '1' ||
    val === 'true'
  ) {
    return 'Yes';
  }
  if (
    val === 'no' ||
    val === 'tidak' ||
    val === 'tidak pernah' ||
    val === '0' ||
    val === 'false'
  ) {
    return 'No';
  }
  return null;
}

function normalizeEmploymentType(raw: string): EmploymentType | null {
  const val = raw.trim().toLowerCase();
  if (val === 'tetap' || val === 'permanent' || val === 'fulltime') return 'Tetap';
  if (val === 'kontrak' || val === 'contract' || val === 'pkwt') return 'Kontrak';
  if (val === 'magang' || val === 'intern' || val === 'internship') return 'Magang';
  return null;
}

function normalizeWorkStatus(raw: string): WorkStatus | null {
  const val = raw.trim().toLowerCase();
  if (val === 'aktif' || val === 'active') return 'Aktif';
  if (val === 'cuti' || val === 'on leave') return 'Cuti';
  if (val === 'nonaktif' || val === 'inactive' || val === 'resign') return 'Nonaktif';
  return null;
}

function normalizeAttendanceStatus(raw: string, leaveRaw?: number): AttendanceStatus | null {
  const val = raw.trim().toLowerCase();
  if (val === 'hadir' || val === 'present' || val === '0') return 'Hadir';
  if (val === 'terlambat' || val === 'late') return 'Terlambat';
  if (val === 'sakit' || val === 'sick') return 'Sakit';
  if (val === 'izin' || val === 'permit') return 'Izin';
  if (val === 'alpa' || val === 'alpha' || val === 'absent') return 'Alpa';
  if (val === 'belum absen' || val === 'belum_absen' || val === 'pending') return 'Belum Absen';
  if (
    val === 'cuti' ||
    val === 'cuti/izin' ||
    val === 'cuti / izin' ||
    val === 'leave' ||
    val === '1'
  ) {
    return 'Cuti';
  }
  if (leaveRaw === 1) return 'Cuti';
  if (leaveRaw === 0) return 'Hadir';
  return null;
}

export function generateEmployeeName(gender: GenderType, index: number): string {
  const pool = gender === 'Female' ? FEMALE_NAMES : MALE_NAMES;
  const baseName = pool[index % pool.length];
  const cycle = Math.floor(index / pool.length);
  return cycle === 0 ? baseName : `${baseName} ${cycle + 1}`;
}

export function formatEmployeeCode(index: number): string {
  return `EMP-${String(index + 1).padStart(3, '0')}`;
}

/**
 * Distribusi kehadiran sample realistis (~83-85% Hadir tepat waktu).
 */
export function deriveRealisticAttendanceStatus(
  leaveOrNot: LeaveOrNotFlag,
  index: number
): AttendanceStatus {
  if (leaveOrNot === 1) {
    if (index % 3 === 0) return 'Sakit';
    if (index % 3 === 1) return 'Izin';
    return 'Cuti';
  }
  if (index === 2 || index === 16) return 'Terlambat';
  if (index === 23 || index === 29) return 'Belum Absen';
  return 'Hadir';
}

function deriveEmailFromName(name: string, empId: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join('.');
  const suffix = empId.replace(/[^a-z0-9]/gi, '').toLowerCase();
  return `${slug || 'pegawai'}.${suffix}@pegawe.co.id`;
}

function derivePhoneFromIndex(index: number): string {
  const p1 = String(110 + ((index * 17) % 880)).padStart(3, '0');
  const p2 = String(1000 + ((index * 7919) % 8999)).padStart(4, '0');
  const p3 = String(1000 + ((index * 3571) % 8999)).padStart(4, '0');
  return `+62 8${p1.slice(0, 2)}-${p2}-${p3}`;
}

function deriveBirthDateFromAge(age: number, index: number, refDate = new Date()): string {
  const year = refDate.getFullYear() - age;
  const month = String(((index * 3) % 12) + 1).padStart(2, '0');
  const day = String(((index * 7) % 26) + 1).padStart(2, '0');
  const candidate = `${year}-${month}-${day}`;
  if (calculateAgeFromBirthDate(candidate, refDate) !== age) {
    return `${refDate.getFullYear() - age}-01-10`;
  }
  return candidate;
}

function deriveJoiningDateFromYear(joiningYear: number, index: number, refDate = new Date()): string {
  const currentYear = refDate.getFullYear();
  if (joiningYear === currentYear) {
    const month = String(refDate.getMonth() + 1).padStart(2, '0');
    const day = String(
      Math.max(1, Math.min(refDate.getDate(), ((index * 3) % 25) + 1))
    ).padStart(2, '0');
    return `${currentYear}-${month}-${day}`;
  }
  const month = String(((index * 5) % 12) + 1).padStart(2, '0');
  const day = String(((index * 4) % 25) + 2).padStart(2, '0');
  return `${joiningYear}-${month}-${day}`;
}

function deriveContractEndDate(
  employmentType: EmploymentType,
  index: number,
  refDate = new Date()
): string {
  if (employmentType === 'Tetap') return '';
  const dt = new Date(refDate);
  if (index % 9 === 0) {
    dt.setDate(dt.getDate() + 9);
  } else if (index % 9 === 3) {
    dt.setDate(dt.getDate() + 18);
  } else if (index % 9 === 6) {
    dt.setDate(dt.getDate() + 26);
  } else {
    dt.setDate(dt.getDate() + 90 + (index % 6) * 30);
  }
  return getTodayIsoDate(dt);
}

function splitDelimitedLine(line: string, delimiter: ',' | ';' | '\t'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): ',' | ';' | '\t' {
  const tabs = (headerLine.match(/\t/g) || []).length;
  const semicolons = (headerLine.match(/;/g) || []).length;
  const commas = (headerLine.match(/,/g) || []).length;
  if (tabs > semicolons && tabs > commas) return '\t';
  return semicolons > commas ? ';' : ',';
}

function defaultNoteForStatus(status: AttendanceStatus, index: number): string {
  if (status === 'Terlambat') return LATE_NOTES[index % LATE_NOTES.length];
  if (status === 'Sakit') return SICK_NOTES[index % SICK_NOTES.length];
  if (status === 'Izin') return PERMIT_NOTES[index % PERMIT_NOTES.length];
  if (status === 'Cuti') return LEAVE_NOTES[index % LEAVE_NOTES.length];
  if (status === 'Alpa') return ALPA_NOTES[index % ALPA_NOTES.length];
  return '';
}

export function parseEmployeeRows(
  rawRows: string[][],
  maxRows: number | null = null,
  startEmployeeIndex = 0,
  refDate = new Date()
): CsvParseResult {
  const nonEmptyRows = rawRows
    .map((row) => row.map((cell) => String(cell ?? '').trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (nonEmptyRows.length === 0) {
    return {
      records: [],
      errors: ['File kosong. Pastikan file berisi baris header dan minimal 1 baris data karyawan.'],
      totalDataRows: 0,
      duplicateIdsInFile: [],
    };
  }

  if (nonEmptyRows.length < 2) {
    return {
      records: [],
      errors: ['File harus memiliki baris header dan minimal satu baris data karyawan.'],
      totalDataRows: 0,
      duplicateIdsInFile: [],
    };
  }

  const headers = nonEmptyRows[0].map((h) => normalizeHeaderKey(h));
  const rawHeadersLower = nonEmptyRows[0].map((h) => h.trim().toLowerCase());

  const idxOf = (...aliases: string[]): number => {
    for (const alias of aliases) {
      const normalized = normalizeHeaderKey(alias);
      const exactIdx = rawHeadersLower.indexOf(alias.toLowerCase());
      if (exactIdx !== -1) return exactIdx;
      const normIdx = headers.indexOf(normalized);
      if (normIdx !== -1) return normIdx;
    }
    return -1;
  };

  const colEducation = idxOf('education', 'pendidikan', 'pendidikan terakhir');
  const colJoiningDate = idxOf(
    'joiningdate',
    'tanggalbergabung',
    'tanggal_gabung',
    'tanggal bergabung',
    'tgl gabung',
    'gabung',
    'tanggal masuk'
  );
  const colJoiningYear = idxOf('joiningyear', 'tahungabung', 'tahun bergabung', 'tahun gabung');
  const colCity = idxOf('city', 'cabang', 'kota', 'lokasi');
  const colTier = idxOf('paymenttier', 'golongan', 'golongan gaji', 'gol', 'tier');
  const colBirthDate = idxOf(
    'birthdate',
    'tanggallahir',
    'tanggal_lahir',
    'tanggal lahir',
    'tgl lahir',
    'dob'
  );
  const colAge = idxOf('age', 'usia', 'umur');
  const colGender = idxOf('gender', 'jeniskelamin', 'jenis_kelamin', 'jenis kelamin', 'jk');
  const colBenched = idxOf('everbenched', 'tanpaproyek', 'bench');
  const colExp = idxOf(
    'experienceincurrentdomain',
    'pengalaman',
    'pengalaman sebelumnya',
    'pengalaman sebelumnya thn'
  );
  const colLeave = idxOf('leaveornot');
  const colStatus = idxOf('attendancestatus', 'statuskehadiran', 'status kehadiran', 'status absensi');
  const colWorkStatus = idxOf('workstatus', 'statuskerja', 'status kerja', 'status');
  const colLeaveQuota = idxOf('annualleavequota', 'kuotacuti', 'jatahcuti', 'jatah cuti tahunan', 'jatah cuti');

  const missingHeaders: string[] = [];
  if (colEducation === -1) missingHeaders.push('Education/Pendidikan');
  if (colJoiningDate === -1 && colJoiningYear === -1) missingHeaders.push('Tanggal Bergabung/JoiningYear');
  if (colCity === -1) missingHeaders.push('City/Cabang');
  if (colTier === -1) missingHeaders.push('PaymentTier/Golongan');
  if (colBirthDate === -1 && colAge === -1) missingHeaders.push('Tanggal Lahir/Age');
  if (colGender === -1) missingHeaders.push('Gender/Jenis Kelamin');

  if (missingHeaders.length > 0) {
    return {
      records: [],
      errors: [
        `Kolom wajib tidak ditemukan pada header file: ${missingHeaders.join(', ')}. Unduh Template untuk melihat format kolom yang didukung.`,
      ],
      totalDataRows: nonEmptyRows.length - 1,
      duplicateIdsInFile: [],
    };
  }

  const colEmpId = idxOf('employeeid', 'id', 'id karyawan', 'kode karyawan', 'nik');
  const colEmpName = idxOf('employeename', 'nama', 'nama lengkap', 'nama karyawan', 'name');
  const colEmail = idxOf('email', 'surel');
  const colPhone = idxOf('phone', 'telepon', 'nohp', 'nomorhp', 'nomor hp', 'no hp');
  const colDept = idxOf('department', 'departemen', 'divisi');
  const colJob = idxOf('jobtitle', 'jabatan', 'posisi');
  const colContract = idxOf('employmenttype', 'statuskontrak', 'status kontrak', 'kontrak', 'tipe kontrak');
  const colContractEnd = idxOf(
    'contractenddate',
    'akhirkontrak',
    'akhir kontrak',
    'tanggalakhirkontrak',
    'tanggal akhir kontrak'
  );
  const colPhoto = idxOf('photourl', 'foto');
  const colCheckIn = idxOf('lastcheckintime', 'jammasuk', 'jam masuk');
  const colNote = idxOf('attendancenote', 'catatan');

  const dataRows = nonEmptyRows.slice(1);
  const limit = maxRows && maxRows > 0 ? Math.min(maxRows, dataRows.length) : dataRows.length;
  const records: EmployeeFormInput[] = [];
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const duplicateIdsInFile: string[] = [];

  for (let i = 0; i < dataRows.length && records.length < limit; i++) {
    const cells = dataRows[i];
    const rowNum = i + 2;
    const rowErrors: string[] = [];

    const eduRaw = cells[colEducation] ?? '';
    const education = normalizeEducation(eduRaw);
    if (!education) {
      rowErrors.push(
        `pendidikan "${eduRaw || '-'}" tidak valid (gunakan Sarjana/S1/Bachelors, Magister/S2/Masters, atau Doktor/S3/PHD)`
      );
    }

    const rawBirth = colBirthDate !== -1 ? (cells[colBirthDate] ?? '').trim() : '';
    let birthDate = rawBirth ? normalizeFlexibleDate(rawBirth) ?? '' : '';
    let age = 0;
    if (rawBirth) {
      if (!birthDate) {
        rowErrors.push(`tanggal lahir "${rawBirth}" tidak valid (gunakan YYYY-MM-DD, DD/MM/YYYY, atau 15 Mei 1996)`);
      } else {
        age = calculateAgeFromBirthDate(birthDate, refDate);
        if (age < 18 || age > 80) {
          rowErrors.push(`usia dari tanggal lahir (${age} thn) harus 18–80 tahun`);
        }
      }
    } else if (colAge !== -1) {
      const ageRaw = cells[colAge] ?? '';
      const parsedAge = Number.parseInt(ageRaw, 10);
      if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 80) {
        rowErrors.push(`usia "${ageRaw || '-'}" bukan angka 18–80`);
      } else {
        age = parsedAge;
        birthDate = deriveBirthDateFromAge(age, i, refDate);
      }
    } else {
      rowErrors.push('tanggal lahir atau usia wajib diisi');
    }

    const rawJoin = colJoiningDate !== -1 ? (cells[colJoiningDate] ?? '').trim() : '';
    let joiningDate = rawJoin ? normalizeFlexibleDate(rawJoin) ?? '' : '';
    let joiningYear = 0;
    if (rawJoin) {
      if (!joiningDate) {
        rowErrors.push(`tanggal bergabung "${rawJoin}" tidak valid (gunakan YYYY-MM-DD, DD/MM/YYYY, atau 1 Mar 2022)`);
      } else {
        joiningYear = Number(joiningDate.slice(0, 4));
        if (joiningYear < 2000 || joiningYear > 2030) {
          rowErrors.push(`tahun bergabung (${joiningYear}) harus 2000–2030`);
        }
      }
    } else if (colJoiningYear !== -1) {
      const jyRaw = cells[colJoiningYear] ?? '';
      const parsedJy = Number.parseInt(jyRaw, 10);
      if (!Number.isInteger(parsedJy) || parsedJy < 2000 || parsedJy > 2030) {
        rowErrors.push(`tahun bergabung "${jyRaw || '-'}" bukan angka 2000–2030`);
      } else {
        joiningYear = parsedJy;
        joiningDate = deriveJoiningDateFromYear(joiningYear, i, refDate);
      }
    } else {
      rowErrors.push('tanggal bergabung atau tahun bergabung wajib diisi');
    }

    const cityRaw = cells[colCity] ?? '';
    const city = normalizeCityName(cityRaw);
    if (city.length < 2) {
      rowErrors.push('cabang kantor kosong atau terlalu pendek');
    }

    const tierRaw = (cells[colTier] ?? '').replace(/golongan\s*|gol\.?\s*/i, '').trim();
    const paymentTier = Number.parseInt(tierRaw, 10);
    if (![1, 2, 3].includes(paymentTier)) {
      rowErrors.push(`golongan "${cells[colTier] || '-'}" harus 1, 2, atau 3`);
    }

    const genderRaw = cells[colGender] ?? '';
    const gender = normalizeGender(genderRaw);
    if (!gender) {
      rowErrors.push(
        `jenis kelamin "${genderRaw || '-'}" tidak valid (Laki-laki/Male atau Perempuan/Female)`
      );
    }

    let everBenched: EverBenchedType = 'No';
    if (colBenched !== -1 && (cells[colBenched] ?? '').trim()) {
      const parsedBenched = normalizeBenched(cells[colBenched] ?? '');
      if (parsedBenched) everBenched = parsedBenched;
    }

    let experience = 0;
    if (colExp !== -1 && (cells[colExp] ?? '').trim()) {
      const expRaw = cells[colExp] ?? '';
      const parsedExp = Number.parseInt(expRaw, 10);
      if (!Number.isInteger(parsedExp) || parsedExp < 0 || parsedExp > 50) {
        rowErrors.push(`pengalaman "${expRaw || '-'}" harus angka 0–50`);
      } else {
        experience = parsedExp;
      }
    }

    let leaveRaw: number | undefined;
    if (colLeave !== -1 && (cells[colLeave] ?? '').trim()) {
      const parsedLeave = Number.parseInt(cells[colLeave] ?? '', 10);
      if (parsedLeave !== 0 && parsedLeave !== 1) {
        rowErrors.push(`nilai LeaveOrNot "${cells[colLeave] ?? ''}" harus 0 atau 1`);
      } else {
        leaveRaw = parsedLeave;
      }
    }

    let attendanceStatus: AttendanceStatus | null = null;
    if (colStatus !== -1 && (cells[colStatus] ?? '').trim()) {
      attendanceStatus = normalizeAttendanceStatus(cells[colStatus], leaveRaw);
      if (!attendanceStatus) {
        rowErrors.push(`status kehadiran "${cells[colStatus]}" tidak dikenal`);
      }
    } else if (leaveRaw !== undefined) {
      attendanceStatus = deriveRealisticAttendanceStatus(
        leaveRaw === 1 ? 1 : 0,
        startEmployeeIndex + records.length
      );
    } else {
      attendanceStatus = 'Belum Absen';
    }

    if (rowErrors.length > 0 || !education || !gender || !attendanceStatus) {
      errors.push(`Baris ${rowNum}: ${rowErrors.join('; ')}.`);
      continue;
    }

    const seqIndex = startEmployeeIndex + records.length;
    const rawId = colEmpId !== -1 ? (cells[colEmpId] ?? '').trim() : '';
    const employeeId = rawId ? rawId.slice(0, 32) : formatEmployeeCode(seqIndex);

    if (seenIds.has(employeeId.toLowerCase())) {
      duplicateIdsInFile.push(employeeId);
      errors.push(`Baris ${rowNum}: ID Karyawan "${employeeId}" ganda di dalam file CSV.`);
      continue;
    }
    seenIds.add(employeeId.toLowerCase());

    const rawName = colEmpName !== -1 ? (cells[colEmpName] ?? '').trim() : '';
    const employeeName = rawName ? rawName.slice(0, 100) : generateEmployeeName(gender, seqIndex);

    const profile = JOB_PROFILES[seqIndex % JOB_PROFILES.length];
    const department =
      colDept !== -1 && (cells[colDept] ?? '').trim()
        ? cells[colDept].trim().slice(0, 60)
        : profile.department;
    const jobTitle =
      colJob !== -1 && (cells[colJob] ?? '').trim()
        ? cells[colJob].trim().slice(0, 80)
        : profile.jobTitle;

    const rawContract = colContract !== -1 ? (cells[colContract] ?? '').trim() : '';
    const employmentType: EmploymentType =
      (rawContract ? normalizeEmploymentType(rawContract) : null) ??
      (paymentTier === 1
        ? 'Tetap'
        : seqIndex % 6 === 0
          ? 'Magang'
          : seqIndex % 3 === 0
            ? 'Kontrak'
            : 'Tetap');

    const rawContractEnd = colContractEnd !== -1 ? (cells[colContractEnd] ?? '').trim() : '';
    const normalizedContractEnd = rawContractEnd ? normalizeFlexibleDate(rawContractEnd) ?? '' : '';
    const contractEndDate = normalizedContractEnd || deriveContractEndDate(employmentType, seqIndex, refDate);

    const rawWorkStatus = colWorkStatus !== -1 ? (cells[colWorkStatus] ?? '').trim() : '';
    const workStatus: WorkStatus =
      (rawWorkStatus ? normalizeWorkStatus(rawWorkStatus) : null) ??
      (attendanceStatus === 'Cuti' ? 'Cuti' : 'Aktif');

    const rawQuota = colLeaveQuota !== -1 ? (cells[colLeaveQuota] ?? '').trim() : '';
    const parsedQuota = Number.parseInt(rawQuota, 10);
    const annualLeaveQuota =
      Number.isInteger(parsedQuota) && parsedQuota >= 0 && parsedQuota <= 60 ? parsedQuota : 12;

    const email =
      colEmail !== -1 && (cells[colEmail] ?? '').trim()
        ? cells[colEmail].trim().toLowerCase().slice(0, 120)
        : deriveEmailFromName(employeeName, employeeId);

    const phone =
      colPhone !== -1 && (cells[colPhone] ?? '').trim()
        ? normalizeIndonesianPhone(cells[colPhone]).slice(0, 30)
        : derivePhoneFromIndex(seqIndex);

    const photoUrl =
      colPhoto !== -1 && (cells[colPhoto] ?? '').trim() && /^https:\/\//i.test(cells[colPhoto].trim())
        ? cells[colPhoto].trim()
        : '';

    const leaveOrNot: LeaveOrNotFlag = isLeaveOrAbsenceStatus(attendanceStatus) ? 1 : 0;

    const isPresentClock = attendanceStatus === 'Hadir' || attendanceStatus === 'Terlambat';
    const lastCheckInTime = !isPresentClock
      ? ''
      : colCheckIn !== -1 && /^([01]\d|2[0-3]):[0-5]\d$/.test((cells[colCheckIn] ?? '').trim())
        ? cells[colCheckIn].trim()
        : attendanceStatus === 'Terlambat'
          ? `08:${String(20 + ((seqIndex * 7) % 25)).padStart(2, '0')}`
          : `07:${String(45 + ((seqIndex * 3) % 15)).padStart(2, '0')}`;

    const rawNote = colNote !== -1 ? (cells[colNote] ?? '').trim() : '';
    const attendanceNote = normalizeAttendanceNoteForStatus(
      attendanceStatus,
      rawNote || defaultNoteForStatus(attendanceStatus, seqIndex)
    );

    records.push({
      employeeId,
      employeeName,
      email,
      phone,
      department,
      jobTitle,
      employmentType,
      workStatus,
      annualLeaveQuota,
      contractEndDate,
      photoUrl,
      birthDate,
      joiningDate,
      Education: education,
      JoiningYear: joiningYear,
      City: city.slice(0, 50),
      PaymentTier: paymentTier as 1 | 2 | 3,
      Age: age,
      Gender: gender,
      EverBenched: everBenched,
      ExperienceInCurrentDomain: experience,
      LeaveOrNot: leaveOrNot,
      attendanceStatus,
      lastCheckInTime,
      attendanceNote,
    });
  }

  return {
    records,
    errors,
    totalDataRows: dataRows.length,
    duplicateIdsInFile,
  };
}

export function parseKaggleCsv(
  csvText: string,
  maxRows: number | null = null,
  startEmployeeIndex = 0,
  refDate = new Date()
): CsvParseResult {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return {
      records: [],
      errors: ['File CSV/teks kosong. Pastikan file berisi header dan minimal 1 baris data.'],
      totalDataRows: 0,
      duplicateIdsInFile: [],
    };
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    return {
      records: [],
      errors: ['File harus memiliki baris header dan minimal satu baris data karyawan.'],
      totalDataRows: 0,
      duplicateIdsInFile: [],
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const rows = lines.map((line) => splitDelimitedLine(line, delimiter));
  return parseEmployeeRows(rows, maxRows, startEmployeeIndex, refDate);
}

// 30 sampel realistis: ~85% Hadir tepat waktu (25 Hadir, 2 Terlambat, 1 Sakit, 1 Cuti, 1 Belum Absen / variasi ringan)
const INDONESIAN_SAMPLE_30_CSV = `Education,JoiningYear,City,PaymentTier,Age,Gender,EverBenched,ExperienceInCurrentDomain,LeaveOrNot
Bachelors,2021,Jakarta,3,34,Male,No,0,0
Bachelors,2020,Bandung,1,28,Female,No,3,1
Bachelors,2019,Surabaya,3,38,Female,No,2,0
Masters,2021,Jakarta,3,27,Male,No,5,0
Masters,2022,Bandung,3,24,Male,No,2,0
Bachelors,2023,Jakarta,3,22,Male,No,0,0
Bachelors,2020,Surabaya,3,38,Male,No,0,0
Bachelors,2021,Jakarta,3,34,Female,No,2,0
Bachelors,2022,Bandung,3,23,Male,No,1,0
Masters,2021,Surabaya,2,37,Male,No,2,0
Masters,2019,Jakarta,3,27,Male,No,5,1
Bachelors,2021,Bandung,3,34,Male,No,3,0
Bachelors,2023,Yogyakarta,3,32,Male,No,5,0
Bachelors,2021,Jakarta,3,39,Male,No,2,0
Bachelors,2018,Jakarta,3,37,Male,No,4,0
Bachelors,2022,Jakarta,1,29,Male,No,3,0
Bachelors,2019,Yogyakarta,3,34,Female,No,2,0
Bachelors,2019,Bandung,3,34,Male,No,4,0
Bachelors,2020,Bandung,2,30,Female,No,0,0
Bachelors,2023,Surabaya,2,22,Female,No,0,0
Bachelors,2018,Jakarta,3,37,Male,No,0,0
Masters,2022,Surabaya,2,28,Male,No,4,0
Bachelors,2022,Medan,2,36,Male,No,3,0
Bachelors,2020,Jakarta,3,27,Male,No,5,0
Bachelors,2022,Jakarta,3,29,Male,No,4,0
Bachelors,2024,Medan,3,22,Female,No,0,0
Bachelors,2021,Jakarta,3,37,Male,No,2,0
Bachelors,2023,Yogyakarta,3,23,Male,No,1,0
Bachelors,2019,Bandung,2,31,Female,No,2,1
PHD,2026,Surabaya,3,25,Male,No,3,0`;

export function getKaggleSample30(refDate = new Date()): EmployeeFormInput[] {
  return parseKaggleCsv(INDONESIAN_SAMPLE_30_CSV, 30, 0, refDate).records;
}

export function buildSampleAttendanceLogs(
  employees: EmployeeRecord[],
  days = 14,
  refDate = new Date(),
  settings: HRSettings = DEFAULT_HR_SETTINGS
): AttendanceLogRecord[] {
  const logs: AttendanceLogRecord[] = [];
  const todayStr = getTodayIsoDate(refDate);

  for (let d = days - 1; d >= 0; d--) {
    const dt = new Date(refDate);
    dt.setDate(dt.getDate() - d);
    const dateStr = getTodayIsoDate(dt);

    if (dateStr !== todayStr && getHolidayInfo(dateStr, settings).isHoliday) {
      continue;
    }

    employees.forEach((emp, idx) => {
      let status: AttendanceStatus;
      let checkInTime = '';
      let note = '';

      if (dateStr === todayStr) {
        status = normalizeLegacyAttendanceStatus(emp.attendanceStatus, emp.LeaveOrNot);
        checkInTime = emp.lastCheckInTime;
        note = normalizeAttendanceNoteForStatus(status, emp.attendanceNote);
      } else if (emp.attendanceStatus === 'Cuti' && d <= 4) {
        status = 'Cuti';
        note = emp.attendanceNote || LEAVE_NOTES[idx % LEAVE_NOTES.length];
      } else {
        // ~85% Hadir tepat waktu
        const hash = (idx * 13 + d * 7) % 20;
        if (hash === 0) {
          status = 'Sakit';
          note = SICK_NOTES[(idx + d) % SICK_NOTES.length];
        } else if (hash === 1) {
          status = 'Izin';
          note = PERMIT_NOTES[(idx + d) % PERMIT_NOTES.length];
        } else if (hash === 2) {
          status = 'Terlambat';
          checkInTime = `08:${String(20 + ((idx + d) % 25)).padStart(2, '0')}`;
          note = LATE_NOTES[(idx + d) % LATE_NOTES.length];
        } else {
          status = 'Hadir';
          checkInTime = `07:${String(45 + ((idx + d) % 15)).padStart(2, '0')}`;
          note = '';
        }
      }

      logs.push({
        id: `log_${emp.id}_${dateStr}`,
        employeeDocId: emp.id,
        employeeId: emp.employeeId,
        employeeName: emp.employeeName,
        date: dateStr,
        status,
        checkInTime,
        note,
      });
    });
  }

  return logs;
}

export function buildSampleLeaveRequests(
  employees: EmployeeRecord[],
  refDate = new Date(),
  settings: HRSettings = DEFAULT_HR_SETTINGS
): LeaveRequestRecord[] {
  if (employees.length < 3) return [];
  const tomorrow = new Date(refDate);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const plus3 = new Date(refDate);
  plus3.setDate(plus3.getDate() + 3);
  const plus5 = new Date(refDate);
  plus5.setDate(plus5.getDate() + 5);

  const empA = employees[5] ?? employees[0];
  const empB = employees[8] ?? employees[1];
  const empC = employees[1] ?? employees[0];

  const s1Start = getTodayIsoDate(tomorrow);
  const s1End = getTodayIsoDate(plus3);
  const s2Start = getTodayIsoDate(refDate);
  const s2End = getTodayIsoDate(plus5);
  const s3Start = getTodayIsoDate(refDate);
  const s3End = getTodayIsoDate(tomorrow);

  return [
    {
      id: 'leave_seed_1',
      employeeDocId: empA.id,
      employeeId: empA.employeeId,
      employeeName: empA.employeeName,
      department: empA.department,
      leaveType: 'Cuti Tahunan',
      startDate: s1Start,
      endDate: s1End,
      durationDays: calculateLeaveDurationDays(s1Start, s1End, settings),
      reason: 'Acara keluarga di luar kota',
      status: 'Menunggu',
      reviewedBy: '',
      reviewedAt: '',
    },
    {
      id: 'leave_seed_2',
      employeeDocId: empB.id,
      employeeId: empB.employeeId,
      employeeName: empB.employeeName,
      department: empB.department,
      leaveType: 'Izin',
      startDate: s2Start,
      endDate: s2End,
      durationDays: calculateLeaveDurationDays(s2Start, s2End, settings),
      reason: 'Pengurusan dokumen administrasi keluarga',
      status: 'Menunggu',
      reviewedBy: '',
      reviewedAt: '',
    },
    {
      id: 'leave_seed_3',
      employeeDocId: empC.id,
      employeeId: empC.employeeId,
      employeeName: empC.employeeName,
      department: empC.department,
      leaveType: 'Sakit',
      startDate: s3Start,
      endDate: s3End,
      durationDays: calculateLeaveDurationDays(s3Start, s3End, settings),
      reason: 'Izin sakit (surat dokter terlampir)',
      status: 'Disetujui',
      reviewedBy: 'Admin HR',
      reviewedAt: refDate.toISOString(),
    },
  ];
}

export function buildSampleAuditLogs(refDate = new Date()): AuditLogRecord[] {
  const t1 = new Date(refDate.getTime() - 45 * 60 * 1000).toISOString();
  const t2 = new Date(refDate.getTime() - 25 * 60 * 1000).toISOString();
  const t3 = new Date(refDate.getTime() - 10 * 60 * 1000).toISOString();

  return [
    {
      id: 'audit_seed_3',
      actorLabel: 'Admin HR',
      action: 'menyetujui catatan cuti Bella Kartika — 2 hari',
      category: 'leave',
      timestamp: t3,
    },
    {
      id: 'audit_seed_2',
      actorLabel: 'Admin HR',
      action: 'mencatat keterlambatan Dimas Wijaya — 08:27',
      category: 'attendance',
      timestamp: t2,
    },
    {
      id: 'audit_seed_1',
      actorLabel: 'Admin HR',
      action: 'memperbarui jam masuk standar (08:00) dan batas terlambat (08:15)',
      category: 'settings',
      timestamp: t1,
    },
  ];
}

export function getEmployeeTemplateMatrix(): string[][] {
  const headers = [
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
    'Education',
    'Gender',
    'birthDate',
    'joiningDate',
    'City',
    'PaymentTier',
    'ExperienceInCurrentDomain',
    'attendanceStatus',
    'attendanceNote',
  ];

  const sampleRows = [
    [
      'EMP-101',
      'Budi Santoso',
      'budi.santoso@perusahaan.co.id',
      '+62 812-3456-7890',
      CANONICAL_DEPARTMENTS[0],
      'Software Engineer',
      'Tetap',
      'Aktif',
      '12',
      '',
      'Bachelors',
      'Male',
      '1995-04-12',
      '2022-03-01',
      'Jakarta',
      '2',
      '4',
      'Hadir',
      '',
    ],
    [
      'EMP-102',
      'Siti Rahmawati',
      'siti.rahmawati@perusahaan.co.id',
      '+62 813-9876-5432',
      CANONICAL_DEPARTMENTS[2],
      'HR Specialist',
      'Kontrak',
      'Aktif',
      '12',
      '2026-12-28',
      'Masters',
      'Female',
      '1993-09-21',
      '2023-07-15',
      'Bandung',
      '1',
      '5',
      'Belum Absen',
      '',
    ],
  ];

  return [headers, ...sampleRows];
}

export function generateCsvTemplate(): string {
  return getEmployeeTemplateMatrix()
    .map((row) => row.join(','))
    .join('\n');
}

function escapeCsvCell(value: unknown, delimiter = ','): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes('\n') || str.includes('\r') || str.includes(delimiter)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportEmployeesToCsv(employees: EmployeeRecord[]): string {
  const headers = [
    'ID Karyawan',
    'Nama Lengkap',
    'Email',
    'Nomor HP',
    'Departemen',
    'Jabatan',
    'Status Kerja',
    'Status Kontrak',
    'Akhir Kontrak',
    'Jatah Cuti Tahunan',
    'Pendidikan',
    'Tanggal Lahir',
    'Usia',
    'Jenis Kelamin',
    'Tanggal Bergabung',
    'Cabang',
    'Golongan',
    'Pengalaman Sebelumnya (Thn)',
  ];

  const rows = employees.map((emp) => [
    emp.employeeId,
    emp.employeeName,
    emp.email,
    emp.phone,
    emp.department,
    emp.jobTitle,
    emp.workStatus,
    emp.employmentType,
    emp.contractEndDate || '-',
    emp.annualLeaveQuota,
    emp.Education === 'Bachelors'
      ? 'Sarjana (S1)'
      : emp.Education === 'Masters'
        ? 'Magister (S2)'
        : 'Doktor (S3)',
    emp.birthDate,
    emp.Age,
    emp.Gender === 'Female' ? 'Perempuan' : 'Laki-laki',
    emp.joiningDate,
    emp.City,
    `Golongan ${emp.PaymentTier}`,
    emp.ExperienceInCurrentDomain,
  ]);

  return (
    '\uFEFF' +
    [
      headers.map((h) => escapeCsvCell(h, ';')).join(';'),
      ...rows.map((r) => r.map((c) => escapeCsvCell(c, ';')).join(';')),
    ].join('\n')
  );
}

export function exportMonthlyReportToCsv(
  rows: MonthlyReportRow[],
  monthIso: string
): string {
  const periodTitle = formatIndonesianMonthYear(monthIso);
  const headers = [
    'Periode',
    'ID Karyawan',
    'Nama Karyawan',
    'Cabang',
    'Departemen',
    'Hari Kerja',
    'Hadir',
    'Terlambat',
    'Sakit',
    'Izin',
    'Cuti',
    'Alpa',
    'Persentase Kehadiran (%)',
  ];

  const body = rows.map((row) => [
    periodTitle,
    row.employee.employeeId,
    row.employee.employeeName,
    row.employee.City,
    row.employee.department,
    row.workingDays,
    row.hadir,
    row.terlambat,
    row.sakit,
    row.izin,
    row.cuti,
    row.alpa,
    `${row.attendanceRate}%`,
  ]);

  return (
    '\uFEFF' +
    [
      headers.map((h) => escapeCsvCell(h, ';')).join(';'),
      ...body.map((r) => r.map((c) => escapeCsvCell(c, ';')).join(';')),
    ].join('\n')
  );
}
