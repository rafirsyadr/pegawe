import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { EmployeeRecord, MonthlyReportRow } from '../types/employee';
import { formatIndonesianDate, formatIndonesianMonthYear, getTodayIsoDate } from './employeeValidation';
import {
  exportEmployeesToCsv,
  exportMonthlyReportToCsv,
  getEmployeeTemplateMatrix,
  parseEmployeeRows,
  parseKaggleCsv,
  type CsvParseResult,
} from './kaggleData';

export type ExportFormat = 'xlsx' | 'pdf' | 'docx' | 'csv' | 'ods' | 'json';
export type TemplateFormat = 'xlsx' | 'csv';

export interface FormatOptionMeta {
  id: ExportFormat;
  label: string;
  ext: string;
  subtitle: string;
}

export const EXPORT_FORMAT_OPTIONS: FormatOptionMeta[] = [
  { id: 'xlsx', label: 'Excel (.xlsx)', ext: '.xlsx', subtitle: 'Spreadsheet Microsoft Excel' },
  { id: 'pdf', label: 'PDF (.pdf)', ext: '.pdf', subtitle: 'Dokumen siap cetak & arsip' },
  { id: 'docx', label: 'Word (.docx)', ext: '.docx', subtitle: 'Dokumen Microsoft Word' },
  { id: 'csv', label: 'CSV (.csv)', ext: '.csv', subtitle: 'Teks dipisah titik koma (UTF-8)' },
  { id: 'ods', label: 'OpenDocument (.ods)', ext: '.ods', subtitle: 'LibreOffice Calc / Google Sheets' },
  { id: 'json', label: 'JSON (.json)', ext: '.json', subtitle: 'Data terstruktur HRIS / IT' },
];

export const TEMPLATE_FORMAT_OPTIONS: Array<{
  id: TemplateFormat;
  label: string;
  subtitle: string;
}> = [
  { id: 'xlsx', label: 'Template Excel (.xlsx)', subtitle: 'Paling umum di HRD' },
  { id: 'csv', label: 'Template CSV (.csv)', subtitle: 'Ringan & universal' },
];

export interface ParsedWorkplaceFile {
  fileName: string;
  detectedFormat: string;
  sheetNames: string[];
  activeSheet: string;
  parseResult: CsvParseResult;
  rawMatrixBySheet?: Record<string, string[][]>;
}

function toBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function educationLabel(edu: EmployeeRecord['Education']): string {
  if (edu === 'Bachelors') return 'Sarjana (S1)';
  if (edu === 'Masters') return 'Magister (S2)';
  return 'Doktor (S3)';
}

function genderLabel(gender: EmployeeRecord['Gender']): string {
  return gender === 'Female' ? 'Perempuan' : 'Laki-laki';
}

export function buildEmployeeExportMatrix(employees: EmployeeRecord[]): {
  headers: string[];
  rows: Array<Array<string | number>>;
} {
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
    educationLabel(emp.Education),
    emp.birthDate,
    emp.Age,
    genderLabel(emp.Gender),
    emp.joiningDate,
    emp.City,
    `Golongan ${emp.PaymentTier}`,
    emp.ExperienceInCurrentDomain,
  ]);

  return { headers, rows };
}

export function buildReportExportMatrix(
  rows: MonthlyReportRow[],
  monthIso: string
): {
  periodTitle: string;
  headers: string[];
  body: Array<Array<string | number>>;
} {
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

  return { periodTitle, headers, body };
}

function buildAutoColWidths(
  headers: string[],
  rows: Array<Array<string | number>>
): Array<{ wch: number }> {
  return headers.map((h, colIdx) => {
    let maxLen = h.length;
    for (const row of rows) {
      const len = String(row[colIdx] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 10), 40) };
  });
}

export function createSpreadsheetBytesFromAoA(
  sheets: Array<{ name: string; data: Array<Array<string | number>> }>,
  bookType: 'xlsx' | 'ods' = 'xlsx'
): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(sheet.data);
    if (sheet.data.length > 0) {
      const headers = sheet.data[0].map((c) => String(c ?? ''));
      const body = sheet.data.slice(1);
      ws['!cols'] = buildAutoColWidths(headers, body);
    }
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  const buffer = XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer;
  return new Uint8Array(buffer);
}

export function createXlsxBytesFromAoA(
  sheets: Array<{ name: string; data: Array<Array<string | number>> }>
): Uint8Array {
  return createSpreadsheetBytesFromAoA(sheets, 'xlsx');
}

