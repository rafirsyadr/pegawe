import React from 'react';
import type { AgeGenderDistributionItem } from '../types/employee';

interface AgeGenderChartProps {
  data: AgeGenderDistributionItem[];
}

export const AgeGenderChart: React.FC<AgeGenderChartProps> = ({ data }) => {
  const nonEmptyData = data.filter((d) => d.total > 0);
  const totalMale = nonEmptyData.reduce((sum, d) => sum + d.male, 0);
  const totalFemale = nonEmptyData.reduce((sum, d) => sum + d.female, 0);
  const total = totalMale + totalFemale;

  if (total === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-[13px] text-slate-500 dark:text-slate-300">
        Belum ada data usia dan gender untuk ditampilkan.
      </div>
    );
  }

  const maxBracketTotal = Math.max(...nonEmptyData.map((d) => d.total), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-[13px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#4F46E5] inline-block" aria-hidden="true" />
            Laki-laki ({totalMale})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" aria-hidden="true" />
            Perempuan ({totalFemale})
          </span>
        </div>

        <span className="text-[13px] tabular-nums text-slate-600 dark:text-slate-300">
          Rasio {Math.round((totalMale / total) * 100)}% / {Math.round((totalFemale / total) * 100)}%
        </span>
      </div>

      <div className="space-y-4">
        {nonEmptyData.map((item) => {
          const totalWidthPct = Math.round((item.total / maxBracketTotal) * 100);
          const maleSharePct = item.total > 0 ? Math.round((item.male / item.total) * 100) : 0;
          const femaleSharePct = item.total > 0 ? 100 - maleSharePct : 0;

          return (
            <div key={item.bracket} className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {item.bracket}
                </span>
                <span className="tabular-nums text-slate-600 dark:text-slate-300">
                  {item.total} orang ({item.male}L · {item.female}P)
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full flex rounded-full overflow-hidden"
                  style={{ width: `${totalWidthPct}%` }}
                >
                  {item.male > 0 && (
                    <div
                      className="h-full bg-[#4F46E5]"
                      style={{ width: `${maleSharePct}%` }}
                      title={`Laki-laki: ${item.male}`}
                    />
                  )}
                  {item.female > 0 && (
                    <div
                      className="h-full bg-rose-500"
                      style={{ width: `${femaleSharePct}%` }}
                      title={`Perempuan: ${item.female}`}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
