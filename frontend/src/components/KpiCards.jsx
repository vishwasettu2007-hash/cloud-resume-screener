import React from 'react';
import { Award, CheckCircle2, FileText, TrendingUp } from 'lucide-react';

export default function KpiCards({ kpis }) {
  const cards = [
    {
      id: 'kpi-screened',
      label: 'Screened Resumes',
      value: kpis.total_screened,
      hint: `${kpis.pending_count} awaiting review`,
      icon: FileText,
      iconBg: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'kpi-shortlisted',
      label: 'Shortlisted',
      value: kpis.shortlisted_count,
      hint:
        kpis.total_screened > 0
          ? `${Math.round((kpis.shortlisted_count / kpis.total_screened) * 100)}% advance rate`
          : '0% advance rate',
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'kpi-avg-match',
      label: 'Average Match',
      value: `${kpis.avg_match_score.toFixed(1)}%`,
      hint: 'Weighted TF-IDF + skills',
      icon: TrendingUp,
      iconBg: 'bg-blue-50 text-blue-700',
    },
    {
      id: 'kpi-top-candidate',
      label: 'Top Candidate',
      value: `${kpis.top_candidate_score.toFixed(1)}%`,
      hint: kpis.top_candidate_name || 'No candidates yet',
      icon: Award,
      iconBg: 'bg-amber-50 text-amber-700',
    },
  ];

  return (
    <section
      aria-label="Screening metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.id}
            id={card.id}
            className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-card hover:border-slate-300"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {card.label}
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {card.value}
                </p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </div>
            </div>
            <p className="mt-2 truncate text-[12px] text-slate-500">
              {card.hint}
            </p>
          </div>
        );
      })}
    </section>
  );
}
