import React from 'react';
import {
  Briefcase,
  Cloud,
  ExternalLink,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';

export default function Sidebar({
  jobs,
  selectedJobId,
  onSelectJob,
  onNewJob,
  storageBackend,
  isOpen,
  onClose,
}) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <span className="text-[15px] font-bold tracking-tight text-slate-900">
                TalentRank
              </span>
              <p className="text-[11px] font-medium text-slate-500">
                Resume Intelligence
              </p>
            </div>
          </div>
          <button
            type="button"
            id="close-sidebar-btn"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Job roles list */}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Open Roles ({jobs.length})
            </span>
            <button
              type="button"
              id="sidebar-new-job-btn"
              onClick={onNewJob}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          <nav className="space-y-1" aria-label="Job roles">
            {jobs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
                No job roles yet. Create your first role to begin screening.
              </div>
            ) : (
              jobs.map((job) => {
                const active = job.id === selectedJobId;
                return (
                  <button
                    key={job.id}
                    type="button"
                    id={`job-item-${job.id}`}
                    onClick={() => {
                      onSelectJob(job.id);
                      onClose();
                    }}
                    className={`group w-full rounded-lg border px-3 py-2.5 text-left transition-all ${
                      active
                        ? 'border-blue-200 bg-blue-50/70 shadow-sm'
                        : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`line-clamp-2 text-[13.5px] font-semibold leading-snug ${
                          active ? 'text-blue-900' : 'text-slate-800'
                        }`}
                      >
                        {job.title}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                        }`}
                      >
                        {job.candidate_count}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11.5px] text-slate-500">
                      <Briefcase className="h-3 w-3 shrink-0" />
                      <span className="truncate">{job.department}</span>
                      <span>·</span>
                      <span className="tabular-nums shrink-0">
                        {job.avg_score > 0 ? `${job.avg_score}% avg` : 'No scores'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[10.5px] font-medium">
                      <span className="text-emerald-700">
                        {job.shortlisted_count} shortlisted
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-500">
                        {job.min_experience}+ yrs
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </nav>

          <button
            type="button"
            id="sidebar-create-job-cta"
            onClick={() => {
              onNewJob();
              onClose();
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Job Description
          </button>
        </div>

        {/* Footer */}
        <div className="space-y-2 border-t border-slate-200/80 p-3.5">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Cloud className="h-3.5 w-3.5 text-slate-500" />
              Storage
            </span>
            <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase text-slate-700 ring-1 ring-slate-200">
              {storageBackend || 'local'}
            </span>
          </div>
          <a
            href="/docs"
            target="_blank"
            rel="noopener noreferrer"
            id="sidebar-api-docs-link"
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
          >
            <span>Swagger API Docs (/docs)</span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
          </a>
        </div>
      </aside>
    </>
  );
}
