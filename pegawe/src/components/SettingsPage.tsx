import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  Clock,
  Database,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { HolidayDate, HRSettings } from '../types/employee';
import {
  DAY_OF_WEEK_LABELS,
  DEFAULT_HOLIDAYS,
  EMPLOYEE_CONSTRAINTS,
  formatIndonesianDate,
  getTodayIsoDate,
} from '../utils/employeeValidation';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsPageProps {
  settings: HRSettings;
  employeeCount: number;
  isBusy: boolean;
  onSaveSettings: (next: HRSettings) => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  onResetAllData: () => Promise<void>;
}

function serializeSettingsDraft(s: HRSettings): string {
  return JSON.stringify({
    workStartTime: s.workStartTime,
    lateThresholdTime: s.lateThresholdTime,
    workingDays: [...s.workingDays].sort((a, b) => a - b),
    holidays: [...s.holidays].sort((a, b) => a.date.localeCompare(b.date)),
    branches: s.branches,
    departments: s.departments,
  });
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  employeeCount,
  isBusy,
  onSaveSettings,
  onLoadSampleData,
  onResetAllData,
}) => {
  const [workStartTime, setWorkStartTime] = useState(settings.workStartTime);
  const [lateThresholdTime, setLateThresholdTime] = useState(settings.lateThresholdTime);
  const [workingDays, setWorkingDays] = useState<number[]>(settings.workingDays);
  const [holidays, setHolidays] = useState<HolidayDate[]>(settings.holidays);
  const [branches, setBranches] = useState<string[]>(settings.branches);
  const [departments, setDepartments] = useState<string[]>(settings.departments);
  const [holidayYearFilter, setHolidayYearFilter] = useState<'all' | '2026' | '2027'>('all');

  const [newHolidayDate, setNewHolidayDate] = useState(() => getTodayIsoDate());
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newBranch, setNewBranch] = useState('');
  const [newDepartment, setNewDepartment] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmLoadSample, setConfirmLoadSample] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const resetDraftToSaved = (source: HRSettings) => {
    setWorkStartTime(source.workStartTime);
    setLateThresholdTime(source.lateThresholdTime);
    setWorkingDays(source.workingDays);
    setHolidays(source.holidays);
    setBranches(source.branches);
    setDepartments(source.departments);
    setErrorMsg(null);
  };

  useEffect(() => {
    resetDraftToSaved(settings);
  }, [settings]);

  const isDirty = useMemo(() => {
    const draftSerialized = serializeSettingsDraft({
      workStartTime,
      lateThresholdTime,
      workingDays,
      holidays,
      branches,
      departments,
    });
    return draftSerialized !== serializeSettingsDraft(settings);
  }, [workStartTime, lateThresholdTime, workingDays, holidays, branches, departments, settings]);

  const filteredHolidays = useMemo(() => {
    if (holidayYearFilter === 'all') return holidays;
    return holidays.filter((h) => h.date.startsWith(`${holidayYearFilter}-`));
  }, [holidays, holidayYearFilter]);

  const toggleWorkingDay = (day: number) => {
    setWorkingDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length <= 1) {
          setErrorMsg('Minimal 1 hari kerja harus aktif.');
          return prev;
        }
        setErrorMsg(null);
        return prev.filter((d) => d !== day);
      }
      setErrorMsg(null);
      return [...prev, day];
    });
  };

  const handleAddHoliday = () => {
    const cleanName = newHolidayName.trim();
    if (!EMPLOYEE_CONSTRAINTS.datePattern.test(newHolidayDate)) {
      setErrorMsg('Pilih tanggal libur yang valid.');
      return;
    }
    if (!cleanName) {
      setErrorMsg('Nama hari libur wajib diisi.');
      return;
    }
    if (holidays.some((h) => h.date === newHolidayDate)) {
      setErrorMsg(`Tanggal ${formatIndonesianDate(newHolidayDate)} sudah ada di daftar hari libur.`);
      return;
    }
    setErrorMsg(null);
    setHolidays((prev) =>
      [...prev, { date: newHolidayDate, name: cleanName }].sort((a, b) =>
        a.date.localeCompare(b.date)
      )
    );
    setNewHolidayName('');
  };

  const handleMergeDefaultHolidays = () => {
    setHolidays((prev) => {
      const existingMap = new Map(prev.map((h) => [h.date, h]));
      for (const def of DEFAULT_HOLIDAYS) {
        if (!existingMap.has(def.date)) {
          existingMap.set(def.date, def);
        }
      }
      return Array.from(existingMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    });
    setErrorMsg(null);
  };

  const handleRemoveHoliday = (date: string) => {
    setHolidays((prev) => prev.filter((h) => h.date !== date));
  };

  const handleAddBranch = () => {
    const clean = newBranch.trim();
    if (clean.length < 2) {
      setErrorMsg('Nama cabang minimal 2 karakter.');
      return;
    }
    if (branches.some((b) => b.toLowerCase() === clean.toLowerCase())) {
      setErrorMsg(`Cabang "${clean}" sudah terdaftar.`);
      return;
    }
    setErrorMsg(null);
    setBranches((prev) => [...prev, clean]);
    setNewBranch('');
  };

  const handleRemoveBranch = (name: string) => {
    if (branches.length <= 1) {
      setErrorMsg('Minimal 1 cabang harus tersedia.');
      return;
    }
    setErrorMsg(null);
    setBranches((prev) => prev.filter((b) => b !== name));
  };

  const handleAddDepartment = () => {
    const clean = newDepartment.trim();
    if (clean.length < 2) {
      setErrorMsg('Nama departemen minimal 2 karakter.');
      return;
    }
    if (departments.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      setErrorMsg(`Departemen "${clean}" sudah terdaftar.`);
      return;
    }
    setErrorMsg(null);
    setDepartments((prev) => [...prev, clean]);
    setNewDepartment('');
  };

  const handleRemoveDepartment = (name: string) => {
    if (departments.length <= 1) {
      setErrorMsg('Minimal 1 departemen harus tersedia.');
      return;
    }
    setErrorMsg(null);
    setDepartments((prev) => prev.filter((d) => d !== name));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(workStartTime) ||
      !EMPLOYEE_CONSTRAINTS.checkInTimePattern.test(lateThresholdTime)
    ) {
      setErrorMsg('Format jam masuk dan batas terlambat harus HH:MM.');
      return;
    }
    if (lateThresholdTime < workStartTime) {
      setErrorMsg('Batas terlambat tidak boleh lebih awal dari jam masuk standar.');
      return;
    }
    if (workingDays.length === 0) {
      setErrorMsg('Pilih minimal 1 hari kerja.');
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      await onSaveSettings({
        workStartTime,
        lateThresholdTime,
        workingDays,
        holidays,
        branches,
        departments,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
          Pengaturan Sistem
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Atur jam kerja, hari libur nasional, daftar cabang, departemen, dan data sampel.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[13px] text-rose-700 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Working Hours & Working Days */}
        <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#4F46E5] dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Jam Kerja &amp; Hari Kerja
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="setting-work-start"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Jam Masuk Standar
              </label>
              <input
                id="setting-work-start"
                type="time"
                value={workStartTime}
                onChange={(e) => setWorkStartTime(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
              <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
                Jam masuk bawaan saat menandai hadir per baris atau massal.
              </p>
            </div>

            <div>
              <label
                htmlFor="setting-late-threshold"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Batas Terlambat
              </label>
              <input
                id="setting-late-threshold"
                type="time"
                value={lateThresholdTime}
                onChange={(e) => setLateThresholdTime(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
              <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
                Jam masuk melewati batas ini otomatis berstatus Terlambat.
              </p>
            </div>
          </div>

          <div>
            <p className="text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-2">
              Hari Kerja Perusahaan
            </p>
            <div className="flex flex-wrap gap-2">
              {DAY_OF_WEEK_LABELS.map((item) => {
                const active = workingDays.includes(item.day);
                return (
                  <button
                    key={item.day}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleWorkingDay(item.day)}
                    className={`px-3.5 py-2 rounded-lg text-[13px] font-medium border ${
                      active
                        ? 'bg-[#4F46E5] border-[#4F46E5] text-white'
                        : 'bg-[#F8FAFC] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-600 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-300">
              Hari di luar daftar di atas otomatis dianggap libur pada menu Absensi &amp; Laporan.
            </p>
          </div>
        </section>

        {/* Section 2: National Holidays */}
        <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="w-5 h-5 text-[#4F46E5] dark:text-indigo-400" />
              <div>
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
                  Tanggal Merah &amp; Cuti Bersama ({holidays.length})
                </h2>
                <p className="text-[13px] text-slate-600 dark:text-slate-300">
                  Mencakup libur nasional &amp; cuti bersama 2026 serta awal 2027.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-600 text-[13px]">
                {(['all', '2026', '2027'] as const).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setHolidayYearFilter(yr)}
                    className={`px-2.5 py-1 rounded-md font-medium ${
                      holidayYearFilter === yr
                        ? 'bg-white dark:bg-[#151E2E] text-[#0F172A] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {yr === 'all' ? 'Semua' : yr}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleMergeDefaultHolidays}
                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200"
              >
                Lengkapi Libur 2026–2027
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-3 items-end">
            <div>
              <label
                htmlFor="holiday-date"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Tanggal
              </label>
              <input
                id="holiday-date"
                type="date"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            <div>
              <label
                htmlFor="holiday-name"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Keterangan Libur
              </label>
              <input
                id="holiday-name"
                type="text"
                value={newHolidayName}
                onChange={(e) => setNewHolidayName(e.target.value)}
                placeholder="Contoh: Hari Raya Idulfitri"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            <button
              type="button"
              onClick={handleAddHoliday}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[13px] font-medium text-[#0F172A] dark:text-white"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Tanggal</span>
            </button>
          </div>

          {filteredHolidays.length === 0 ? (
            <p className="text-[13px] text-slate-600 dark:text-slate-300 py-3">
              Tidak ada tanggal merah pada filter tahun yang dipilih.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/80 border border-[#E2E8F0] dark:border-slate-700 rounded-xl">
              {filteredHolidays.map((item) => (
                <div
                  key={item.date}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-[13px]"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-semibold text-[#0F172A] dark:text-white tabular-nums">
                      {formatIndonesianDate(item.date)}
                    </span>
                    <span className="text-slate-600 dark:text-slate-200">{item.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveHoliday(item.date)}
                    aria-label={`Hapus hari libur ${item.name}`}
                    className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Branches & Departments */}
        <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-[#4F46E5] dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Daftar Cabang &amp; Departemen
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Branches */}
            <div className="space-y-3">
              <label
                htmlFor="new-branch-input"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-200"
              >
                Cabang Kantor ({branches.length})
              </label>
              <div className="flex gap-2">
                <input
                  id="new-branch-input"
                  type="text"
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value)}
                  placeholder="Tambah cabang baru (mis. Denpasar)"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
                <button
                  type="button"
                  onClick={handleAddBranch}
                  className="px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[13px] font-medium text-[#0F172A] dark:text-white"
                >
                  Tambah
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {branches.map((branch) => (
                  <span
                    key={branch}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-600 text-[13px] text-slate-700 dark:text-slate-200"
                  >
                    <span>{branch}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBranch(branch)}
                      aria-label={`Hapus cabang ${branch}`}
                      className="text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Departments */}
            <div className="space-y-3">
              <label
                htmlFor="new-dept-input"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-200"
              >
                Departemen ({departments.length})
              </label>
              <div className="flex gap-2">
                <input
                  id="new-dept-input"
                  type="text"
                  value={newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  placeholder="Tambah departemen baru (mis. Hukum)"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
                <button
                  type="button"
                  onClick={handleAddDepartment}
                  className="px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[13px] font-medium text-[#0F172A] dark:text-white"
                >
                  Tambah
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {departments.map((dept) => (
                  <span
                    key={dept}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-600 text-[13px] text-slate-700 dark:text-slate-200"
                  >
                    <span>{dept}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDepartment(dept)}
                      aria-label={`Hapus departemen ${dept}`}
                      className="text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Floating Sticky Save Bar when there are unsaved changes */}
        {isDirty && (
          <div
            role="region"
            aria-label="Simpan perubahan pengaturan"
            className="sticky bottom-4 z-20 bg-white dark:bg-[#151E2E] border border-indigo-200 dark:border-indigo-500/50 rounded-xl px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0F172A] dark:text-white">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
              <span>Ada perubahan belum disimpan</span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={saving || isBusy}
                onClick={() => resetDraftToSaved(settings)}
                className="px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                Batalkan
              </button>
              <button
                type="submit"
                disabled={saving || isBusy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-60 text-white text-[13px] font-semibold"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Section 4: Demo & Sample Data Controls */}
      <section className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-[#4F46E5] dark:text-indigo-400" />
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Data Sampel &amp; Reset Data
            </h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-300">
              Khusus simulasi/uji coba: muat 30 data karyawan Indonesia beserta riwayat absensi 14 hari atau kosongkan seluruh data.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <p className="text-[13px] text-slate-600 dark:text-slate-300">
            Jumlah karyawan saat ini:{' '}
            <span className="font-semibold text-[#0F172A] dark:text-white tabular-nums">
              {employeeCount} orang
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmLoadSample(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[13px] font-medium text-[#0F172A] dark:text-white disabled:opacity-50"
            >
              <Database className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
              <span>Muat Sampel Data</span>
            </button>

            <button
              type="button"
              disabled={isBusy || employeeCount === 0}
              onClick={() => setConfirmResetAll(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-[13px] font-medium text-rose-700 dark:text-rose-300 disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Data</span>
            </button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        isOpen={confirmLoadSample}
        title="Muat 30 Sampel Karyawan?"
        description="Aksi ini akan menambahkan/memuat 30 data sampel karyawan Indonesia beserta riwayat kehadiran 14 hari terakhir dan contoh cuti."
        confirmLabel="Muat Sampel Data"
        variant="primary"
        busy={isBusy}
        onCancel={() => setConfirmLoadSample(false)}
        onConfirm={async () => {
          await onLoadSampleData();
          setConfirmLoadSample(false);
        }}
      />

      <ConfirmDialog
        isOpen={confirmResetAll}
        title="Reset Seluruh Data Karyawan?"
        description={`Semua ${employeeCount} data karyawan beserta catatan absensi dan cuti akan dihapus. Anda masih dapat mengembalikannya lewat tombol Urungkan sesaat setelah direset.`}
        confirmLabel="Ya, Reset Data"
        variant="danger"
        busy={isBusy}
        onCancel={() => setConfirmResetAll(false)}
        onConfirm={async () => {
          await onResetAllData();
          setConfirmResetAll(false);
        }}
      />
    </div>
  );
};
