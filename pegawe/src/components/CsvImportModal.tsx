import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type { EmployeeFormInput, EmployeeRecord } from '../types/employee';
import {
  TEMPLATE_FORMAT_OPTIONS,
  downloadEmployeeTemplate,
  parseEmployeeFile,
  type ParsedWorkplaceFile,
  type TemplateFormat,
} from '../utils/documentExportImport';
import {
  parseEmployeeRows,
  parseKaggleCsv,
  type CsvParseResult,
} from '../utils/kaggleData';

type DuplicatePolicy = 'skip' | 'overwrite' | 'ask';

interface CsvImportModalProps {
  isOpen: boolean;
  existingEmployees: EmployeeRecord[];
  onClose: () => void;
  onImport: (
    recordsToCreate: EmployeeFormInput[],
    recordsToOverwrite?: Array<{ docId: string; data: EmployeeFormInput }>,
    sourceFormat?: string
  ) => Promise<void>;
}

const EDUCATION_LABEL: Record<string, string> = {
  Bachelors: 'Sarjana (S1)',
  Masters: 'Magister (S2)',
  PHD: 'Doktor (S3)',
};

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  existingEmployees,
  onClose,
  onImport,
}) => {
  const [fileName, setFileName] = useState<string>('');
  const [detectedFormat, setDetectedFormat] = useState<string>('CSV');
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [rawMatrixBySheet, setRawMatrixBySheet] = useState<
    Record<string, string[][]> | undefined
  >(undefined);
  const [duplicatePolicy, setDuplicatePolicy] = useState<DuplicatePolicy>('skip');
  const [askDecisions, setAskDecisions] = useState<Record<string, 'skip' | 'overwrite'>>({});
  const [parsed, setParsed] = useState<CsvParseResult | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [templateMenuPos, setTemplateMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const templateButtonRef = useRef<HTMLButtonElement>(null);
  const templatePortalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!templateMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        templateButtonRef.current?.contains(target) ||
        templatePortalRef.current?.contains(target)
      ) {
        return;
      }
      setTemplateMenuOpen(false);
    };
    const handleScrollOrResize = () => setTemplateMenuOpen(false);
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [templateMenuOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (templateMenuOpen) {
          setTemplateMenuOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, templateMenuOpen, onClose]);

  const existingByEmpId = useMemo(() => {
    const map = new Map<string, EmployeeRecord>();
    for (const emp of existingEmployees) {
      map.set(emp.employeeId.trim().toLowerCase(), emp);
    }
    return map;
  }, [existingEmployees]);

  const conflictAnalysis = useMemo(() => {
    if (!parsed) {
      return {
        toCreate: [] as EmployeeFormInput[],
        toOverwrite: [] as Array<{ docId: string; data: EmployeeFormInput }>,
        skippedCount: 0,
        collisions: [] as Array<{ incoming: EmployeeFormInput; existing: EmployeeRecord }>,
      };
    }

    const toCreate: EmployeeFormInput[] = [];
    const toOverwrite: Array<{ docId: string; data: EmployeeFormInput }> = [];
    const collisions: Array<{ incoming: EmployeeFormInput; existing: EmployeeRecord }> = [];
    let skippedCount = 0;

    for (const rec of parsed.records) {
      const existing = existingByEmpId.get(rec.employeeId.trim().toLowerCase());
      if (!existing) {
        toCreate.push(rec);
        continue;
      }

      collisions.push({ incoming: rec, existing });
      if (duplicatePolicy === 'overwrite') {
        toOverwrite.push({ docId: existing.id, data: rec });
      } else if (duplicatePolicy === 'ask') {
        const decision = askDecisions[rec.employeeId.toLowerCase()] ?? 'skip';
        if (decision === 'overwrite') {
          toOverwrite.push({ docId: existing.id, data: rec });
        } else {
          skippedCount += 1;
        }
      } else {
        skippedCount += 1;
      }
    }

    return { toCreate, toOverwrite, skippedCount, collisions };
  }, [parsed, existingByEmpId, duplicatePolicy, askDecisions]);

  if (!isOpen) return null;

  const applyParsedFile = (result: ParsedWorkplaceFile) => {
    setFileName(result.fileName);
    setDetectedFormat(result.detectedFormat);
    setSheetNames(result.sheetNames);
    setActiveSheet(result.activeSheet);
    setRawMatrixBySheet(result.rawMatrixBySheet);
    setParsed(result.parseResult);
    setAskDecisions({});
    setErrorMsg(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setErrorMsg(null);
    setParsed(null);
    try {
      const result = await parseEmployeeFile(file, existingEmployees.length);
      applyParsedFile(result);
    } catch (err) {
      setFileName(file.name);
      setSheetNames([]);
      setActiveSheet('');
      setRawMatrixBySheet(undefined);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file. Pastikan format file berupa spreadsheet atau CSV (.csv, .xlsx, .xls, .ods, atau .tsv).'
      );
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  const handleSheetChange = (sheet: string) => {
    setActiveSheet(sheet);
    if (!rawMatrixBySheet || !rawMatrixBySheet[sheet]) return;
    const result = parseEmployeeRows(rawMatrixBySheet[sheet], null, existingEmployees.length);
    setParsed(result);
    setAskDecisions({});
  };

  const handleDownloadTemplate = async (format: TemplateFormat) => {
    setTemplateMenuOpen(false);
    try {
      await downloadEmployeeTemplate(format);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat file template.');
    }
  };

  const handleLoadAttachedCsv = async () => {
    setParsing(true);
    try {
      setErrorMsg(null);
      const res = await fetch('/assets/aistudio/Employee_055e7294.csv');
      if (!res.ok) {
        throw new Error('File contoh bawaan tidak ditemukan.');
      }
      const text = await res.text();
      const result = parseKaggleCsv(text, null, existingEmployees.length);
      applyParsedFile({
        fileName: 'Employee_055e7294.csv',
        detectedFormat: 'CSV',
        sheetNames: [],
        activeSheet: '',
        parseResult: result,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat file contoh.');
    } finally {
      setParsing(false);
    }
  };

  const setAllAskDecisions = (decision: 'skip' | 'overwrite') => {
    const next: Record<string, 'skip' | 'overwrite'> = {};
    for (const c of conflictAnalysis.collisions) {
      next[c.incoming.employeeId.toLowerCase()] = decision;
    }
    setAskDecisions(next);
  };

  const totalActionable =
    conflictAnalysis.toCreate.length + conflictAnalysis.toOverwrite.length;

  const handleConfirmImport = async () => {
    if (totalActionable === 0) return;
    setImporting(true);
    setErrorMsg(null);
    try {
      await onImport(conflictAnalysis.toCreate, conflictAnalysis.toOverwrite, detectedFormat);
      setFileName('');
      setDetectedFormat('CSV');
      setSheetNames([]);
      setActiveSheet('');
      setRawMatrixBySheet(undefined);
      setParsed(null);
      setAskDecisions({});
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengimpor data karyawan.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl overflow-hidden my-auto shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#4F46E5] dark:text-indigo-400" />
            <h2 id="csv-modal-title" className="text-lg font-semibold text-[#0F172A] dark:text-white">
              Impor Data Karyawan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog impor data"
            title="Tutup"
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-[#E2E8F0] dark:border-slate-700">
            <div className="space-y-1">
              <p className="text-[13px] text-slate-700 dark:text-slate-200 font-medium">
                Mendukung format spreadsheet agar terbaca akurat oleh sistem:
              </p>
              <p className="text-[13px] text-slate-600 dark:text-slate-300">
                Excel (<span className="font-semibold">.xlsx, .xls, .xlsm</span>), OpenDocument (
                <span className="font-semibold">.ods</span>), serta{' '}
                <span className="font-semibold">.csv / .tsv</span>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative">
                <button
                  ref={templateButtonRef}
                  type="button"
                  onClick={() => {
                    if (templateMenuOpen) {
                      setTemplateMenuOpen(false);
                      return;
                    }
                    const rect = templateButtonRef.current?.getBoundingClientRect();
                    if (rect) {
                      const menuWidth = 240;
                      const left = Math.max(
                        8,
                        Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)
                      );
                      setTemplateMenuPos({ top: rect.bottom + 6, left });
                    }
                    setTemplateMenuOpen(true);
                  }}
                  aria-expanded={templateMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[13px] font-medium text-[#0F172A] dark:text-slate-100"
                >
                  <Download className="w-3.5 h-3.5 text-[#4F46E5] dark:text-indigo-400" />
                  <span>Unduh Template</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>

              <button
                type="button"
                disabled={parsing}
                onClick={handleLoadAttachedCsv}
                className="px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-[#4F46E5] dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 text-[13px] font-medium disabled:opacity-50"
              >
                Gunakan File Contoh
              </button>
            </div>
          </div>

          <div
            className={`grid grid-cols-1 ${
              sheetNames.length > 1 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            } gap-4 items-end`}
          >
            <div>
              <label
                htmlFor="kaggle-csv-input"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Pilih File Spreadsheet / CSV
              </label>
              <label
                htmlFor="kaggle-csv-input"
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0" />
                <span className="truncate">
                  {fileName || 'Pilih .xlsx, .xls, .ods, .csv, atau .tsv...'}
                </span>
                <input
                  id="kaggle-csv-input"
                  type="file"
                  accept=".csv,.xlsx,.xls,.xlsm,.ods,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.oasis.opendocument.spreadsheet"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            {sheetNames.length > 1 && (
              <div>
                <label
                  htmlFor="excel-sheet-select"
                  className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Pilih Sheet Excel
                </label>
                <select
                  id="excel-sheet-select"
                  value={activeSheet}
                  onChange={(e) => handleSheetChange(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  {sheetNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="csv-dup-policy"
                className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Jika ID Karyawan Sudah Ada
              </label>
              <select
                id="csv-dup-policy"
                value={duplicatePolicy}
                onChange={(e) => setDuplicatePolicy(e.target.value as DuplicatePolicy)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                <option value="skip">Lewati</option>
                <option value="overwrite">Timpa data lama</option>
                <option value="ask">Tanyakan satu per satu</option>
              </select>
            </div>
          </div>

          {parsing && (
            <p className="text-[13px] text-slate-600 dark:text-slate-300">
              Membaca dan memvalidasi isi spreadsheet...
            </p>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[13px] text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {parsed && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                  Pratinjau ({detectedFormat}): {parsed.records.length} baris valid dari{' '}
                  {parsed.totalDataRows.toLocaleString('id-ID')} baris
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {conflictAnalysis.toCreate.length > 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      +{conflictAnalysis.toCreate.length} baru
                    </span>
                  )}
                  {conflictAnalysis.toOverwrite.length > 0 && (
                    <span className="text-[#4F46E5] dark:text-indigo-400 font-medium">
                      {conflictAnalysis.toOverwrite.length} ditimpa
                    </span>
                  )}
                  {conflictAnalysis.skippedCount > 0 && (
                    <span className="text-slate-500 dark:text-slate-300">
                      {conflictAnalysis.skippedCount} dilewati
                    </span>
                  )}
                  {parsed.errors.length > 0 && (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      {parsed.errors.length} error validasi
                    </span>
                  )}
                </div>
              </div>

              {/* Per-Row Errors Report */}
              {parsed.errors.length > 0 && (
                <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold text-amber-800 dark:text-amber-200">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Laporan Error per Baris ({parsed.errors.length})</span>
                  </div>
                  <ul className="max-h-32 overflow-y-auto space-y-1 text-[13px] text-amber-800 dark:text-amber-200 list-disc pl-5">
                    {parsed.errors.slice(0, 25).map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                    {parsed.errors.length > 25 && (
                      <li className="font-semibold">
                        ...dan {parsed.errors.length - 25} error baris lainnya.
                      </li>
                    )}
                  </ul>
                </div>
              )}

              {/* Conflict Resolution when policy === 'ask' */}
              {duplicatePolicy === 'ask' && conflictAnalysis.collisions.length > 0 && (
                <div className="p-3.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#0F172A] dark:text-white">
                      {conflictAnalysis.collisions.length} ID Karyawan sudah ada — pilih tindakan:
                    </span>
                    <div className="flex items-center gap-2 text-[13px]">
                      <button
                        type="button"
                        onClick={() => setAllAskDecisions('skip')}
                        className="px-2.5 py-1 rounded border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                      >
                        Lewati Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllAskDecisions('overwrite')}
                        className="px-2.5 py-1 rounded bg-[#4F46E5] text-white hover:bg-indigo-700"
                      >
                        Timpa Semua
                      </button>
                    </div>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-indigo-100 dark:divide-indigo-900/60">
                    {conflictAnalysis.collisions.map(({ incoming, existing }) => {
                      const decision =
                        askDecisions[incoming.employeeId.toLowerCase()] ?? 'skip';
                      return (
                        <div
                          key={incoming.employeeId}
                          className="py-1.5 flex items-center justify-between gap-3 text-[13px]"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono font-semibold text-[#4F46E5] dark:text-indigo-300">
                              {incoming.employeeId}
                            </span>{' '}
                            <span className="text-slate-600 dark:text-slate-300">
                              ({existing.employeeName} &rarr; {incoming.employeeName})
                            </span>
                          </div>
                          <select
                            value={decision}
                            onChange={(e) =>
                              setAskDecisions((prev) => ({
                                ...prev,
                                [incoming.employeeId.toLowerCase()]: e.target.value as
                                  | 'skip'
                                  | 'overwrite',
                              }))
                            }
                            aria-label={`Tindakan untuk ID ${incoming.employeeId}`}
                            className="px-2 py-1 text-[13px] rounded border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-100"
                          >
                            <option value="skip">Lewati</option>
                            <option value="overwrite">Timpa</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Preview Table */}
              {parsed.records.length > 0 && (
                <div className="border border-[#E2E8F0] dark:border-slate-700 rounded-lg overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-[#E2E8F0] dark:border-slate-700">
                      <tr>
                        <th className="px-3 py-2 font-semibold">ID</th>
                        <th className="px-3 py-2 font-semibold">Nama</th>
                        <th className="px-3 py-2 font-semibold">Departemen</th>
                        <th className="px-3 py-2 font-semibold">Pendidikan</th>
                        <th className="px-3 py-2 font-semibold">Cabang</th>
                        <th className="px-3 py-2 font-semibold">Golongan</th>
                        <th className="px-3 py-2 font-semibold">Status Kerja</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/80">
                      {parsed.records.slice(0, 5).map((rec) => (
                        <tr key={rec.employeeId}>
                          <td className="px-3 py-2 font-mono">{rec.employeeId}</td>
                          <td className="px-3 py-2 font-medium text-[#0F172A] dark:text-slate-100">
                            {rec.employeeName}
                          </td>
                          <td className="px-3 py-2">{rec.department}</td>
                          <td className="px-3 py-2">
                            {EDUCATION_LABEL[rec.Education] ?? rec.Education}
                          </td>
                          <td className="px-3 py-2">{rec.City}</td>
                          <td className="px-3 py-2">Gol. {rec.PaymentTier}</td>
                          <td className="px-3 py-2">{rec.workStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-700 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={totalActionable === 0 || importing || parsing}
              onClick={handleConfirmImport}
              className="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium"
            >
              {importing
                ? 'Mengimpor...'
                : `Impor ${totalActionable} Karyawan`}
            </button>
          </div>
        </div>
      </div>

      {templateMenuOpen &&
        createPortal(
          <div
            ref={templatePortalRef}
            role="menu"
            style={{ top: templateMenuPos.top, left: templateMenuPos.left }}
            className="fixed w-60 bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-[60]"
          >
            {TEMPLATE_FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => handleDownloadTemplate(opt.id)}
                className="w-full px-3.5 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex flex-col"
              >
                <span className="text-[13px] font-medium text-[#0F172A] dark:text-slate-100">
                  {opt.label}
                </span>
                <span className="text-[12px] text-slate-500 dark:text-slate-400">
                  {opt.subtitle}
                </span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
};
