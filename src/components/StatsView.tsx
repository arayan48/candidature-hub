import React from 'react';
import { type AnalyticsData, CATEGORY_LABELS } from '../types';

interface StatsViewProps {
  analytics: AnalyticsData | null;
}

export const StatsView: React.FC<StatsViewProps> = ({ analytics }) => {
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
    <div className="hub-container">
      <div className="page-head">
        <h2 className="page-title">Statistiques</h2>
      </div>

      <div className="mcp-grid">
        <section className="panel-card">
          <div className="panel-head">
            <h3>Entonnoir de conversion</h3>
          </div>
          <div className="funnel-list">
            {funnel.map((step) => (
              <div key={step.label} className="funnel-row">
                <div className="funnel-top">
                  <span>{step.label}</span>
                  <span className="cell-mono">
                    {step.value} ({step.pct}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${step.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="stats-inline-row">
            <div>
              <span className="meta-k">ATS moyen (entretiens / positifs)</span>
              <div className="kpi-value kpi-val-good">
                {analytics.avgAtsPositive !== null ? `${analytics.avgAtsPositive}/100` : '—'}
              </div>
            </div>
            <div>
              <span className="meta-k">ATS moyen (refus)</span>
              <div className="kpi-value kpi-val-bad">
                {analytics.avgAtsNegative !== null ? `${analytics.avgAtsNegative}/100` : '—'}
              </div>
            </div>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <h3>Activité hebdomadaire (8 semaines)</h3>
          </div>
          <div className="bar-chart">
            {analytics.weeklyActivity.map((w) => {
              const h = Math.round((w.count / maxWeek) * 100);
              return (
                <div key={w.start} className="bar-col">
                  <span className="bar-val">{w.count}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ height: `${Math.max(4, h)}%` }} />
                  </div>
                  <span className="bar-label">{w.label}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="table-card section-gap">
        <div className="card-section-head">
          <h3>Performance par CV</h3>
        </div>
        {analytics.cvPerformance.length === 0 ? (
          <div className="empty-state-sm">Aucun CV enregistré.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>CV</th>
                  <th>Catégorie</th>
                  <th>Candidatures</th>
                  <th>Entretiens / Offres</th>
                  <th>Conversion</th>
                  <th>ATS moyen</th>
                </tr>
              </thead>
              <tbody>
                {analytics.cvPerformance.map((cv) => (
                  <tr key={cv.id}>
                    <td className="cell-company">{cv.name}</td>
                    <td>
                      <span className={`cat-badge cat-${cv.category}`}>
                        {CATEGORY_LABELS[cv.category]}
                      </span>
                    </td>
                    <td className="cell-mono">{cv.sent}</td>
                    <td className="cell-mono">{cv.interviewsOrOffers}</td>
                    <td className="cell-mono">{cv.conversionRate}%</td>
                    <td className="cell-mono">{cv.avgAts !== null ? `${cv.avgAts}/100` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
