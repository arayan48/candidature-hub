import React from 'react';
import { type AnalyticsData, CATEGORY_LABELS } from '../types';
import { categoryClass, PageHeader } from '../components/ui';

export const StatsPage: React.FC<{ analytics: AnalyticsData | null }> = ({ analytics }) => {
  if (!analytics) return null;

  const maxWeek = Math.max(1, ...analytics.weeklyActivity.map((w) => w.count), analytics.weeklyGoal);
  const funnel = [
    { label: 'Envoyées', value: analytics.sent, pct: 100 },
    {
      label: 'Réponses',
      value: analytics.responded,
      pct: analytics.sent > 0 ? Math.round((analytics.responded / analytics.sent) * 100) : 0,
    },
    {
      label: 'Entretiens',
      value: analytics.interviewsCount + analytics.byStatus.positif,
      pct: analytics.interviewRate,
    },
    {
      label: 'Offres positives',
      value: analytics.byStatus.positif,
      pct: analytics.sent > 0 ? Math.round((analytics.byStatus.positif / analytics.sent) * 100) : 0,
    },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader title="Statistiques" />

      <div className="p-6 space-y-6 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-4">
              Entonnoir de conversion
            </h2>
            <div className="space-y-3">
              {funnel.map((step) => (
                <div key={step.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-700 dark:text-zinc-300">{step.label}</span>
                    <span className="font-mono tabular-nums text-zinc-500">
                      {step.value} ({step.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 overflow-hidden dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                      style={{ width: `${step.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div>
                <div className="text-[11px] text-zinc-500">ATS moyen (positifs)</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {analytics.avgAtsPositive !== null ? `${analytics.avgAtsPositive}/100` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-500">ATS moyen (refus)</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {analytics.avgAtsNegative !== null ? `${analytics.avgAtsNegative}/100` : '—'}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-4">
              Activité (8 dernières semaines)
            </h2>
            <div className="grid grid-cols-8 gap-2 items-end h-44 pt-2">
              {analytics.weeklyActivity.map((w) => {
                const h = Math.round((w.count / maxWeek) * 100);
                return (
                  <div key={w.start} className="flex flex-col items-center gap-1.5 h-full">
                    <span className="font-mono text-[11px] tabular-nums text-zinc-500">{w.count}</span>
                    <div className="flex-1 w-full max-w-8 flex items-end rounded bg-zinc-100 overflow-hidden dark:bg-zinc-800">
                      <div
                        className="w-full rounded-t bg-blue-600 dark:bg-blue-500"
                        style={{ height: `${Math.max(4, h)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-zinc-400">{w.label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <section className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          <div className="border-b border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
            Performance par CV
          </div>
          {analytics.cvPerformance.length === 0 ? (
            <div className="p-4 text-xs text-zinc-500">Aucun CV enregistré.</div>
          ) : (
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <th className="px-4 py-2.5">CV</th>
                  <th className="px-4 py-2.5">Catégorie</th>
                  <th className="px-4 py-2.5">Envois</th>
                  <th className="px-4 py-2.5">Entretiens / Offres</th>
                  <th className="px-4 py-2.5">Conversion</th>
                  <th className="px-4 py-2.5">ATS moyen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {analytics.cvPerformance.map((cv) => (
                  <tr key={cv.id}>
                    <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">{cv.name}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded px-2 py-0.5 text-xs font-medium ${categoryClass(cv.category)}`}>
                        {CATEGORY_LABELS[cv.category]}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{cv.sent}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{cv.interviewsOrOffers}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{cv.conversionRate}%</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      {cv.avgAts !== null ? `${cv.avgAts}/100` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
};
