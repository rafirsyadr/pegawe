import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Database,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Filter,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  EmployeeFilterState,
  EmployeeFormInput,
  EmployeeRecord,
  EmployeeSortField,
  HRSettings,
  SortDirection,
  WorkStatus,
} from '../types/employee';
import { filterEmployees, sortEmployees } from '../utils/analytics';
import {
  EXPORT_FORMAT_OPTIONS,
  exportEmployeesByFormat,
  type ExportFormat,
} from '../utils/documentExportImport';
import {
  formatIndonesianDate,
} from '../utils/employeeValidation';
import { formatEmployeeCode } from '../utils/kaggleData';
import { ConfirmDialog } from './ConfirmDialog';
import { CsvImportModal } from './CsvImportModal';
import { EmployeeFormModal } from './EmployeeFormModal';

interface EmployeeManagementProps {
  employees: EmployeeRecord[];
  isLoading: boolean;
  isBusy: boolean;
  hrSettings: HRSettings;
  filters: EmployeeFilterState;
  onFiltersChange: React.Dispatch<React.SetStateAction<EmployeeFilterState>>;
  externalEditTarget?: EmployeeRecord | null;
  onClearExternalEdit?: () => void;
  onSelectEmployeeDetail: (emp: EmployeeRecord) => void;
  onCreateEmployee: (data: EmployeeFormInput) => Promise<void>;
  onUpdateEmployee: (docId: string, data: EmployeeFormInput) => Promise<void>;
  onDeleteEmployee: (docId: string) => Promise<void>;
  onBulkDeleteEmployees: (docIds: string[]) => Promise<void>;
  onImportCsvRecords: (
    recordsToCreate: EmployeeFormInput[],
    recordsToOverwrite?: Array<{ docId: string; data: EmployeeFormInput }>,
    sourceFormat?: string
  ) => Promise<void>;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
}

type OptionalColumnKey = 'education' | 'paymentTier' | 'joiningDate' | 'experience';

const EDUCATION_LABEL: Record<string, string> = {
  Bachelors: 'Sarjana (S1)',
  Masters: 'Magister (S2)',
  PHD: 'Doktor (S3)',
};

export const DEFAULT_FILTERS: EmployeeFilterState = {
  search: '',
  city: 'all',
  education: 'all',
  paymentTier: 'all',
  department: 'all',
  workStatus: 'all',
};

function workStatusBadgeClass(status: WorkStatus): string {
  if (status === 'Aktif') {
    return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  }
  if (status === 'Cuti') {
    return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  }
  return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
}

function contractBadgeClass(type: EmployeeRecord['employmentType']): string {
  if (type === 'Tetap') {
    return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  }
  if (type === 'Kontrak') {
    return 'bg-indigo-50 dark:bg-indigo-950/50 text-[#4F46E5] dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
  }
  return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
}

