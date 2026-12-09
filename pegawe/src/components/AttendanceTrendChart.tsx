import React, { useState } from 'react';
import type { AttendanceTrendItem } from '../types/employee';
import { formatIndonesianDate } from '../utils/employeeValidation';

interface AttendanceTrendChartProps {
  data: AttendanceTrendItem[];
  days: 7 | 30;
  onChangeDays: (days: 7 | 30) => void;
}

export const AttendanceTrendChart: React.FC<AttendanceTrendChartProps> = ({
  data,
  days,
  onChangeDays,
}) => {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const maxTotal = Math.max(...data.map((d) => d.total), 1);
  const chartHeight = 175;
  const chartTop = 16;
  const chartBottom = chartTop + chartHeight;
  const svgWidth = Math.max(520, data.length * (days === 7 ? 74 : 24));
  const plotWidth = svgWidth - 56;
  const slotWidth = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(26, Math.max(8, slotWidth * 0.62));

  const ticks = [0, Math.ceil(maxTotal * 0.5), maxTotal];
  const uniqueTicks = Array.from(new Set(ticks)).sort((a, b) => a - b);

  const activeItem = data.find((d) => d.date === hoveredDate) ?? data[data.length - 1] ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-[13px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" aria-hidden="true" />
            Hadir
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#4F46E5] inline-block" aria-hidden="true" />
            Terlambat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" aria-hidden="true" />
            Cuti / Izin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-400 dark:bg-slate-500 inline-block" aria-hidden="true" />
            Belum Absen
          </span>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[13px]">
          <button
            type="button"
            onClick={() => onChangeDays(7)}
            className={`px-2.5 py-1 rounded-md font-medium ${
              days === 7
                ? 'bg-white dark:bg-[#151E2E] text-[#0F172A] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            7 Hari
          </button>
          <button
            type="button"
            onClick={() => onChangeDays(30)}
            className={`px-2.5 py-1 rounded-md font-medium ${
              days === 30
                ? 'bg-white dark:bg-[#151E2E] text-[#0F172A] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            30 Hari
          </button>
        </div>
      </div>

      {activeItem && (
        <div className="text-[13px] tabular-nums text-slate-700 dark:text-slate-200 bg-[#F8FAFC] dark:bg-slate-800/60 px-3 py-1.5 rounded-lg inline-flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#0F172A] dark:text-white">
            {formatIndonesianDate(activeItem.date)}:
          </span>
          <span className="text-emerald-700 dark:text-emerald-400">{activeItem.present} Hadir</span>
          <span>·</span>
          <span className="text-[#4F46E5] dark:text-indigo-400">{activeItem.late} Terlambat</span>
          <span>·</span>
          <span className="text-amber-700 dark:text-amber-400">{activeItem.leave} Cuti</span>
          {activeItem.absent > 0 && (
            <>
              <span>·</span>
              <span className="text-rose-600 dark:text-rose-400">{activeItem.absent} Alpa</span>
            </>
          )}
          {activeItem.notCheckedIn > 0 && (
            <>
              <span>·</span>
              <span className="text-slate-600 dark:text-slate-300">
                {activeItem.notCheckedIn} Belum Absen
              </span>
            </>
          )}
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${chartBottom + 28}`}
          className="w-full h-52 min-w-[340px]"
          role="img"
          aria-label={`Grafik tren kehadiran ${days} hari terakhir`}
        >
          {uniqueTicks.map((tick) => {
            const y = chartBottom - (tick / maxTotal) * chartHeight;
            return (
              <g key={tick}>
                <line
                  x1={40}
                  x2={svgWidth - 12}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-700"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={34}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-300 text-[13px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {data.map((item, idx) => {
            const centerX = 44 + idx * slotWidth + slotWidth / 2;
            const x = centerX - barWidth / 2;
            const presentH = (item.present / maxTotal) * chartHeight;
            const lateH = (item.late / maxTotal) * chartHeight;
            const leaveH = (item.leave / maxTotal) * chartHeight;
            const pendingH = (item.notCheckedIn / maxTotal) * chartHeight;

            const presentY = chartBottom - presentH;
            const lateY = presentY - lateH;
            const leaveY = lateY - leaveH;
            const pendingY = leaveY - pendingH;

            const showLabel = days === 7 || idx % 5 === 0 || idx === data.length - 1;
            const isHovered = hoveredDate === item.date;

            return (
              <g
                key={item.date}
                onMouseEnter={() => setHoveredDate(item.date)}
                onMouseLeave={() => setHoveredDate(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <rect
                    x={x - 3}
                    y={chartTop}
                    width={barWidth + 6}
                    height={chartHeight}
                    rx={4}
                    className="fill-slate-100/80 dark:fill-slate-800/60"
                  />
                )}

                {item.present > 0 && (
                  <rect
                    x={x}
                    y={presentY}
                    width={barWidth}
                    height={Math.max(presentH, 2)}
                    className="fill-emerald-500"
                  />
                )}
                {item.late > 0 && (
                  <rect
                    x={x}
                    y={lateY}
                    width={barWidth}
                    height={Math.max(lateH, 2)}
                    className="fill-[#4F46E5]"
                  />
                )}
                {item.leave > 0 && (
                  <rect
                    x={x}
                    y={leaveY}
                    width={barWidth}
                    height={Math.max(leaveH, 2)}
                    className="fill-amber-500"
                  />
                )}
                {item.notCheckedIn > 0 && (
                  <rect
                    x={x}
                    y={pendingY}
                    width={barWidth}
                    height={Math.max(pendingH, 2)}
                    rx={2}
                    className="fill-slate-400 dark:fill-slate-500"
                  />
                )}

                {showLabel && (
                  <text
                    x={centerX}
                    y={chartBottom + 18}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-300 text-[13px]"
                  >
                    {item.displayDate}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
