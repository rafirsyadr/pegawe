import React, { useState } from 'react';
import type { EducationBreakdownItem, PaymentTierBreakdownItem } from '../types/employee';

interface EducationTierChartProps {
  educationData: EducationBreakdownItem[];
  tierData: PaymentTierBreakdownItem[];
  totalEmployees: number;
}

const EDUCATION_DISPLAY: Record<string, { label: string; stroke: string; dot: string }> = {
  Bachelors: { label: 'Sarjana (S1)', stroke: '#4F46E5', dot: 'bg-[#4F46E5]' },
  Masters: { label: 'Magister (S2)', stroke: '#10B981', dot: 'bg-emerald-500' },
  PHD: { label: 'Doktor (S3)', stroke: '#F59E0B', dot: 'bg-amber-500' },
};

export const EducationTierChart: React.FC<EducationTierChartProps> = ({
  educationData,
  tierData,
  totalEmployees,
}) => {
  const [hoveredEdu, setHoveredEdu] = useState<string | null>(null);

  if (totalEmployees === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-[13px] text-slate-500 dark:text-slate-300">
        Belum ada data pendidikan dan golongan untuk ditampilkan.
      </div>
    );
  }

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  const segments = educationData.map((item) => {
    const ratio = totalEmployees > 0 ? item.count / totalEmployees : 0;
    const dashLength = ratio * circumference;
    const meta = EDUCATION_DISPLAY[item.education];
    const segment = {
      ...item,
      displayLabel: meta?.label ?? item.education,
      dashLength,
      dashOffset: -cumulativeOffset,
      color: meta?.stroke ?? '#64748B',
      dotClass: meta?.dot ?? 'bg-slate-500',
    };
    cumulativeOffset += dashLength;
    return segment;
  });

  const focusedSegment = segments.find((s) => s.education === hoveredEdu) ?? null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start pt-1">
      {/* Donut Chart: Pendidikan */}
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-36 h-36 shrink-0">
          <svg
            viewBox="0 0 160 160"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="Komposisi tingkat pendidikan karyawan"
          >
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              strokeWidth="18"
              className="stroke-slate-100 dark:stroke-slate-700/80"
            />
            {segments.map((seg) =>
              seg.count > 0 ? (
                <circle
                  key={seg.education}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredEdu === seg.education ? 22 : 18}
                  strokeDasharray={`${seg.dashLength} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredEdu(seg.education)}
                  onMouseLeave={() => setHoveredEdu(null)}
                />
              ) : null
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
            <span className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
              {focusedSegment ? focusedSegment.count : totalEmployees}
            </span>
            <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-[96px]">
              {focusedSegment ? focusedSegment.displayLabel : 'Karyawan'}
            </span>
          </div>
        </div>

        <div className="w-full space-y-1.5">
          <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
            Pendidikan
          </p>
          {segments.map((seg) => (
            <div
              key={seg.education}
              onMouseEnter={() => setHoveredEdu(seg.education)}
              onMouseLeave={() => setHoveredEdu(null)}
              className="flex items-center justify-between gap-2 text-[13px] py-1 px-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-default"
            >
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <span className={`w-2.5 h-2.5 rounded-sm ${seg.dotClass} shrink-0`} aria-hidden="true" />
                <span>{seg.displayLabel}</span>
              </span>
              <span className="tabular-nums font-semibold text-[#0F172A] dark:text-white whitespace-nowrap">
                {seg.count} ({seg.percentage}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Horizontal Bars: Golongan */}
      <div className="space-y-4 md:border-l md:border-[#E2E8F0] dark:md:border-slate-700 md:pl-6">
        <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
          Golongan Gaji
        </p>
        {tierData.map((item) => {
          const barColor =
            item.tier === 1
              ? 'bg-emerald-500'
              : item.tier === 2
                ? 'bg-[#4F46E5]'
                : 'bg-slate-700 dark:bg-slate-400';

          return (
            <div key={item.tier} className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Golongan {item.tier}
                </span>
                <span className="tabular-nums text-[#0F172A] dark:text-white font-semibold whitespace-nowrap">
                  {item.count} karyawan ({item.percentage}%)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
