import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, Trash2, X } from 'lucide-react';
import type {
  EducationLevel,
  EmployeeFormInput,
  EmployeeRecord,
  EmploymentType,
  GenderType,
  WorkStatus,
} from '../types/employee';
import {
  CANONICAL_CITIES,
  CANONICAL_DEPARTMENTS,
  calculateAgeFromBirthDate,
  calculateTenureYears,
  normalizeCityName,
  normalizeIndonesianPhone,
  validateEmployeeInput,
} from '../utils/employeeValidation';

interface EmployeeFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialData?: EmployeeRecord | null;
  existingEmployees: EmployeeRecord[];
  availableCities: string[];
  availableDepartments: string[];
  suggestedEmployeeId: string;
  onClose: () => void;
  onSubmit: (data: EmployeeFormInput) => Promise<void>;
}

type EmployeeFormDraft = Omit<EmployeeFormInput, 'Gender' | 'Education'> & {
  Gender: GenderType | '';
  Education: EducationLevel | '';
};

const STEP_1_FIELDS: Array<keyof EmployeeFormInput> = [
  'employeeId',
  'employeeName',
  'email',
  'phone',
  'birthDate',
  'Age',
  'Gender',
  'Education',
  'photoUrl',
];

function buildEmptyForm(
  suggestedEmployeeId: string,
  defaultCity: string,
  defaultDepartment: string
): EmployeeFormDraft {
  return {
    employeeId: suggestedEmployeeId,
    employeeName: '',
    email: '',
    phone: '',
    department: defaultDepartment,
    jobTitle: '',
    employmentType: 'Tetap',
    workStatus: 'Aktif',
    annualLeaveQuota: 12,
    contractEndDate: '',
    photoUrl: '',
    birthDate: '',
    joiningDate: '',
    Education: '',
    JoiningYear: 0,
    City: defaultCity,
    PaymentTier: 3,
    Age: 0,
    Gender: '',
    EverBenched: 'No',
    ExperienceInCurrentDomain: 0,
    LeaveOrNot: 0,
    attendanceStatus: 'Belum Absen',
    lastCheckInTime: '',
    attendanceNote: '',
  };
}

