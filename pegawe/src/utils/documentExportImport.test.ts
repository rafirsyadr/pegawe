import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import type { EmployeeRecord, MonthlyReportRow } from '../types/employee';
import {
  EXPORT_FORMAT_OPTIONS,
  TEMPLATE_FORMAT_OPTIONS,
  buildEmployeeExportMatrix,
  createDocxBytesFromTable,
  createPdfBytesFromTable,
  createSpreadsheetBytesFromAoA,
  parseEmployeeFile,
} from './documentExportImport';
import {
  getEmployeeTemplateMatrix,
  getKaggleSample30,
  normalizeFlexibleDate,
  parseEmployeeRows,
  parseKaggleCsv,
} from './kaggleData';

function toSampleEmployees(count = 4): EmployeeRecord[] {
  return getKaggleSample30(new Date('2026-12-07'))
    .slice(0, count)
    .map((item, idx) => ({
      ...item,
      id: `doc_${idx + 1}`,
    }));
}

test('export & template format options reflect rich workplace exports and spreadsheet-only templates', () => {
  assert.deepEqual(
    EXPORT_FORMAT_OPTIONS.map((o) => o.id),
    ['xlsx', 'pdf', 'docx', 'csv', 'ods', 'json']
  );
  assert.deepEqual(
    TEMPLATE_FORMAT_OPTIONS.map((o) => o.id),
    ['xlsx', 'csv']
  );
});

test('normalizeFlexibleDate parses ISO, slash DMY, Indonesian months, and Excel serial dates', () => {
  assert.equal(normalizeFlexibleDate('1996-05-15'), '1996-05-15');
  assert.equal(normalizeFlexibleDate('15/05/1996'), '1996-05-15');
  assert.equal(normalizeFlexibleDate('01-03-2022'), '2022-03-01');
  assert.equal(normalizeFlexibleDate('15 Mei 1996'), '1996-05-15');
  assert.equal(normalizeFlexibleDate('6 Des 2026'), '2026-12-06');
  assert.equal(normalizeFlexibleDate('2 Jan 2021'), '2021-01-02');
  assert.equal(normalizeFlexibleDate('44621'), '2022-03-01');
  assert.equal(normalizeFlexibleDate('bukan-tanggal'), null);
});

test('Excel (.xlsx) and OpenDocument (.ods) exports round-trip cleanly via parseEmployeeFile', async () => {
  const employees = toSampleEmployees(4);
  const { headers, rows } = buildEmployeeExportMatrix(employees);

  for (const bookType of ['xlsx', 'ods'] as const) {
    const bytes = createSpreadsheetBytesFromAoA(
      [{ name: 'Data Karyawan', data: [headers, ...rows] }],
      bookType
    );
    assert.ok(bytes.byteLength > 500, `Expected non-empty .${bookType} bytes`);

    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const mockFile = new File([arrayBuffer], `karyawan.${bookType}`);
    const parsedFile = await parseEmployeeFile(mockFile, 0);

    assert.deepEqual(parsedFile.sheetNames, ['Data Karyawan']);
    assert.equal(
      parsedFile.parseResult.errors.length,
      0,
      `Unexpected errors for .${bookType}: ${parsedFile.parseResult.errors.join('; ')}`
    );
    assert.equal(parsedFile.parseResult.records.length, 4);
    assert.equal(parsedFile.parseResult.records[0].employeeId, employees[0].employeeId);
    assert.equal(parsedFile.parseResult.records[0].employeeName, employees[0].employeeName);
    assert.equal(parsedFile.parseResult.records[1].Education, employees[1].Education);
    assert.equal(parsedFile.parseResult.records[1].PaymentTier, employees[1].PaymentTier);
  }
});

test('Word (.docx) export generates valid docx archive for workplace reporting', async () => {
  const matrix = getEmployeeTemplateMatrix();
  const [headers, ...rows] = matrix;

  const docxBytes = await createDocxBytesFromTable({
    title: 'Pegawe — Data Karyawan',
    subtitle: 'Uji ekspor dokumen Word',
    headers,
    rows,
  });

  assert.ok(docxBytes.byteLength > 1000, 'Expected valid .docx ZIP archive');
  assert.equal(String.fromCharCode(docxBytes[0], docxBytes[1]), 'PK');
});

test('PDF export generates valid %PDF- bytes for employees and monthly reports', () => {
  const employees = toSampleEmployees(3);
  const { headers, rows } = buildEmployeeExportMatrix(employees);

  const empPdf = createPdfBytesFromTable({
    title: 'Pegawe — Data Karyawan',
    subtitle: 'Total 3 karyawan',
    headers,
    rows,
  });

  const magic = new TextDecoder().decode(empPdf.slice(0, 5));
  assert.equal(magic, '%PDF-');
  assert.ok(empPdf.byteLength > 1500);

  const reportRows: MonthlyReportRow[] = employees.map((emp) => ({
    employee: emp,
    workingDays: 20,
    hadir: 18,
    terlambat: 1,
    sakit: 1,
    izin: 0,
    cuti: 0,
    alpa: 0,
    belumAbsen: 0,
    attendanceRate: 95,
  }));

  const reportPdf = createPdfBytesFromTable({
    title: 'Pegawe — Laporan Kehadiran',
    subtitle: 'Desember 2026',
    headers: ['ID', 'Nama', 'Hadir', '% Hadir'],
    rows: reportRows.map((r) => [r.employee.employeeId, r.employee.employeeName, r.hadir, `${r.attendanceRate}%`]),
  });
  assert.equal(new TextDecoder().decode(reportPdf.slice(0, 5)), '%PDF-');
});

test('CSV & TSV tabular imports parse cleanly while non-spreadsheet formats (PDF/DOCX/JSON) are rejected on import', async () => {
  const tsv = [
    'employeeId\temployeeName\tEducation\tCity\tPaymentTier\tbirthDate\tjoiningDate\tGender',
    'EMP-301\tRizky Pratama\tS1\tSurabaya\t2\t1995-08-17\t2022-05-02\tL',
  ].join('\n');
  const parsedTsv = parseKaggleCsv(tsv);
  assert.equal(parsedTsv.errors.length, 0);
  assert.equal(parsedTsv.records[0].Gender, 'Male');
  assert.equal(parsedTsv.records[0].City, 'Surabaya');

  for (const ext of ['pdf', 'docx', 'json']) {
    const file = new File(['dummy'], `dokumen.${ext}`);
    await assert.rejects(
      () => parseEmployeeFile(file),
      /tidak didukung untuk impor/i
    );
  }
});

test('XLSX multi-sheet workbook preserves sheet list for sheet selection', async () => {
  const matrix = getEmployeeTemplateMatrix();
  const bytes = createSpreadsheetBytesFromAoA([
    { name: 'Cabang Jakarta', data: matrix },
    { name: 'Cabang Bandung', data: matrix },
  ]);
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  assert.deepEqual(workbook.SheetNames, ['Cabang Jakarta', 'Cabang Bandung']);

  const parsedFile = await parseEmployeeFile(new File([arrayBuffer], 'multi.xlsx'));
  assert.deepEqual(parsedFile.sheetNames, ['Cabang Jakarta', 'Cabang Bandung']);
  assert.equal(parsedFile.activeSheet, 'Cabang Jakarta');
  assert.equal(parsedFile.parseResult.records.length, 2);
});
