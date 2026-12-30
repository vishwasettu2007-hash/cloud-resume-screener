import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../api.js';
import { getScoreStyles } from './CandidateTable.jsx';

export default function UploadModal({ isOpen, job, onClose, onUploaded }) {
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setFiles([]);
    setResult(null);
    setError('');
    setUploading(false);
  }, [isOpen, job?.id]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !uploading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, uploading, onClose]);

  if (!isOpen || !job) return null;

  const appendFiles = (incomingList) => {
    setResult(null);
    setError('');
    const incoming = Array.from(incomingList || []);
    const valid = [];
    const rejected = [];

    for (const file of incoming) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || lower.endsWith('.docx')) {
        valid.push(file);
      } else {
        rejected.push(file.name);
      }
    }

    if (rejected.length > 0) {
      setError(
        `Ignored unsupported file(s): ${rejected.join(', ')}. Only .pdf and .docx are accepted.`
      );
    }

    if (valid.length > 0) {
      setFiles((prev) => {
        const existingKeys = new Set(prev.map((f) => `${f.name}-${f.size}`));
        const additions = valid.filter(
          (f) => !existingKeys.has(`${f.name}-${f.size}`)
        );
        return [...prev, ...additions];
      });
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    appendFiles(e.dataTransfer.files);
  };

  const handleUpload = async () => {
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      const data = await api.uploadResumes(job.id, files);
      setResult(data);
      setFiles([]);
      onUploaded(data);
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={() => !uploading && onClose()}
      />
      <div
        id="upload-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-xl animate-fade-in flex-col rounded-2xl bg-white shadow-panel"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="upload-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Bulk Resume Upload
            </h2>
            <p className="text-xs text-slate-500">
              Screen &amp; rank against{' '}
              <span className="font-semibold text-slate-700">{job.title}</span>
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Dropzone */}
          <div
            id="resume-dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed px-6 py-9 text-center transition-all ${
              dragActive
                ? 'border-blue-500 bg-blue-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
            }`}
          >
            <input
              ref={inputRef}
              id="resume-file-input"
              type="file"
              multiple
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => {
                appendFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200">
              <UploadCloud className="h-5 w-5 text-blue-600" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Drop multiple resumes here, or click to browse
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports <span className="font-mono">.pdf</span> and{' '}
              <span className="font-mono">.docx</span> up to 10 MB each
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Queued files */}
          {files.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Selected Files ({files.length})
                </span>
                <button
                  type="button"
                  onClick={() => setFiles([])}
                  className="font-medium text-slate-500 hover:text-slate-800"
                >
                  Clear all
                </button>
              </div>
              <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {files.map((file, idx) => (
                  <li
                    key={`${file.name}-${file.size}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                      <span className="truncate font-medium text-slate-800">
                        {file.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10.5px] text-slate-400">
                        {formatSize(file.size)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() =>
                        setFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove ${file.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Results */}
          {result && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  Screened {result.uploaded_count} resume
                  {result.uploaded_count === 1 ? '' : 's'}
                  {result.failed_count > 0
                    ? ` (${result.failed_count} failed)`
                    : ' successfully'}
                </span>
              </div>

              {result.candidates?.length > 0 && (
                <ul className="space-y-1.5">
                  {result.candidates.map((c) => {
                    const style = getScoreStyles(c.match_score);
                    return (
                      <li
                        key={c.id}
                        className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-slate-200/80"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {c.name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {c.matched_skills.length} matched · {c.missing_skills.length} missing
                          </p>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ring-1 ring-inset ${style.badge}`}
                        >
                          {c.match_score.toFixed(1)}%
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              {result.errors?.length > 0 && (
                <ul className="space-y-1">
                  {result.errors.map((err, i) => (
                    <li
                      key={`${err.file_name}-${i}`}
                      className="rounded-md bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-700"
                    >
                      <span className="font-semibold">{err.file_name}:</span>{' '}
                      {err.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {result ? 'Done' : 'Cancel'}
          </button>
          <button
            type="button"
            id="upload-submit-btn"
            disabled={uploading || files.length === 0}
            onClick={handleUpload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Screening...
              </>
            ) : (
              <>
                <UploadCloud className="h-3.5 w-3.5" />
                Parse &amp; Rank ({files.length})
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