export async function createDocxBytesFromTable(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}): Promise<Uint8Array> {
  const { title, subtitle, headers, rows } = params;

  const cellBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'CBD5E1',
  };

  const tableHeaderRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map(
      (head) =>
        new TableCell({
          shading: {
            type: ShadingType.CLEAR,
            color: 'auto',
            fill: '4F46E5',
          },
          margins: { top: 80, bottom: 80, left: 90, right: 90 },
          borders: {
            top: cellBorder,
            bottom: cellBorder,
            left: cellBorder,
            right: cellBorder,
          },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: head,
                  bold: true,
                  size: 16,
                  color: 'FFFFFF',
                  font: 'Calibri',
                }),
              ],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (row, rowIdx) =>
      new TableRow({
        cantSplit: true,
        children: headers.map(
          (_, colIdx) =>
            new TableCell({
              shading:
                rowIdx % 2 === 1
                  ? {
                      type: ShadingType.CLEAR,
                      color: 'auto',
                      fill: 'F8FAFC',
                    }
                  : undefined,
              margins: { top: 70, bottom: 70, left: 90, right: 90 },
              borders: {
                top: cellBorder,
                bottom: cellBorder,
                left: cellBorder,
                right: cellBorder,
              },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: String(row[colIdx] ?? ''),
                      size: 16,
                      color: '0F172A',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            })
        ),
      })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
              width: 11906,
              height: 16838,
            },
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720,
            },
          },
        },
        children: [
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: title,
                bold: true,
                size: 28,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: subtitle,
                size: 18,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [tableHeaderRow, ...bodyRows],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 180 },
            children: [
              new TextRun({
                text: `Dibuat oleh Pegawe · ${formatIndonesianDate(getTodayIsoDate())}`,
                size: 16,
                color: '64748B',
                font: 'Calibri',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toArrayBuffer(doc);
  return new Uint8Array(buffer);
}

export function createPdfBytesFromTable(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  fontSize?: number;
}): Uint8Array {
  const { title, subtitle, headers, rows, fontSize = 7.5 } = params;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 28, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 28, 50);

  autoTable(doc, {
    startY: 64,
    margin: { top: 64, right: 24, bottom: 34, left: 24 },
    head: [headers],
    body: rows.map((row) => row.map((cell) => String(cell ?? ''))),
    theme: 'grid',
    styles: {
      fontSize,
      cellPadding: 4,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Pegawe · ${formatIndonesianDate(getTodayIsoDate())}`,
        24,
        pageHeight - 14
      );
      doc.text(
        `Halaman ${data.pageNumber} dari ${pageCount}`,
        pageWidth - 24,
        pageHeight - 14,
        { align: 'right' }
      );
    },
  });

  const buffer = doc.output('arraybuffer');
  return new Uint8Array(buffer);
}

export async function exportEmployeesByFormat(
  employees: EmployeeRecord[],
  format: ExportFormat,
  suffix = 'semua'
): Promise<string> {
  const dateStamp = getTodayIsoDate();
  const baseName = `data-karyawan-pegawe-${suffix}-${dateStamp}`;

  if (format === 'csv') {
    const csv = exportEmployeesToCsv(employees);
    const filename = `${baseName}.csv`;
    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
    return filename;
  }

  if (format === 'json') {
    const filename = `${baseName}.json`;
    const payload = employees.map(({ id: _id, ...rest }) => rest);
    const jsonText = JSON.stringify(payload, null, 2);
    triggerBrowserDownload(
      new Blob([jsonText], { type: 'application/json;charset=utf-8;' }),
      filename
    );
    return filename;
  }

  const { headers, rows } = buildEmployeeExportMatrix(employees);

  if (format === 'xlsx' || format === 'ods') {
    const filename = `${baseName}.${format}`;
    const bytes = createSpreadsheetBytesFromAoA(
      [{ name: 'Data Karyawan', data: [headers, ...rows] }],
      format
    );
    const mime =
      format === 'ods'
        ? 'application/vnd.oasis.opendocument.spreadsheet'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    triggerBrowserDownload(toBlob(bytes, mime), filename);
    return filename;
  }

  if (format === 'docx') {
    const filename = `${baseName}.docx`;
    const docHeaders = [
      'ID Karyawan',
      'Nama Lengkap',
      'Email',
      'Nomor HP',
      'Departemen',
      'Jabatan',
      'Cabang',
      'Pendidikan',
      'Tanggal Lahir',
      'Jenis Kelamin',
      'Tanggal Bergabung',
      'Golongan',
      'Status Kerja',
      'Status Kontrak',
    ];
    const docRows = employees.map((emp) => [
      emp.employeeId,
      emp.employeeName,
      emp.email,
      emp.phone,
      emp.department,
      emp.jobTitle,
      emp.City,
      educationLabel(emp.Education),
      emp.birthDate,
      genderLabel(emp.Gender),
      emp.joiningDate,
      `Golongan ${emp.PaymentTier}`,
      emp.workStatus,
      emp.employmentType,
    ]);

    const bytes = await createDocxBytesFromTable({
      title: 'Pegawe — Data Karyawan',
      subtitle: `Total ${employees.length} karyawan · Diekspor pada ${formatIndonesianDate(dateStamp)}`,
      headers: docHeaders,
      rows: docRows,
    });
    triggerBrowserDownload(
      toBlob(
        bytes,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ),
      filename
    );
    return filename;
  }

  // pdf
  const filename = `${baseName}.pdf`;
  const pdfHeaders = [
    'ID Karyawan',
    'Nama Lengkap',
    'Email',
    'Nomor HP',
    'Departemen',
    'Jabatan',
    'Cabang',
    'Pendidikan',
    'Tanggal Lahir',
    'Jenis Kelamin',
    'Tanggal Bergabung',
    'Golongan',
    'Status Kerja',
    'Status Kontrak',
  ];
  const pdfRows = employees.map((emp) => [
    emp.employeeId,
    emp.employeeName,
    emp.email,
    emp.phone,
    emp.department,
    emp.jobTitle,
    emp.City,
    educationLabel(emp.Education),
    emp.birthDate,
    genderLabel(emp.Gender),
    emp.joiningDate,
    `Golongan ${emp.PaymentTier}`,
    emp.workStatus,
    emp.employmentType,
  ]);

  const bytes = createPdfBytesFromTable({
    title: 'Pegawe — Data Karyawan',
    subtitle: `Total ${employees.length} karyawan · Diekspor pada ${formatIndonesianDate(dateStamp)}`,
    headers: pdfHeaders,
    rows: pdfRows,
    fontSize: 7,
  });
  triggerBrowserDownload(toBlob(bytes, 'application/pdf'), filename);
  return filename;
}

export async function exportMonthlyReportByFormat(params: {
  rows: MonthlyReportRow[];
  monthIso: string;
  cityFilter: string;
  departmentFilter: string;
  totals: {
    hadir: number;
    terlambat: number;
    sakit: number;
    izin: number;
    cuti: number;
    alpa: number;
    avgRate: number;
  };
  format: ExportFormat;
}): Promise<string> {
  const { rows, monthIso, cityFilter, departmentFilter, totals, format } = params;
  const baseName = `laporan-kehadiran-pegawe-${monthIso}`;
  const periodTitle = formatIndonesianMonthYear(monthIso);
  const filterMeta = `Periode: ${periodTitle} · Cabang: ${
    cityFilter === 'all' ? 'Semua' : cityFilter
  } · Departemen: ${departmentFilter === 'all' ? 'Semua' : departmentFilter} · Rata-rata Hadir: ${
    totals.avgRate
  }%`;

  if (format === 'csv') {
    const csv = exportMonthlyReportToCsv(rows, monthIso);
    const filename = `${baseName}.csv`;
    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
    return filename;
  }

  if (format === 'json') {
    const filename = `${baseName}.json`;
    const payload = {
      app: 'Pegawe',
      periode: periodTitle,
      monthIso,
      filter: {
        cabang: cityFilter === 'all' ? 'Semua' : cityFilter,
        departemen: departmentFilter === 'all' ? 'Semua' : departmentFilter,
      },
      ringkasan: totals,
      data: rows.map((row) => ({
        employeeId: row.employee.employeeId,
        employeeName: row.employee.employeeName,
        cabang: row.employee.City,
        departemen: row.employee.department,
        hariKerja: row.workingDays,
        hadir: row.hadir,
        terlambat: row.terlambat,
        sakit: row.sakit,
        izin: row.izin,
        cuti: row.cuti,
        alpa: row.alpa,
        persentaseKehadiran: row.attendanceRate,
      })),
    };
    triggerBrowserDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' }),
      filename
    );
    return filename;
  }

  const { headers, body } = buildReportExportMatrix(rows, monthIso);

  if (format === 'xlsx' || format === 'ods') {
    const filename = `${baseName}.${format}`;
    const summarySheet: Array<Array<string | number>> = [
      ['Laporan Kehadiran Bulanan — Pegawe'],
      ['Periode', periodTitle],
      ['Cabang', cityFilter === 'all' ? 'Semua' : cityFilter],
      ['Departemen', departmentFilter === 'all' ? 'Semua' : departmentFilter],
      ['Total Karyawan', rows.length],
      ['Total Hadir', totals.hadir],
      ['Total Terlambat', totals.terlambat],
      ['Total Sakit', totals.sakit],
      ['Total Izin', totals.izin],
      ['Total Cuti', totals.cuti],
      ['Total Alpa', totals.alpa],
      ['Rata-rata Kehadiran', `${totals.avgRate}%`],
    ];
    const bytes = createSpreadsheetBytesFromAoA(
      [
        { name: 'Laporan Kehadiran', data: [headers, ...body] },
        { name: 'Ringkasan', data: summarySheet },
      ],
      format
    );
    const mime =
      format === 'ods'
        ? 'application/vnd.oasis.opendocument.spreadsheet'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    triggerBrowserDownload(toBlob(bytes, mime), filename);
    return filename;
  }

  if (format === 'docx') {
    const filename = `${baseName}.docx`;
    const bytes = await createDocxBytesFromTable({
      title: `Pegawe — Laporan Kehadiran (${periodTitle})`,
      subtitle: filterMeta,
      headers,
      rows: body,
    });
    triggerBrowserDownload(
      toBlob(
        bytes,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ),
      filename
    );
    return filename;
  }

  // pdf
  const filename = `${baseName}.pdf`;
  const bytes = createPdfBytesFromTable({
    title: `Pegawe — Laporan Kehadiran (${periodTitle})`,
    subtitle: filterMeta,
    headers,
    rows: body,
    fontSize: 8,
  });
  triggerBrowserDownload(toBlob(bytes, 'application/pdf'), filename);
  return filename;
}

export async function downloadEmployeeTemplate(format: TemplateFormat): Promise<string> {
  const matrix = getEmployeeTemplateMatrix();

  if (format === 'csv') {
    const filename = 'template-karyawan-pegawe.csv';
    const csv = '\uFEFF' + matrix.map((r) => r.join(',')).join('\n');
    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
    return filename;
  }

  const filename = 'template-karyawan-pegawe.xlsx';
  const bytes = createSpreadsheetBytesFromAoA([{ name: 'Data Karyawan', data: matrix }], 'xlsx');
  triggerBrowserDownload(
    toBlob(bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
    filename
  );
  return filename;
}

export async function parseEmployeeFile(
  file: File,
  startEmployeeIndex = 0
): Promise<ParsedWorkplaceFile> {
  const lowerName = file.name.toLowerCase();
  const ext = lowerName.includes('.') ? lowerName.slice(lowerName.lastIndexOf('.')) : '';

  if (ext === '.csv' || ext === '.tsv' || ext === '.txt') {
    const text = await file.text();
    const parseResult = parseKaggleCsv(text, null, startEmployeeIndex);
    return {
      fileName: file.name,
      detectedFormat: ext === '.tsv' ? 'TSV' : ext === '.txt' ? 'TXT' : 'CSV',
      sheetNames: [],
      activeSheet: '',
      parseResult,
    };
  }

  if (ext === '.xlsx' || ext === '.xls' || ext === '.xlsm' || ext === '.ods') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
    const sheetNames = workbook.SheetNames;
    if (sheetNames.length === 0) {
      throw new Error('File spreadsheet tidak memiliki sheet yang dapat dibaca.');
    }
    const rawMatrixBySheet: Record<string, string[][]> = {};
    for (const sheetName of sheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        raw: false,
        defval: '',
      });
      rawMatrixBySheet[sheetName] = matrix.map((row) =>
        (Array.isArray(row) ? row : []).map((cell) => String(cell ?? '').trim())
      );
    }

    const activeSheet = sheetNames[0];
    const parseResult = parseEmployeeRows(
      rawMatrixBySheet[activeSheet] ?? [],
      null,
      startEmployeeIndex
    );

    return {
      fileName: file.name,
      detectedFormat: ext === '.ods' ? 'OpenDocument (.ods)' : `Excel (${ext})`,
      sheetNames,
      activeSheet,
      parseResult,
      rawMatrixBySheet,
    };
  }

  throw new Error(
    `Format file "${ext || file.name}" tidak didukung untuk impor. Gunakan format spreadsheet/tabular yang terstruktur (CSV, XLSX, XLS, XLSM, ODS, atau TSV). Untuk arsip PDF & Word tersedia pada menu Ekspor.`
  );
}
