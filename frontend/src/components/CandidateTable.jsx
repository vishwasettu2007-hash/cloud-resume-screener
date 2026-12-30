import React from 'react';
import {
  Check,
  Download,
  Eye,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

const STATUS_PILLS = ['All', 'Shortlisted', 'Pending', 'Rejected'];

export function getScoreStyles(score) {
  if (score >= 80) {
    return {
      badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
      bar: 'bg-emerald-600',
    };
  }
  if (score >= 60) {
    return {
      badge: 'bg-blue-50 text-blue-700 ring-blue-600/20',
      bar: 'bg-blue-600',
    };
  }
  if (score >= 40) {
    return {
      badge: 'bg-amber-50 text-amber-700 ring-amber-600/20',
      bar: 'bg-amber-500',
    };
  }
  return {
    badge: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    bar: 'bg-rose-500',
  };
}

export function getStatusStyles(status) {
  switch (status) {
    case 'Shortlisted':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
    case 'Rejected':
      return 'bg-rose-50 text-rose-700 ring-rose-600/20';
    default:
      return 'bg-amber-50 text-amber-700 ring-amber-600/20';
  }
}

export default function CandidateTable({
  candidates,
  kpis,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  onSelectCandidate,
  onUpdateStatus,
  onDeleteCandidate,
  onExportCsv,
  onOpenUpload,
  loading,
  updatingId,
}) {
  const pillCount = (pill) => {
    if (pill === 'All') return kpis.total_screened;
    if (pill === 'Shortlisted') return kpis.shortlisted_count;
    if (pill === 'Pending') return kpis.pending_count;
    if (pill === 'Rejected') return kpis.rejected_count;
    return 0;
  };

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white shadow-card">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Status filter pills */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter candidates by status"
        >
          {STATUS_PILLS.map((pill) => {
            const active = statusFilter === pill;
            return (
              <button
                key={pill}
                type="button"
                id={`filter-pill-${pill.toLowerCase()}`}
                role="tab"
                aria-selected={active}
                onClick={() => onStatusFilterChange(pill)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                <span>{pill}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                  }`}
                >
                  {pillCount(pill)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + Sort + Export */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              id="candidate-search-input"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, skill, email..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <select
            id="candidate-sort-select"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sort candidates"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          >
            <option value="score_desc">Highest Match</option>
            <option value="score_asc">Lowest Match</option>
            <option value="exp_desc">Most Experience</option>
            <option value="newest">Most Recent</option>
            <option value="name_asc">Name (A–Z)</option>
          </select>

          <button
            type="button"
            id="export-csv-btn"
            onClick={onExportCsv}
            disabled={kpis.total_screened === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : candidates.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-700">
              {kpis.total_screened === 0
                ? 'No resumes uploaded for this role yet'
                : 'No candidates match your current filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {kpis.total_screened === 0
                ? 'Drag and drop PDF or DOCX resumes to parse and rank candidates automatically.'
                : 'Try clearing the search query or switching to the All filter tab.'}
            </p>
            {kpis.total_screened === 0 && (
              <button
                type="button"
                id="empty-upload-btn"
                onClick={onOpenUpload}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Resumes
              </button>
            )}
          </div>
        ) : (
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="w-12 px-4 py-3 text-center">#</th>
                <th className="px-4 py-3">Candidate</th>
                <th className="w-36 px-4 py-3">Match Score</th>
                <th className="px-4 py-3">Matched / Missing Skills</th>
                <th className="w-24 px-4 py-3">Exp</th>
                <th className="w-28 px-4 py-3">Status</th>
                <th className="w-36 px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {candidates.map((cand, index) => {
                const scoreStyle = getScoreStyles(cand.match_score);
                const initials = (cand.name || 'C')
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0].toUpperCase())
                  .join('');
                const isBusy = updatingId === cand.id;
                const matchedShown = (cand.matched_skills || []).slice(0, 3);
                const matchedExtra = Math.max(
                  0,
                  (cand.matched_skills || []).length - matchedShown.length
                );
                const missingShown = (cand.missing_skills || []).slice(0, 2);
                const missingExtra = Math.max(
                  0,
                  (cand.missing_skills || []).length - missingShown.length
                );

                return (
                  <tr
                    key={cand.id}
                    id={`candidate-row-${cand.id}`}
                    onClick={() => onSelectCandidate(cand)}
                    className="group cursor-pointer hover:bg-slate-50/90"
                  >
                    <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      {index + 1}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/80">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px] font-semibold text-slate-900 group-hover:text-blue-700">
                            {cand.name}
                          </div>
                          <div className="truncate text-[12px] text-slate-500">
                            {cand.email || cand.file_name}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ring-1 ring-inset ${scoreStyle.badge}`}
                        >
                          {cand.match_score.toFixed(1)}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${scoreStyle.bar}`}
                          style={{ width: `${Math.min(100, Math.max(2, cand.match_score))}%` }}
                        />
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {matchedShown.map((skill) => (
                          <span
                            key={`m-${skill}`}
                            className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/15"
                          >
                            {skill}
                          </span>
                        ))}
                        {matchedExtra > 0 && (
                          <span className="inline-flex items-center rounded-md bg-emerald-50/70 px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-700">
                            +{matchedExtra}
                          </span>
                        )}
                        {missingShown.map((skill) => (
                          <span
                            key={`x-${skill}`}
                            className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 line-through decoration-slate-300"
                            title={`Missing required skill: ${skill}`}
                          >
                            {skill}
                          </span>
                        ))}
                        {missingExtra > 0 && (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-500">
                            -{missingExtra}
                          </span>
                        )}
                        {matchedShown.length === 0 && missingShown.length === 0 && (
                          <span className="text-xs text-slate-400">No required skills listed</span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-slate-700 tabular-nums">
                      {cand.experience_years > 0
                        ? `${cand.experience_years} yrs`
                        : '—'}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${getStatusStyles(
                          cand.status
                        )}`}
                      >
                        {cand.status}
                      </span>
                    </td>

                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          id={`shortlist-btn-${cand.id}`}
                          disabled={isBusy}
                          title="Shortlist candidate"
                          onClick={() =>
                            onUpdateStatus(
                              cand.id,
                              cand.status === 'Shortlisted' ? 'Pending' : 'Shortlisted'
                            )
                          }
                          className={`rounded-md p-1.5 transition-colors ${
                            cand.status === 'Shortlisted'
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          id={`reject-btn-${cand.id}`}
                          disabled={isBusy}
                          title="Reject candidate"
                          onClick={() =>
                            onUpdateStatus(
                              cand.id,
                              cand.status === 'Rejected' ? 'Pending' : 'Rejected'
                            )
                          }
                          className={`rounded-md p-1.5 transition-colors ${
                            cand.status === 'Rejected'
                              ? 'bg-rose-600 text-white hover:bg-rose-700'
                              : 'text-slate-400 hover:bg-rose-50 hover:text-rose-700'
                          }`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          id={`view-btn-${cand.id}`}
                          title="View breakdown"
                          onClick={() => onSelectCandidate(cand)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          id={`delete-btn-${cand.id}`}
                          disabled={isBusy}
                          title="Delete candidate"
                          onClick={() => onDeleteCandidate(cand)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
