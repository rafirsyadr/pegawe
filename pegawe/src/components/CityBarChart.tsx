import React, { useState } from 'react';
import type { CityDistributionItem } from '../types/employee';

interface CityBarChartProps {
  data: CityDistributionItem[];
}

export const CityBarChart: React.FC<CityBarChartProps> = ({ data }) => {
  const [hoveredCity, setHoveredCity] = useState<string | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-[13px] text-slate-500 dark:text-slate-300">
        Belum ada data cabang untuk ditampilkan.
      </div>
    );
  }

  const maxVal = Math.max(
    ...data.map((d) => Math.max(d.present, d.late, d.leave, d.notCheckedIn)),
    1
  );
  const chartHeight = 200;
  const chartTop = 20;
  const chartBottom = chartTop + chartHeight;
  const svgWidth = Math.max(480, data.length * 108);
  const groupWidth = (svgWidth - 64) / data.length;
  const barWidth = Math.min(18, Math.max(10, groupWidth * 0.18));
  const barGap = 3;

  const ticks = [
    0,
    Math.ceil(maxVal * 0.25),
    Math.ceil(maxVal * 0.5),
    Math.ceil(maxVal * 0.75),
    maxVal,
  ];
  const uniqueTicks = Array.from(new Set(ticks)).sort((a, b) => a - b);

  const activeItem = data.find((d) => d.city === hoveredCity) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 min-h-[22px]">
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
            Cuti / Izin / Sakit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-400 dark:bg-slate-500 inline-block" aria-hidden="true" />
            Belum Absen
          </span>
        </div>

        {activeItem && (
          <div className="text-[13px] tabular-nums text-slate-700 dark:text-slate-200">
            <span className="font-semibold">{activeItem.city}:</span> {activeItem.present} Hadir ·{' '}
            {activeItem.late} Terlambat · {activeItem.leave} Cuti/Izin · {activeItem.notCheckedIn} Belum Absen
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${chartBottom + 36}`}
          className="w-full h-56 min-w-[340px]"
          role="img"
          aria-label="Grafik sebaran karyawan per cabang"
        >
          {uniqueTicks.map((tick) => {
            const y = chartBottom - (tick / maxVal) * chartHeight;
            return (
              <g key={tick}>
                <line
                  x1={44}
                  x2={svgWidth - 16}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-700"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={36}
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
            const centerX = 48 + idx * groupWidth + groupWidth / 2;
            const totalBarsWidth = barWidth * 4 + barGap * 3;
            const startX = centerX - totalBarsWidth / 2;

            const presentH = (item.present / maxVal) * chartHeight;
            const lateH = (item.late / maxVal) * chartHeight;
            const leaveH = (item.leave / maxVal) * chartHeight;
            const pendingH = (item.notCheckedIn / maxVal) * chartHeight;

            const presentY = chartBottom - presentH;
            const lateY = chartBottom - lateH;
            const leaveY = chartBottom - leaveH;
            const pendingY = chartBottom - pendingH;

            const isHovered = hoveredCity === item.city;

            return (
              <g
                key={item.city}
                onMouseEnter={() => setHoveredCity(item.city)}
                onMouseLeave={() => setHoveredCity(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <rect
                    x={startX - 8}
                    y={chartTop - 4}
                    width={totalBarsWidth + 16}
                    height={chartHeight + 10}
                    rx={6}
                    className="fill-slate-100/80 dark:fill-slate-800/60"
                  />
                )}

                <rect
                  x={startX}
                  y={presentY}
                  width={barWidth}
                  height={Math.max(presentH, item.present > 0 ? 3 : 0)}
                  rx={3}
                  className="fill-emerald-500 hover:fill-emerald-400"
                />
                {item.present > 0 && (
                  <text
                    x={startX + barWidth / 2}
                    y={Math.max(presentY - 5, 13)}
                    textAnchor="middle"
                    className="fill-slate-700 dark:fill-slate-300 text-[13px] font-semibold"
                  >
                    {item.present}
                  </text>
                )}

                <rect
                  x={startX + barWidth + barGap}
                  y={lateY}
                  width={barWidth}
                  height={Math.max(lateH, item.late > 0 ? 3 : 0)}
                  rx={3}
                  className="fill-[#4F46E5] hover:fill-indigo-400"
                />
                {item.late > 0 && (
                  <text
                    x={startX + barWidth + barGap + barWidth / 2}
                    y={Math.max(lateY - 5, 13)}
                    textAnchor="middle"
                    className="fill-slate-700 dark:fill-slate-300 text-[13px] font-semibold"
                  >
                    {item.late}
                  </text>
                )}

                <rect
                  x={startX + (barWidth + barGap) * 2}
                  y={leaveY}
                  width={barWidth}
                  height={Math.max(leaveH, item.leave > 0 ? 3 : 0)}
                  rx={3}
                  className="fill-amber-500 hover:fill-amber-400"
                />
                {item.leave > 0 && (
                  <text
                    x={startX + (barWidth + barGap) * 2 + barWidth / 2}
                    y={Math.max(leaveY - 5, 13)}
                    textAnchor="middle"
                    className="fill-slate-700 dark:fill-slate-300 text-[13px] font-semibold"
                  >
                    {item.leave}
                  </text>
                )}

                <rect
                  x={startX + (barWidth + barGap) * 3}
                  y={pendingY}
                  width={barWidth}
                  height={Math.max(pendingH, item.notCheckedIn > 0 ? 3 : 0)}
                  rx={3}
                  className="fill-slate-400 dark:fill-slate-500"
                />
                {item.notCheckedIn > 0 && (
                  <text
                    x={startX + (barWidth + barGap) * 3 + barWidth / 2}
                    y={Math.max(pendingY - 5, 13)}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-300 text-[13px] font-semibold"
                  >
                    {item.notCheckedIn}
                  </text>
                )}

                <text
                  x={centerX}
                  y={chartBottom + 22}
                  textAnchor="middle"
                  className="fill-slate-700 dark:fill-slate-300 text-[13px] font-medium"
                >
                  {item.city.length > 13 ? `${item.city.slice(0, 12)}…` : item.city}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
