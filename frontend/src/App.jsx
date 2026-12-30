import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  MapPin,
  Menu,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import KpiCards from './components/KpiCards.jsx';
import CandidateTable from './components/CandidateTable.jsx';
import CandidateDrawer from './components/CandidateDrawer.jsx';
import JobModal from './components/JobModal.jsx';
import UploadModal from './components/UploadModal.jsx';

const EMPTY_KPIS = {
  total_screened: 0,
  shortlisted_count: 0,
  pending_count: 0,
  rejected_count: 0,
  avg_match_score: 0,
  top_candidate_score: 0,
  top_candidate_name: null,
};

export default function App() {
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [activeJob, setActiveJob] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [kpis, setKpis] = useState(EMPTY_KPIS);
  const [storageBackend, setStorageBackend] = useState('local');

  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('score_desc');

  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [rescoring, setRescoring] = useState(false);

  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showJdDetails, setShowJdDetails] = useState(false);

  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3200);
  }, []);

  const loadJobs = useCallback(
    async (preferredId = null) => {
      try {
        const list = await api.listJobs();
        setJobs(list);
        if (list.length === 0) {
          setSelectedJobId(null);
          setActiveJob(null);
          setCandidates([]);
          setKpis(EMPTY_KPIS);
          return;
        }
        setSelectedJobId((current) => {
          const targetId = preferredId ?? current;
          if (targetId && list.some((j) => j.id === targetId)) {
            return targetId;
          }
          return list[0].id;
        });
      } catch (err) {
        notify(err.message || 'Failed to load job roles.', 'error');
      } finally {
        setLoadingJobs(false);
      }
    },
    [notify]
  );

  const loadCandidates = useCallback(
    async (jobId, opts = {}) => {
      if (!jobId) return;
      setLoadingCandidates(true);
      try {
        const data = await api.getJobCandidates(jobId, {
          status: opts.status ?? statusFilter,
          search: opts.search ?? searchQuery,
          sort: opts.sort ?? sortBy,
        });
        setActiveJob(data.job);
        setKpis(data.kpis);
        setCandidates(data.candidates);
        setSelectedCandidate((prev) => {
          if (!prev) return null;
          const updated = data.candidates.find((c) => c.id === prev.id);
          return updated || prev;
        });
      } catch (err) {
        notify(err.message || 'Failed to load candidates.', 'error');
      } finally {
        setLoadingCandidates(false);
      }
    },
    [statusFilter, searchQuery, sortBy, notify]
  );

  // Initial load
  useEffect(() => {
    api
      .getHealth()
      .then((h) => setStorageBackend(h.storage_backend || 'local'))
      .catch(() => {});
    loadJobs();
  }, [loadJobs]);

  // Fetch candidates whenever selected job, filter, sort, or search changes (debounced)
  useEffect(() => {
    if (!selectedJobId) return undefined;
    const timer = setTimeout(() => {
      loadCandidates(selectedJobId);
    }, searchQuery ? 180 : 0);
    return () => clearTimeout(timer);
  }, [selectedJobId, statusFilter, searchQuery, sortBy, loadCandidates]);

  const handleSaveJob = async (payload) => {
    if (editingJob) {
      const updated = await api.updateJob(editingJob.id, payload);
      await loadJobs(updated.id);
      await loadCandidates(updated.id);
      notify(`Updated "${updated.title}" and re-scored candidates.`);
    } else {
      const created = await api.createJob(payload);
      setStatusFilter('All');
      setSearchQuery('');
      await loadJobs(created.id);
      notify(`Created role "${created.title}".`);
    }
  };

  const handleDeleteJob = async (job) => {
    if (!job) return;
    if (
      !window.confirm(
        `Delete "${job.title}" and all ${job.candidate_count} screened candidates?`
      )
    ) {
      return;
    }
    try {
      await api.deleteJob(job.id);
      setSelectedCandidate(null);
      notify(`Deleted role "${job.title}".`);
      await loadJobs();
    } catch (err) {
      notify(err.message || 'Failed to delete job.', 'error');
    }
  };

  const handleRescore = async () => {
    if (!selectedJobId) return;
    setRescoring(true);
    try {
      const res = await api.rescoreJob(selectedJobId);
      await Promise.all([loadCandidates(selectedJobId), loadJobs(selectedJobId)]);
      notify(`Re-scored ${res.rescored_count} candidate(s).`);
    } catch (err) {
      notify(err.message || 'Re-scoring failed.', 'error');
    } finally {
      setRescoring(false);
    }
  };

  const handleUpdateStatus = async (candidateId, newStatus) => {
    setUpdatingId(candidateId);
    try {
      const updated = await api.updateCandidate(candidateId, { status: newStatus });
      if (selectedCandidate?.id === candidateId) {
        setSelectedCandidate(updated);
      }
      await Promise.all([loadCandidates(selectedJobId), loadJobs(selectedJobId)]);
      notify(`Marked ${updated.name} as ${newStatus}.`);
    } catch (err) {
      notify(err.message || 'Could not update status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNotes = async (candidateId, notes) => {
    setUpdatingId(candidateId);
    try {
      const updated = await api.updateCandidate(candidateId, { notes });
      setSelectedCandidate(updated);
      setCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? updated : c))
      );
      notify('Notes saved.');
    } catch (err) {
      notify(err.message || 'Failed to save notes.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteCandidate = async (candidate) => {
    if (!window.confirm(`Remove ${candidate.name} from this role?`)) return;
    setUpdatingId(candidate.id);
    try {
      await api.deleteCandidate(candidate.id);
      if (selectedCandidate?.id === candidate.id) {
        setSelectedCandidate(null);
      }
      await Promise.all([loadCandidates(selectedJobId), loadJobs(selectedJobId)]);
      notify(`Removed ${candidate.name}.`);
    } catch (err) {
      notify(err.message || 'Failed to delete candidate.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDownloadResume = async (candidate) => {
    try {
      await api.downloadResume(candidate.id, candidate.file_name);
    } catch (err) {
      notify(err.message || 'Could not download resume.', 'error');
    }
  };

  const handleExportCsv = async () => {
    if (!selectedJobId) return;
    try {
      await api.exportCsv(selectedJobId, statusFilter);
      notify('Exported candidates CSV.');
    } catch (err) {
      notify(err.message || 'CSV export failed.', 'error');
    }
  };

  const handleUploaded = async (result) => {
    if (result.uploaded_count > 0) {
      notify(
        `Parsed & ranked ${result.uploaded_count} resume${result.uploaded_count === 1 ? '' : 's'}.`
      );
      await Promise.all([loadCandidates(selectedJobId), loadJobs(selectedJobId)]);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F6F8FA] text-slate-900">
      <Sidebar
        jobs={jobs}
        selectedJobId={selectedJobId}
        onSelectJob={(id) => {
          setSelectedJobId(id);
          setSelectedCandidate(null);
          setStatusFilter('All');
          setSearchQuery('');
        }}
        onNewJob={() => {
          setEditingJob(null);
          setJobModalOpen(true);
        }}
        storageBackend={storageBackend}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              id="open-sidebar-btn"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                {activeJob ? activeJob.title : loadingJobs ? 'Loading...' : 'TalentRank Dashboard'}
              </h1>
              {activeJob && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Briefcase className="h-3 w-3 shrink-0" />
                    {activeJob.department}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {activeJob.location}
                  </span>
                  <span className="hidden text-slate-300 sm:inline">·</span>
                  <span className="hidden sm:inline">
                    {activeJob.min_experience}+ yrs min
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href="/docs"
              target="_blank"
              rel="noopener noreferrer"
              id="topbar-api-docs-link"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 md:inline-flex"
            >
              API Docs
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
            {activeJob && (
              <>
                <button
                  type="button"
                  id="edit-job-btn"
                  onClick={() => {
                    setEditingJob(activeJob);
                    setJobModalOpen(true);
                  }}
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Job
                </button>
                <button
                  type="button"
                  id="open-upload-btn"
                  onClick={() => setUploadModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Resumes</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-4 sm:p-6">
          {!activeJob && !loadingJobs ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-card">
              <h2 className="text-lg font-bold text-slate-900">
                Create your first job role
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                Add a job description with required skills and experience, then bulk upload PDF or DOCX resumes to screen and rank candidates automatically.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingJob(null);
                  setJobModalOpen(true);
                }}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                New Job Description
              </button>
            </div>
          ) : (
            <>
              {/* Collapsible Job Requirements Strip */}
              {activeJob && (
                <section className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Required Skills
                      </span>
                      {(activeJob.required_skills || []).length === 0 ? (
                        <span className="text-xs text-slate-400">
                          None configured
                        </span>
                      ) : (
                        activeJob.required_skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11.5px] font-medium text-slate-700"
                          >
                            {skill}
                          </span>
                        ))
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        id="rescore-job-btn"
                        disabled={rescoring || kpis.total_screened === 0}
                        onClick={handleRescore}
                        title="Re-run TF-IDF & skill scoring for all candidates"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${rescoring ? 'animate-spin' : ''}`}
                        />
                        Re-score
                      </button>
                      <button
                        type="button"
                        id="toggle-jd-btn"
                        onClick={() => setShowJdDetails((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      >
                        <span>{showJdDetails ? 'Hide JD' : 'View JD'}</span>
                        {showJdDetails ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {showJdDetails && (
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <p className="whitespace-pre-line text-[13px] leading-relaxed text-slate-600">
                        {activeJob.description}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400">
                          {activeJob.employment_type} · Minimum {activeJob.min_experience}+ years experience
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingJob(activeJob);
                              setJobModalOpen(true);
                            }}
                            className="font-medium text-blue-700 hover:underline sm:hidden"
                          >
                            Edit Role
                          </button>
                          <button
                            type="button"
                            id="delete-job-btn"
                            onClick={() => handleDeleteJob(activeJob)}
                            className="inline-flex items-center gap-1 font-medium text-rose-600 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete Role
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* KPI Summary Row */}
              <KpiCards kpis={kpis} />

              {/* Ranked Candidate Leaderboard */}
              <CandidateTable
                candidates={candidates}
                kpis={kpis}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                sortBy={sortBy}
                onSortChange={setSortBy}
                onSelectCandidate={setSelectedCandidate}
                onUpdateStatus={handleUpdateStatus}
                onDeleteCandidate={handleDeleteCandidate}
                onExportCsv={handleExportCsv}
                onOpenUpload={() => setUploadModalOpen(true)}
                loading={loadingCandidates && candidates.length === 0}
                updatingId={updatingId}
              />
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawer */}
      <CandidateDrawer
        candidate={selectedCandidate}
        job={activeJob}
        onClose={() => setSelectedCandidate(null)}
        onUpdateStatus={handleUpdateStatus}
        onSaveNotes={handleSaveNotes}
        onDownloadResume={handleDownloadResume}
        onDeleteCandidate={handleDeleteCandidate}
        updating={updatingId === selectedCandidate?.id}
      />

      <JobModal
        isOpen={jobModalOpen}
        job={editingJob}
        onClose={() => setJobModalOpen(false)}
        onSave={handleSaveJob}
      />

      <UploadModal
        isOpen={uploadModalOpen}
        job={activeJob}
        onClose={() => setUploadModalOpen(false)}
        onUploaded={handleUploaded}
      />

      {/* Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`fixed bottom-5 right-5 z-[60] animate-fade-in rounded-lg px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
