import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Mail,
  Phone,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { getScoreStyles, getStatusStyles } from './CandidateTable.jsx';

export default function CandidateDrawer({
  candidate,
  job,
  onClose,
  onUpdateStatus,
  onSaveNotes,
  onDownloadResume,
  onDeleteCandidate,
  updating,
}) {
  const [notes, setNotes] = useState(candidate?.notes || '');
  const [showRawText, setShowRawText] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);

  useEffect(() => {
    setNotes(candidate?.notes || '');
    setShowRawText(false);
    setNotesSaved(false);
  }, [candidate?.id]);

  useEffect(() => {
    if (!candidate) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [candidate, onClose]);

  if (!candidate) return null;

  const scoreStyle = getScoreStyles(candidate.match_score);
  const breakdown = candidate.score_breakdown || {
    skill_score: candidate.skill_score,
    skill_weight: 0.5,
    semantic_score: candidate.semantic_score,
    semantic_weight: 0.3,
    experience_score: candidate.experience_score,
    experience_weight: 0.2,
    raw_cosine_similarity: candidate.raw_cosine_similarity || 0,
  };

  const extraSkills = (candidate.extracted_skills || []).filter(
    (s) =>
      !(candidate.matched_skills || []).some(
        (m) => m.toLowerCase() === s.toLowerCase()
      )
  );

  const handleSaveNotes = async () => {
    await onSaveNotes(candidate.id, notes);
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside
        id="candidate-detail-drawer"
        aria-label="Candidate details"
        className="relative z-10 flex h-full w-full max-w-xl animate-slide-in flex-col bg-white shadow-panel"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-bold tracking-tight text-slate-900">
                {candidate.name}
              </h2>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${getStatusStyles(
                  candidate.status
                )}`}
              >
                {candidate.status}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-slate-500">
              Evaluated for{' '}
              <span className="font-medium text-slate-700">{job?.title}</span>
            </p>
          </div>
          <button
            type="button"
            id="close-drawer-btn"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Quick Status Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: 'Shortlisted', icon: CheckCircle2, activeCls: 'bg-emerald-600 text-white border-emerald-600' },
              { value: 'Pending', icon: Clock, activeCls: 'bg-amber-500 text-white border-amber-500' },
              { value: 'Rejected', icon: XCircle, activeCls: 'bg-rose-600 text-white border-rose-600' },
            ].map(({ value, icon: Icon, activeCls }) => {
              const active = candidate.status === value;
              return (
                <button
                  key={value}
                  type="button"
                  id={`drawer-status-${value.toLowerCase()}`}
                  disabled={updating}
                  onClick={() => onUpdateStatus(candidate.id, value)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? activeCls
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {value}
                </button>
              );
            })}

            <button
              type="button"
              id="drawer-download-resume-btn"
              onClick={() => onDownloadResume(candidate)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              Resume
            </button>
          </div>

          {/* Score Overview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Overall Match Score
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Cosine similarity:{' '}
                  <span className="font-mono font-medium text-slate-700">
                    {breakdown.raw_cosine_similarity}
                  </span>
                </p>
              </div>
              <span
                className={`rounded-lg px-3 py-1.5 font-mono text-xl font-bold tabular-nums ring-1 ring-inset ${scoreStyle.badge}`}
              >
                {candidate.match_score.toFixed(1)}%
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {[
                {
                  label: `Required Skill Match (${Math.round(breakdown.skill_weight * 100)}%)`,
                  value: breakdown.skill_score,
                  color: 'bg-emerald-600',
                },
                {
                  label: `TF-IDF Semantic Similarity (${Math.round(breakdown.semantic_weight * 100)}%)`,
                  value: breakdown.semantic_score,
                  color: 'bg-blue-600',
                },
                {
                  label: `Experience Fit (${Math.round(breakdown.experience_weight * 100)}%)`,
                  value: breakdown.experience_score,
                  color: 'bg-slate-700',
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {item.label}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {item.value.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${Math.min(100, Math.max(2, item.value))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Contact & Parsed Metadata */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200/80 px-3 py-2.5 text-xs">
              <Mail className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate text-slate-700">
                {candidate.email || 'Not detected'}
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200/80 px-3 py-2.5 text-xs">
              <Phone className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate text-slate-700">
                {candidate.phone || 'Not detected'}
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200/80 px-3 py-2.5 text-xs">
              <Briefcase className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="text-slate-700">
                {candidate.experience_years > 0
                  ? `${candidate.experience_years} years experience`
                  : 'Experience not specified'}
                {job?.min_experience > 0 && (
                  <span className="text-slate-400">
                    {' '}
                    (req {job.min_experience}+)
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200/80 px-3 py-2.5 text-xs">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate text-slate-700">
                {candidate.file_name}
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200/80 px-3 py-2.5 text-xs sm:col-span-2">
              <GraduationCap className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="text-slate-700">
                {candidate.education || 'Not specified'}
              </span>
            </div>
          </div>

          {/* Summary */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Parsed Resume Summary
            </h3>
            <p className="mt-2 rounded-lg border border-slate-200/80 bg-white p-3.5 text-[13px] leading-relaxed text-slate-700">
              {candidate.summary || 'No summary extracted.'}
            </p>
          </div>

          {/* Matched & Missing Skills */}
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Matched Required Skills ({(candidate.matched_skills || []).length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(candidate.matched_skills || []).length === 0 ? (
                  <span className="text-xs text-slate-400">None matched</span>
                ) : (
                  candidate.matched_skills.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                    >
                      <Check className="h-3 w-3" />
                      {s}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div>
              <h3
                className={`text-xs font-semibold uppercase tracking-wider ${
                  (candidate.missing_skills || []).length > 0
                    ? 'text-rose-700'
                    : 'text-slate-500'
                }`}
              >
                Missing Required Skills ({(candidate.missing_skills || []).length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(candidate.missing_skills || []).length === 0 ? (
                  <span className="text-xs font-medium text-emerald-700">
                    All required skills matched!
                  </span>
                ) : (
                  candidate.missing_skills.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/15"
                    >
                      <X className="h-3 w-3" />
                      {s}
                    </span>
                  ))
                )}
              </div>
            </div>

            {extraSkills.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Additional Extracted Skills ({extraSkills.length})
                </h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {extraSkills.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11.5px] font-medium text-slate-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recruiter Notes */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="candidate-notes-textarea"
                className="text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Recruiter Notes
              </label>
              {notesSaved && (
                <span className="text-xs font-medium text-emerald-700">
                  Saved
                </span>
              )}
            </div>
            <textarea
              id="candidate-notes-textarea"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add interview feedback, availability, or screening notes..."
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            <button
              type="button"
              id="save-notes-btn"
              disabled={updating || notes === (candidate.notes || '')}
              onClick={handleSaveNotes}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Save className="h-3.5 w-3.5" />
              Save Notes
            </button>
          </div>

          {/* Collapsible Raw Resume Text */}
          <div className="rounded-lg border border-slate-200">
            <button
              type="button"
              id="toggle-raw-resume-btn"
              onClick={() => setShowRawText((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <span>Full Extracted Resume Text</span>
              {showRawText ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>
            {showRawText && (
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap border-t border-slate-200 bg-slate-50 p-4 font-mono text-[11px] leading-relaxed text-slate-700">
                {candidate.resume_text || 'No text content stored.'}
              </pre>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-6 py-3">
          <span className="text-[11px] text-slate-500">
            Storage: <span className="font-mono uppercase">{candidate.storage_backend}</span>
          </span>
          <button
            type="button"
            id="drawer-delete-candidate-btn"
            onClick={() => onDeleteCandidate(candidate)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Candidate
          </button>
        </div>
      </aside>
    </div>
  );
}