function stripPhonePrefix(rawPhone: string): string {
  const cleaned = rawPhone.trim();
  if (cleaned.startsWith('+62')) {
    return cleaned.slice(3).trim();
  }
  if (cleaned.startsWith('62')) {
    return cleaned.slice(2).trim();
  }
  if (cleaned.startsWith('0')) {
    return cleaned.slice(1).trim();
  }
  return cleaned;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      image.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    const size = 96;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas gambar tidak tersedia.');

    const minDim = Math.min(img.width, img.height);
    const sx = (img.width - minDim) / 2;
    const sy = (img.height - minDim) / 2;
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

    for (const quality of [0.78, 0.6, 0.42]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 16000) {
        return dataUrl;
      }
    }
    throw new Error('Ukuran gambar terlalu besar setelah kompresi. Pilih gambar yang lebih ringan.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const EmployeeFormModal: React.FC<EmployeeFormModalProps> = ({
  isOpen,
  mode,
  initialData,
  existingEmployees,
  availableCities,
  availableDepartments,
  suggestedEmployeeId,
  onClose,
  onSubmit,
}) => {
  const cityOptions = useMemo(() => {
    const set = new Set<string>(availableCities.length > 0 ? availableCities : CANONICAL_CITIES);
    if (initialData?.City) {
      const normalizedInit = normalizeCityName(initialData.City);
      if (normalizedInit) set.add(normalizedInit);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [availableCities, initialData]);

  const departmentOptions = useMemo(() => {
    const set = new Set<string>(
      availableDepartments.length > 0 ? availableDepartments : CANONICAL_DEPARTMENTS
    );
    if (initialData?.department) set.add(initialData.department);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [availableDepartments, initialData]);

  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<EmployeeFormDraft>(() =>
    buildEmptyForm(
      suggestedEmployeeId,
      cityOptions[0] || 'Jakarta',
      departmentOptions[0] || 'Operasional'
    )
  );
  const [phoneInput, setPhoneInput] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof EmployeeFormInput, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    if (mode === 'edit' && initialData) {
      setForm({
        employeeId: initialData.employeeId,
        employeeName: initialData.employeeName,
        email: initialData.email,
        phone: initialData.phone,
        department: initialData.department,
        jobTitle: initialData.jobTitle,
        employmentType: initialData.employmentType,
        workStatus: initialData.workStatus || 'Aktif',
        annualLeaveQuota: initialData.annualLeaveQuota ?? 12,
        contractEndDate: initialData.contractEndDate || '',
        photoUrl: initialData.photoUrl,
        birthDate: initialData.birthDate,
        joiningDate: initialData.joiningDate,
        Education: initialData.Education,
        JoiningYear: initialData.JoiningYear,
        City: normalizeCityName(initialData.City) || cityOptions[0] || 'Jakarta',
        PaymentTier: initialData.PaymentTier,
        Age: initialData.Age,
        Gender: initialData.Gender,
        EverBenched: initialData.EverBenched || 'No',
        ExperienceInCurrentDomain: initialData.ExperienceInCurrentDomain,
        LeaveOrNot: initialData.LeaveOrNot,
        attendanceStatus: initialData.attendanceStatus,
        lastCheckInTime: initialData.lastCheckInTime,
        attendanceNote: initialData.attendanceNote,
      });
      setPhoneInput(stripPhonePrefix(initialData.phone));
    } else {
      setForm(
        buildEmptyForm(
          suggestedEmployeeId,
          cityOptions.includes('Jakarta') ? 'Jakarta' : cityOptions[0] || 'Jakarta',
          departmentOptions[0] || 'Operasional'
        )
      );
      setPhoneInput('');
    }
    setErrors({});
    setSubmitError(null);
  }, [isOpen, mode, initialData, suggestedEmployeeId, cityOptions, departmentOptions]);

  if (!isOpen) return null;

  const computedAge = calculateAgeFromBirthDate(form.birthDate);
  const computedTenure = calculateTenureYears(form.joiningDate);

  const updateField = <K extends keyof EmployeeFormDraft>(key: K, value: EmployeeFormDraft[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handlePhoneChange = (rawLocal: string) => {
    setPhoneInput(rawLocal);
    const normalized = rawLocal.trim() ? normalizeIndonesianPhone(`+62 ${rawLocal}`) : '';
    updateField('phone', normalized);
  };

  const handleBirthDateChange = (value: string) => {
    const derivedAge = calculateAgeFromBirthDate(value);
    setForm((prev) => ({
      ...prev,
      birthDate: value,
      Age: derivedAge > 0 ? derivedAge : prev.Age,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.birthDate;
      delete next.Age;
      return next;
    });
  };

  const handleJoiningDateChange = (value: string) => {
    const year = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Number(value.slice(0, 4)) : form.JoiningYear;
    setForm((prev) => ({
      ...prev,
      joiningDate: value,
      JoiningYear: year,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.joiningDate;
      delete next.JoiningYear;
      return next;
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      updateField('photoUrl', dataUrl);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        photoUrl: err instanceof Error ? err.message : 'Gagal memproses foto.',
      }));
    } finally {
      setPhotoBusy(false);
    }
  };

  const buildPayload = (): EmployeeFormInput =>
    ({
      ...form,
      phone: phoneInput.trim() ? normalizeIndonesianPhone(`+62 ${phoneInput}`) : form.phone,
      Age: calculateAgeFromBirthDate(form.birthDate),
      JoiningYear: /^\d{4}-\d{2}-\d{2}$/.test(form.joiningDate)
        ? Number(form.joiningDate.slice(0, 4))
        : form.JoiningYear,
      contractEndDate: form.employmentType === 'Tetap' ? '' : form.contractEndDate.trim(),
      EverBenched: form.EverBenched || 'No',
      attendanceStatus: mode === 'create' ? 'Belum Absen' : form.attendanceStatus,
      LeaveOrNot: mode === 'create' ? 0 : form.LeaveOrNot,
      lastCheckInTime: mode === 'create' ? '' : form.lastCheckInTime,
      attendanceNote: mode === 'create' ? '' : form.attendanceNote,
    }) as EmployeeFormInput;

  const handleNextStep = () => {
    const payload = buildPayload();
    const validation = validateEmployeeInput(payload, {
      existingEmployees,
      editingDocId: mode === 'edit' ? initialData?.id ?? null : null,
    });

    const step1Errors: Partial<Record<keyof EmployeeFormInput, string>> = {};
    for (const key of STEP_1_FIELDS) {
      if (validation.errors[key]) {
        step1Errors[key] = validation.errors[key];
      }
    }

    if (Object.keys(step1Errors).length > 0) {
      setErrors(step1Errors);
      setSubmitError('Lengkapi data pribadi yang ditandai merah sebelum melanjutkan.');
      return;
    }

    setErrors({});
    setSubmitError(null);
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();
    const validation = validateEmployeeInput(payload, {
      existingEmployees,
      editingDocId: mode === 'edit' ? initialData?.id ?? null : null,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      const hasStep1Error = STEP_1_FIELDS.some((k) => Boolean(validation.errors[k]));
      if (hasStep1Error) setStep(1);
      setSubmitError('Periksa kembali kolom yang ditandai merah.');
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan data karyawan.');
    } finally {
      setSubmitting(false);
    }
  };

  const initials = (form.employeeName || form.employeeId || 'PK')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="employee-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl overflow-hidden my-auto shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-4">
          <div>
            <h2 id="employee-modal-title" className="text-lg font-semibold text-[#0F172A] dark:text-white">
              {mode === 'create' ? 'Tambah Karyawan Baru' : 'Edit Data Karyawan'}
            </h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
              Bagian {step} dari 2 — {step === 1 ? 'Data Pribadi' : 'Pekerjaan'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir karyawan"
            title="Tutup"
            className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Section Switcher */}
        <div className="px-6 py-3 bg-[#F8FAFC] dark:bg-slate-900/70 border-b border-[#E2E8F0] dark:border-slate-700 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[13px] font-medium border ${
              step === 1
                ? 'bg-white dark:bg-[#151E2E] border-[#4F46E5] text-[#4F46E5] dark:text-indigo-300'
                : 'bg-transparent border-transparent text-slate-600 dark:text-slate-300'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full text-[13px] font-semibold flex items-center justify-center shrink-0 ${
                step === 2 ? 'bg-emerald-600 text-white' : 'bg-[#4F46E5] text-white'
              }`}
            >
              {step === 2 ? <Check className="w-3.5 h-3.5" /> : '1'}
            </span>
            <span>Data Pribadi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (step === 1) handleNextStep();
            }}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[13px] font-medium border ${
              step === 2
                ? 'bg-white dark:bg-[#151E2E] border-[#4F46E5] text-[#4F46E5] dark:text-indigo-300'
                : 'bg-transparent border-transparent text-slate-600 dark:text-slate-300'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full text-[13px] font-semibold flex items-center justify-center shrink-0 ${
                step === 2
                  ? 'bg-[#4F46E5] text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200'
              }`}
            >
              2
            </span>
            <span>Pekerjaan</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-6 max-h-[78vh] overflow-y-auto">
          {submitError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[13px] text-rose-700 dark:text-rose-200">
              {submitError}
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-5">
              {/* Foto Profil (Upload Only - Opsional) */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700">
                {form.photoUrl ? (
                  <img
                    src={form.photoUrl}
                    alt="Pratinjau foto karyawan"
                    className="w-16 h-16 rounded-xl object-cover border border-[#E2E8F0] dark:border-slate-600 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-300 text-lg font-bold flex items-center justify-center border border-indigo-100 dark:border-indigo-800 shrink-0">
                    {initials}
                  </div>
                )}
                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[13px] font-medium text-[#0F172A] dark:text-slate-100 cursor-pointer">
                      <Camera className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
                      <span>{photoBusy ? 'Memproses...' : 'Unggah Foto (Opsional)'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                      />
                    </label>
                    {form.photoUrl && (
                      <button
                        type="button"
                        onClick={() => updateField('photoUrl', '')}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[13px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">
                    Format PNG, JPG, atau WebP.
                  </p>
                  {errors.photoUrl && (
                    <p className="text-[13px] text-rose-600 dark:text-rose-400">{errors.photoUrl}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="emp-id" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    ID Karyawan
                  </label>
                  <input
                    id="emp-id"
                    type="text"
                    value={form.employeeId}
                    onChange={(e) => updateField('employeeId', e.target.value)}
                    placeholder="EMP-031"
                    className={`w-full px-3 py-2 text-sm font-mono rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                      errors.employeeId ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-700'
                    }`}
                  />
                  {errors.employeeId && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.employeeId}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="emp-name" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    id="emp-name"
                    type="text"
                    value={form.employeeName}
                    onChange={(e) => updateField('employeeName', e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                      errors.employeeName ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-700'
                    }`}
                  />
                  {errors.employeeName && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.employeeName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="emp-email" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Email Perusahaan
                  </label>
                  <input
                    id="emp-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="nama@perusahaan.co.id"
                    className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                      errors.email ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-700'
                    }`}
                  />
                  {errors.email && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="emp-phone" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Nomor HP
                  </label>
                  <div
                    className={`flex items-center rounded-lg border bg-white dark:bg-slate-800 overflow-hidden focus-within:ring-2 focus-within:ring-[#4F46E5] ${
                      errors.phone ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-700'
                    }`}
                  >
                    <span className="px-3 py-2 text-sm font-medium bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-200 border-r border-[#E2E8F0] dark:border-slate-700 select-none">
                      +62
                    </span>
                    <input
                      id="emp-phone"
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="812-0000-0000"
                      className="w-full px-3 py-2 text-sm bg-transparent text-[#0F172A] dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                  {errors.phone && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.phone}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="emp-birthdate" className="text-[13px] font-medium text-slate-700 dark:text-slate-200">
                      Tanggal Lahir
                    </label>
                    {computedAge > 0 && (
                      <span className="text-[13px] font-medium text-[#4F46E5] dark:text-indigo-400">
                        Usia: {computedAge} thn
                      </span>
                    )}
                  </div>
                  <input
                    id="emp-birthdate"
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => handleBirthDateChange(e.target.value)}
                    className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                      errors.birthDate ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-600'
                    }`}
                  />
                  {errors.birthDate && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.birthDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="emp-gender" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Jenis Kelamin
                  </label>
                  <select
                    id="emp-gender"
                    value={form.Gender}
                    onChange={(e) => updateField('Gender', e.target.value as GenderType | '')}
                    className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                      errors.Gender ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-600'
                    }`}
                  >
                    <option value="">Pilih…</option>
                    <option value="Male">Laki-laki</option>
                    <option value="Female">Perempuan</option>
                  </select>
                  {errors.Gender && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.Gender}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="emp-edu" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Pendidikan Terakhir
                  </label>
                  <select
                    id="emp-edu"
                    value={form.Education}
                    onChange={(e) => updateField('Education', e.target.value as EducationLevel | '')}
                    className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                      errors.Education ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-600'
                    }`}
                  >
                    <option value="">Pilih…</option>
                    <option value="Bachelors">Sarjana (S1)</option>
                    <option value="Masters">Magister (S2)</option>
                    <option value="PHD">Doktor (S3)</option>
                  </select>
                  {errors.Education && (
                    <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.Education}</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="emp-dept" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Departemen
                </label>
                <select
                  id="emp-dept"
                  value={form.department}
                  onChange={(e) => updateField('department', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  {departmentOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
                {errors.department && (
                  <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.department}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-job" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Jabatan
                </label>
                <input
                  id="emp-job"
                  type="text"
                  value={form.jobTitle}
                  onChange={(e) => updateField('jobTitle', e.target.value)}
                  placeholder="Contoh: Software Engineer"
                  className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                    errors.jobTitle ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-600'
                  }`}
                />
                {errors.jobTitle && (
                  <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.jobTitle}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-work-status" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Status Kerja
                </label>
                <select
                  id="emp-work-status"
                  value={form.workStatus}
                  onChange={(e) => updateField('workStatus', e.target.value as WorkStatus)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Cuti">Cuti</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>

              <div>
                <label htmlFor="emp-contract" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Status Kontrak
                </label>
                <select
                  id="emp-contract"
                  value={form.employmentType}
                  onChange={(e) => updateField('employmentType', e.target.value as EmploymentType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  <option value="Tetap">Karyawan Tetap</option>
                  <option value="Kontrak">Kontrak (PKWT)</option>
                  <option value="Magang">Magang</option>
                </select>
              </div>

              <div>
                <label htmlFor="emp-contract-end" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Tanggal Berakhir Kontrak <span className="dark:text-slate-300">(Opsional)</span>
                </label>
                <input
                  id="emp-contract-end"
                  type="date"
                  disabled={form.employmentType === 'Tetap'}
                  value={form.employmentType === 'Tetap' ? '' : form.contractEndDate}
                  onChange={(e) => updateField('contractEndDate', e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                    errors.contractEndDate ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-600'
                  }`}
                />
                {errors.contractEndDate && (
                  <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">
                    {errors.contractEndDate}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="emp-city" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Cabang Kantor
                </label>
                <select
                  id="emp-city"
                  value={form.City}
                  onChange={(e) => updateField('City', e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  {cityOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {errors.City && (
                  <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.City}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="emp-joindate" className="text-[13px] font-medium text-slate-700 dark:text-slate-200">
                    Tanggal Bergabung
                  </label>
                  {form.joiningDate && (
                    <span className="text-[13px] text-slate-600 dark:text-slate-300">
                      Masa kerja: {computedTenure} thn
                    </span>
                  )}
                </div>
                <input
                  id="emp-joindate"
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => handleJoiningDateChange(e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                    errors.joiningDate ? 'border-rose-500' : 'border-[#E2E8F0] dark:border-slate-600'
                  }`}
                />
                {errors.joiningDate && (
                  <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">{errors.joiningDate}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-tier" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Golongan Gaji
                </label>
                <select
                  id="emp-tier"
                  value={form.PaymentTier}
                  onChange={(e) => updateField('PaymentTier', Number(e.target.value) as 1 | 2 | 3)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  <option value={1}>Golongan 1 (Utama)</option>
                  <option value={2}>Golongan 2 (Senior)</option>
                  <option value={3}>Golongan 3 (Staf)</option>
                </select>
              </div>

              <div>
                <label htmlFor="emp-leave-quota" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Kuota Cuti Tahunan (Hari)
                </label>
                <input
                  id="emp-leave-quota"
                  type="number"
                  min={0}
                  max={60}
                  value={form.annualLeaveQuota}
                  onChange={(e) => updateField('annualLeaveQuota', Number(e.target.value))}
                  className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                    errors.annualLeaveQuota
                      ? 'border-rose-500'
                      : 'border-[#E2E8F0] dark:border-slate-600'
                  }`}
                />
                {errors.annualLeaveQuota && (
                  <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">
                    {errors.annualLeaveQuota}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="emp-exp" className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Pengalaman Sebelumnya (Tahun) <span className="dark:text-slate-300">(Opsional)</span>
                </label>
                <input
                  id="emp-exp"
                  type="number"
                  min={0}
                  max={50}
                  value={form.ExperienceInCurrentDomain}
                  onChange={(e) => updateField('ExperienceInCurrentDomain', Number(e.target.value))}
                  className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] ${
                    errors.ExperienceInCurrentDomain
                      ? 'border-rose-500'
                      : 'border-[#E2E8F0] dark:border-slate-600'
                  }`}
                />
                {errors.ExperienceInCurrentDomain && (
                  <p className="mt-1 text-[13px] text-rose-600 dark:text-rose-400">
                    {errors.ExperienceInCurrentDomain}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-3">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null);
                  setStep(1);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
            )}

            {step === 1 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-[13px] font-medium"
              >
                <span>Lanjut: Pekerjaan</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-60 text-white text-[13px] font-semibold"
              >
                {submitting
                  ? 'Menyimpan...'
                  : mode === 'create'
                    ? 'Simpan Karyawan'
                    : 'Simpan Perubahan'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