export const EmployeeManagement: React.FC<EmployeeManagementProps> = ({
  employees,
  isLoading,
  isBusy,
  hrSettings,
  filters,
  onFiltersChange,
  externalEditTarget,
  onClearExternalEdit,
  onSelectEmployeeDetail,
  onCreateEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onBulkDeleteEmployees,
  onImportCsvRecords,
  onNotify,
}) => {
  const [sortField, setSortField] = useState<EmployeeSortField>('employeeId');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [visibleColumns, setVisibleColumns] = useState<Record<OptionalColumnKey, boolean>>({
    education: true,
    paymentTier: true,
    joiningDate: true,
    experience: true,
  });
  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [bulkExportMenuOpen, setBulkExportMenuOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [openRowMenu, setOpenRowMenu] = useState<{
    emp: EmployeeRecord;
    top: number;
    left: number;
  } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null);

  const [csvOpen, setCsvOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EmployeeRecord | null>(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const columnsMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const bulkExportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (externalEditTarget) {
      setFormMode('edit');
      setEditingEmployee(externalEditTarget);
      setFormOpen(true);
      onClearExternalEdit?.();
    }
  }, [externalEditTarget, onClearExternalEdit]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (columnsMenuRef.current && !columnsMenuRef.current.contains(target)) {
        setColumnsMenuOpen(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
      if (bulkExportMenuRef.current && !bulkExportMenuRef.current.contains(target)) {
        setBulkExportMenuOpen(false);
      }
      if (
        target &&
        !target.closest('[data-row-menu]') &&
        !target.closest('[data-row-menu-portal]')
      ) {
        setOpenRowMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenRowMenu(null);
        setColumnsMenuOpen(false);
        setExportMenuOpen(false);
        setBulkExportMenuOpen(false);
      }
    };
    const handleScrollOrResize = () => {
      setOpenRowMenu(null);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, []);

  const uniqueCities = useMemo(() => {
    const set = new Set<string>(hrSettings.branches);
    for (const emp of employees) {
      if (emp.City) set.add(emp.City);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [employees, hrSettings.branches]);

  const uniqueDepartments = useMemo(() => {
    const set = new Set<string>(hrSettings.departments);
    for (const emp of employees) {
      if (emp.department) set.add(emp.department);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [employees, hrSettings.departments]);

  const filtered = useMemo(() => filterEmployees(employees, filters), [employees, filters]);
  const sorted = useMemo(
    () => sortEmployees(filtered, sortField, sortDir),
    [filtered, sortField, sortDir]
  );

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, safePage, pageSize]);

  const suggestedEmployeeId = useMemo(() => {
    let idx = employees.length;
    const existingSet = new Set(employees.map((e) => e.employeeId.toLowerCase()));
    let candidate = formatEmployeeCode(idx);
    while (existingSet.has(candidate.toLowerCase())) {
      idx += 1;
      candidate = formatEmployeeCode(idx);
    }
    return candidate;
  }, [employees]);

  const handleFilterChange = <K extends keyof EmployeeFilterState>(
    key: K,
    value: EmployeeFilterState[K]
  ) => {
    onFiltersChange((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    onFiltersChange(DEFAULT_FILTERS);
    setCurrentPage(1);
  };

  const handleSort = (field: EmployeeSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setCurrentPage(1);
  };

  const renderSortIcon = (field: EmployeeSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#4F46E5] dark:text-indigo-400" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#4F46E5] dark:text-indigo-400" />
    );
  };

  const pageIds = pageItems.map((item) => item.id);
  const allPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllOnPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedEmployees = useMemo(
    () => employees.filter((e) => selectedIds.includes(e.id)),
    [employees, selectedIds]
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: keyof EmployeeFilterState; label: string }> = [];
    if (filters.search.trim()) {
      chips.push({ key: 'search', label: `Cari: "${filters.search.trim()}"` });
    }
    if (filters.city !== 'all') {
      chips.push({ key: 'city', label: `Cabang: ${filters.city}` });
    }
    if (filters.department !== 'all') {
      chips.push({ key: 'department', label: `Dept: ${filters.department}` });
    }
    if (filters.education !== 'all') {
      chips.push({
        key: 'education',
        label: `Pendidikan: ${EDUCATION_LABEL[filters.education] ?? filters.education}`,
      });
    }
    if (filters.paymentTier !== 'all') {
      chips.push({ key: 'paymentTier', label: `Golongan ${filters.paymentTier}` });
    }
    if (filters.workStatus !== 'all') {
      chips.push({ key: 'workStatus', label: `Status Kerja: ${filters.workStatus}` });
    }
    return chips;
  }, [filters]);

  const handleOpenCreate = () => {
    setFormMode('create');
    setEditingEmployee(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (emp: EmployeeRecord) => {
    setFormMode('edit');
    setEditingEmployee(emp);
    setFormOpen(true);
  };

  const handleFormSubmit = async (data: EmployeeFormInput) => {
    if (formMode === 'create') {
      await onCreateEmployee(data);
    } else if (editingEmployee) {
      await onUpdateEmployee(editingEmployee.id, data);
    }
  };

  const handleExportRows = async (
    rows: EmployeeRecord[],
    format: ExportFormat,
    suffix: string
  ) => {
    setExportMenuOpen(false);
    setBulkExportMenuOpen(false);
    setExportBusy(true);
    try {
      const filename = await exportEmployeesByFormat(rows, format, suffix);
      onNotify?.('success', `Data karyawan berhasil diekspor ke ${filename}.`);
    } catch (err) {
      onNotify?.(
        'error',
        err instanceof Error ? err.message : 'Gagal mengekspor data karyawan.'
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionBusy(true);
    try {
      await onDeleteEmployee(deleteTarget.id);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      setDeleteTarget(null);
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setActionBusy(true);
    try {
      await onBulkDeleteEmployees(selectedIds);
      setSelectedIds([]);
      setBulkDeleteConfirmOpen(false);
    } finally {
      setActionBusy(false);
    }
  };

  const toggleColumn = (key: OptionalColumnKey) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const columnOptions: Array<{ key: OptionalColumnKey; label: string }> = [
    { key: 'education', label: 'Pendidikan' },
    { key: 'joiningDate', label: 'Tanggal Gabung' },
    { key: 'paymentTier', label: 'Golongan' },
    { key: 'experience', label: 'Pengalaman Sebelumnya' },
  ];

  const handleToggleRowMenu = (
    emp: EmployeeRecord,
    triggerEl: HTMLButtonElement
  ) => {
    if (openRowMenu?.emp.id === emp.id) {
      setOpenRowMenu(null);
      return;
    }
    const rect = triggerEl.getBoundingClientRect();
    const menuWidth = 192;
    const menuHeight = 138;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + 12 && rect.top > menuHeight + 12;
    const top = openUp ? Math.max(8, rect.top - menuHeight - 6) : rect.bottom + 6;
    const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth));
    setOpenRowMenu({ emp, top, left });
  };

  const renderRowMenu = (emp: EmployeeRecord) => (
    <div
      className="relative inline-block text-left"
      data-row-menu
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => handleToggleRowMenu(emp, e.currentTarget)}
        aria-expanded={openRowMenu?.emp.id === emp.id}
        aria-haspopup="menu"
        aria-label={`Menu aksi untuk ${emp.employeeName}`}
        title="Opsi karyawan"
        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            Data Karyawan
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => setCsvOpen(true)}
            title="Impor data karyawan dari Excel (.xlsx/.xls/.ods), CSV, atau TSV"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-sm font-medium whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
            <span>Impor Data</span>
          </button>

          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              disabled={sorted.length === 0 || exportBusy}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              title="Ekspor hasil filter saat ini ke Excel, PDF, Word, CSV, ODS, atau JSON"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-sm font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{exportBusy ? 'Menyiapkan...' : 'Ekspor'}</span>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-64 bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-30"
              >
                <div className="px-3.5 py-1.5 text-[12px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  Ekspor {sorted.length} Karyawan ke
                </div>
                {EXPORT_FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleExportRows(sorted, opt.id, 'semua')}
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
              </div>
            )}
          </div>

          {/* Column Visibility Toggle */}
          <div className="relative" ref={columnsMenuRef}>
            <button
              type="button"
              onClick={() => setColumnsMenuOpen((prev) => !prev)}
              aria-expanded={columnsMenuOpen}
              aria-label="Atur kolom tabel"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#151E2E] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-sm font-medium whitespace-nowrap"
            >
              <Columns3 className="w-4 h-4 text-slate-500 dark:text-slate-300" />
              <span>Kolom</span>
            </button>

            {columnsMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-lg p-2 z-30 space-y-1">
                <div className="px-2 py-1 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                  Tampilkan Kolom
                </div>
                {columnOptions.map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={visibleColumns[opt.key]}
                      onChange={() => toggleColumn(opt.key)}
                      className="w-4 h-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                placeholder="Cari nama, ID, email, atau jabatan..."
                aria-label="Cari karyawan berdasarkan nama, ID, email, atau jabatan"
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200 shrink-0"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filter</span>
              {activeFilterChips.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#4F46E5] text-white text-[13px] font-semibold">
                  {activeFilterChips.length}
                </span>
              )}
            </button>
          </div>

          <div
            className={`${
              mobileFiltersOpen ? 'grid' : 'hidden md:grid'
            } grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:flex xl:items-center gap-2 shrink-0`}
          >
            <select
              value={filters.city}
              onChange={(e) => handleFilterChange('city', e.target.value)}
              aria-label="Filter berdasarkan cabang"
              className="px-2.5 py-2 text-[13px] sm:text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              <option value="all">Semua Cabang</option>
              {uniqueCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filters.department}
              onChange={(e) => handleFilterChange('department', e.target.value)}
              aria-label="Filter berdasarkan departemen"
              className="px-2.5 py-2 text-[13px] sm:text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              <option value="all">Semua Departemen</option>
              {uniqueDepartments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={filters.education}
              onChange={(e) => handleFilterChange('education', e.target.value)}
              aria-label="Filter berdasarkan pendidikan"
              className="px-2.5 py-2 text-[13px] sm:text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              <option value="all">Semua Pendidikan</option>
              <option value="Bachelors">Sarjana (S1)</option>
              <option value="Masters">Magister (S2)</option>
              <option value="PHD">Doktor (S3)</option>
            </select>

            <select
              value={filters.paymentTier}
              onChange={(e) => handleFilterChange('paymentTier', e.target.value)}
              aria-label="Filter berdasarkan golongan"
              className="px-2.5 py-2 text-[13px] sm:text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              <option value="all">Semua Golongan</option>
              <option value="1">Golongan 1</option>
              <option value="2">Golongan 2</option>
              <option value="3">Golongan 3</option>
            </select>

            <select
              value={filters.workStatus}
              onChange={(e) =>
                handleFilterChange('workStatus', e.target.value as EmployeeFilterState['workStatus'])
              }
              aria-label="Filter berdasarkan status kerja"
              className="px-2.5 py-2 text-[13px] sm:text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              <option value="all">Semua Status Kerja</option>
              <option value="Aktif">Aktif</option>
              <option value="Cuti">Cuti</option>
              <option value="Nonaktif">Nonaktif</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[13px] text-slate-500 dark:text-slate-400">Filter aktif:</span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => handleFilterChange(chip.key, chip.key === 'search' ? '' : 'all')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-[13px] font-medium text-[#4F46E5] dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950"
              >
                <span>{chip.label}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 underline ml-1"
            >
              Hapus Semua Filter
            </button>
          </div>
        )}
      </div>

      {/* Table / Cards / Empty / Loading */}
      <div className="bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5, 6].map((r) => (
              <div key={r} className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center">
              <Database className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
                {employees.length === 0
                  ? 'Belum Ada Data Karyawan'
                  : 'Tidak Ada Data yang Cocok'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {employees.length === 0
                  ? 'Mulai dengan menambahkan karyawan baru atau mengimpor file Excel (.xlsx/.xls/.ods) maupun CSV.'
                  : 'Ubah kata kunci pencarian atau hapus filter yang aktif.'}
              </p>
            </div>
            {employees.length === 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 text-white text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Karyawan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCsvOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
                  <span>Impor Data</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Hapus Semua Filter
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 text-[13px] font-semibold text-slate-600 dark:text-slate-200">
                    <th className="py-3.5 pl-3.5 pr-1.5 w-9">
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        onChange={toggleSelectAllOnPage}
                        aria-label="Pilih semua karyawan di halaman ini"
                        className="w-4 h-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                      />
                    </th>
                    <th className="py-3.5 px-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('employeeId')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-white"
                      >
                        <span>ID</span>
                        {renderSortIcon('employeeId')}
                      </button>
                    </th>
                    <th className="py-3.5 px-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('employeeName')}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-white"
                      >
                        <span>Karyawan</span>
                        {renderSortIcon('employeeName')}
                      </button>
                    </th>
                    <th className="py-3.5 px-2.5 whitespace-nowrap">Departemen</th>
                    {visibleColumns.education && (
                      <th className="py-3.5 px-2.5 whitespace-nowrap">Pendidikan</th>
                    )}
                    {visibleColumns.joiningDate && (
                      <th className="py-3.5 px-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('joiningDate')}
                          className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-white"
                        >
                          <span>Gabung</span>
                          {renderSortIcon('joiningDate')}
                        </button>
                      </th>
                    )}
                    <th className="py-3.5 px-2.5 whitespace-nowrap">Cabang</th>
                    {visibleColumns.paymentTier && (
                      <th className="py-3.5 px-2.5 whitespace-nowrap">Golongan</th>
                    )}
                    {visibleColumns.experience && (
                      <th className="py-3.5 px-2.5 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => handleSort('ExperienceInCurrentDomain')}
                          title="Pengalaman Sebelumnya (Tahun)"
                          className="inline-flex items-center gap-1 hover:text-[#0F172A] dark:hover:text-white ml-auto"
                        >
                          <span>Pengalaman Sebelumnya</span>
                          {renderSortIcon('ExperienceInCurrentDomain')}
                        </button>
                      </th>
                    )}
                    <th className="py-3.5 px-2.5 whitespace-nowrap">Status Kerja</th>
                    <th className="py-3.5 pl-2 pr-3.5 whitespace-nowrap text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/80 text-sm">
                  {pageItems.map((emp) => {
                    const isSelected = selectedIds.includes(emp.id);
                    const initials = emp.employeeName
                      .split(' ')
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')
                      .toUpperCase();

                    return (
                      <tr
                        key={emp.id}
                        title="Klik baris untuk membuka detail karyawan"
                        onClick={() => onSelectEmployeeDetail(emp)}
                        className={`cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/50 ${
                          isSelected ? 'bg-indigo-50/40 dark:bg-indigo-950/30' : ''
                        }`}
                      >
                        <td
                          className="py-3.5 pl-3.5 pr-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(emp.id)}
                            aria-label={`Pilih ${emp.employeeName}`}
                            className="w-4 h-4 rounded border-slate-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                          />
                        </td>
                        <td className="py-3.5 px-2.5 font-mono text-[13px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {emp.employeeId}
                        </td>
                        <td className="py-3.5 px-2.5">
                          <div className="flex items-center gap-2.5">
                            {emp.photoUrl ? (
                              <img
                                src={emp.photoUrl}
                                alt=""
                                className="w-8 h-8 rounded-lg object-cover border border-[#E2E8F0] dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[13px] font-semibold flex items-center justify-center shrink-0">
                                {initials}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-medium text-[#0F172A] dark:text-white whitespace-nowrap">
                                {emp.employeeName}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="text-[13px] text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                                  {emp.jobTitle}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[13px] font-medium whitespace-nowrap ${contractBadgeClass(
                                    emp.employmentType
                                  )}`}
                                >
                                  {emp.employmentType}
                                </span>
                                {emp.employmentType !== 'Tetap' && emp.contractEndDate && (
                                  <span className="text-[13px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                    s/d {formatIndonesianDate(emp.contractEndDate)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td
                          className="py-3.5 px-2.5 text-slate-700 dark:text-slate-300 text-[13px] max-w-[150px] truncate"
                          title={emp.department}
                        >
                          {emp.department}
                        </td>
                        {visibleColumns.education && (
                          <td className="py-3.5 px-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap text-[13px]">
                            {EDUCATION_LABEL[emp.Education] ?? emp.Education}
                          </td>
                        )}
                        {visibleColumns.joiningDate && (
                          <td className="py-3.5 px-2.5 text-[13px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {formatIndonesianDate(emp.joiningDate)}
                          </td>
                        )}
                        <td className="py-3.5 px-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap text-[13px]">
                          {emp.City}
                        </td>
                        {visibleColumns.paymentTier && (
                          <td className="py-3.5 px-2.5 text-[13px] font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            Gol. {emp.PaymentTier}
                          </td>
                        )}
                        {visibleColumns.experience && (
                          <td className="py-3.5 px-2.5 text-right tabular-nums text-[13px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {emp.ExperienceInCurrentDomain} Thn
                          </td>
                        )}
                        <td className="py-3.5 px-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[13px] font-semibold ${workStatusBadgeClass(
                              emp.workStatus
                            )}`}
                          >
                            {emp.workStatus}
                          </span>
                        </td>
                        <td className="py-3.5 pl-2 pr-3.5 text-right whitespace-nowrap">
                          {renderRowMenu(emp)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-700/80">
              {pageItems.map((emp) => {
                const isSelected = selectedIds.includes(emp.id);
                return (
                  <div
                    key={emp.id}
                    title="Klik baris untuk membuka detail karyawan"
                    onClick={() => onSelectEmployeeDetail(emp)}
                    className="p-4 space-y-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleSelectRow(emp.id)}
                          aria-label={`Pilih ${emp.employeeName}`}
                          className="mt-1 w-4 h-4 rounded border-slate-300 text-[#4F46E5]"
                        />
                        <div className="text-left min-w-0">
                          <div className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                            {emp.employeeName}
                          </div>
                          <div className="text-[13px] text-slate-600 dark:text-slate-300 truncate">
                            <span className="font-mono">{emp.employeeId}</span> · {emp.jobTitle}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[13px] font-semibold ${workStatusBadgeClass(
                            emp.workStatus
                          )}`}
                        >
                          {emp.workStatus}
                        </span>
                        {renderRowMenu(emp)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-slate-600 dark:text-slate-300">
                      <span>{emp.department}</span>
                      <span>·</span>
                      <span>{emp.City}</span>
                      <span>·</span>
                      <span>
                        {emp.employmentType}
                        {emp.employmentType !== 'Tetap' && emp.contractEndDate
                          ? ` (s/d ${formatIndonesianDate(emp.contractEndDate)})`
                          : ''}
                      </span>
                      <span>·</span>
                      <span>Gabung {formatIndonesianDate(emp.joiningDate)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination & Page Size Footer */}
            <div className="px-4 py-3.5 border-t border-[#E2E8F0] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-3">
                <span className="tabular-nums">
                  Menampilkan {(safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, sorted.length)} dari {sorted.length} karyawan
                </span>
                <label className="inline-flex items-center gap-1.5">
                  <span>Baris:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    aria-label="Jumlah baris per halaman"
                    className="px-2 py-1 rounded border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 tabular-nums text-[13px]"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman sebelumnya"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>
                <span className="tabular-nums px-2 text-slate-700 dark:text-slate-300">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Halaman berikutnya"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Floating / Sticky Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="sticky bottom-4 z-20 mx-auto max-w-2xl bg-white dark:bg-[#151E2E] border border-indigo-200 dark:border-indigo-700 rounded-xl px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-[#0F172A] dark:text-white">
            {selectedIds.length} karyawan dipilih
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative" ref={bulkExportMenuRef}>
              <button
                type="button"
                disabled={exportBusy}
                onClick={() => setBulkExportMenuOpen((prev) => !prev)}
                aria-expanded={bulkExportMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[13px] font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Terpilih</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {bulkExportMenuOpen && (
                <div
                  role="menu"
                  className="absolute bottom-full left-0 sm:left-auto sm:right-0 mb-2 w-60 bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-40"
                >
                  {EXPORT_FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleExportRows(selectedEmployees, opt.id, 'terpilih')
                      }
                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                    >
                      <span className="text-[13px] font-medium text-[#0F172A] dark:text-slate-100">
                        {opt.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setBulkDeleteConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <EmployeeFormModal
        isOpen={formOpen}
        mode={formMode}
        initialData={editingEmployee}
        existingEmployees={employees}
        availableCities={uniqueCities}
        availableDepartments={uniqueDepartments}
        suggestedEmployeeId={suggestedEmployeeId}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
      />

      <CsvImportModal
        isOpen={csvOpen}
        existingEmployees={employees}
        onClose={() => setCsvOpen(false)}
        onImport={onImportCsvRecords}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Data Karyawan?"
        description={
          deleteTarget
            ? `Data karyawan ${deleteTarget.employeeName} (${deleteTarget.employeeId}) akan dihapus. Anda masih dapat menekan Urungkan pada notifikasi setelahnya.`
            : ''
        }
        confirmLabel="Hapus"
        busy={actionBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmDialog
        isOpen={bulkDeleteConfirmOpen}
        title={`Hapus ${selectedIds.length} Karyawan Terpilih?`}
        description="Seluruh data karyawan yang dicentang akan dihapus. Anda dapat menekan Urungkan pada notifikasi bila terjadi kesalahan."
        confirmLabel="Hapus Terpilih"
        busy={actionBusy}
        onCancel={() => setBulkDeleteConfirmOpen(false)}
        onConfirm={handleConfirmBulkDelete}
      />

      {openRowMenu &&
        createPortal(
          <div
            data-row-menu-portal
            role="menu"
            style={{ top: openRowMenu.top, left: openRowMenu.left }}
            onClick={(e) => e.stopPropagation()}
            className="fixed w-48 bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-50"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const targetEmp = openRowMenu.emp;
                setOpenRowMenu(null);
                onSelectEmployeeDetail(targetEmp);
              }}
              className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <Eye className="w-4 h-4 text-slate-400 dark:text-slate-300" />
              <span>Lihat Detail</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const targetEmp = openRowMenu.emp;
                setOpenRowMenu(null);
                handleOpenEdit(targetEmp);
              }}
              className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <Edit3 className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
              <span>Edit Data</span>
            </button>

            <div className="my-1 border-t border-[#E2E8F0] dark:border-slate-700" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const targetEmp = openRowMenu.emp;
                setOpenRowMenu(null);
                setDeleteTarget(targetEmp);
              }}
              className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Karyawan</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};
