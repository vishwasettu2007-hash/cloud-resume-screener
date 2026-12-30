import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';

const SUGGESTED_SKILLS = [
  'Python',
  'FastAPI',
  'React',
  'TypeScript',
  'PostgreSQL',
  'Docker',
  'AWS',
  'REST APIs',
  'Kubernetes',
  'Scikit-learn',
  'PyTorch',
  'NLP',
  'SQL',
  'Node.js',
  'Redis',
  'Git',
  'CI/CD',
];

export default function JobModal({ isOpen, job, onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [location, setLocation] = useState('Remote');
  const [employmentType, setEmploymentType] = useState('Full-time');
  const [minExperience, setMinExperience] = useState('3');
  const [skills, setSkills] = useState([]);
  const [skillInput, setSkillInput] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (job) {
      setTitle(job.title || '');
      setDepartment(job.department || 'Engineering');
      setLocation(job.location || 'Remote');
      setEmploymentType(job.employment_type || 'Full-time');
      setMinExperience(String(job.min_experience ?? 0));
      setSkills(job.required_skills || []);
      setDescription(job.description || '');
    } else {
      setTitle('');
      setDepartment('Engineering');
      setLocation('Remote');
      setEmploymentType('Full-time');
      setMinExperience('3');
      setSkills(['Python', 'React', 'SQL']);
      setDescription('');
    }
    setSkillInput('');
    setError('');
  }, [isOpen, job]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const addSkill = (raw) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    setSkills((prev) => {
      const next = [...prev];
      for (const p of parts) {
        if (!next.some((s) => s.toLowerCase() === p.toLowerCase())) {
          next.push(p);
        }
      }
      return next;
    });
    setSkillInput('');
  };

  const removeSkill = (skillToRemove) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 2) {
      setError('Please enter a valid job title.');
      return;
    }
    if (description.trim().length < 20) {
      setError('Please provide a job description of at least 20 characters.');
      return;
    }

    const finalSkills = [...skills];
    if (skillInput.trim()) {
      skillInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((p) => {
          if (!finalSkills.some((s) => s.toLowerCase() === p.toLowerCase())) {
            finalSkills.push(p);
          }
        });
    }

    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        department: department.trim() || 'Engineering',
        location: location.trim() || 'Remote',
        employment_type: employmentType,
        min_experience: Math.max(0, parseFloat(minExperience) || 0),
        required_skills: finalSkills,
        description: description.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save job description.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        id="job-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-modal-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl animate-fade-in flex-col rounded-2xl bg-white shadow-panel"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="job-modal-title"
              className="text-base font-bold text-slate-900"
            >
              {job ? 'Edit Job Description' : 'Create Job Description'}
            </h2>
            <p className="text-xs text-slate-500">
              {job
                ? 'Saving changes will automatically re-score existing candidates.'
                : 'Define required skills and experience criteria for candidate ranking.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
        >
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="job-title-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Job Title *
            </label>
            <input
              id="job-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Senior Backend Engineer"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="job-dept-input"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Department
              </label>
              <input
                id="job-dept-input"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Engineering"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
            <div>
              <label
                htmlFor="job-location-input"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Location
              </label>
              <input
                id="job-location-input"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Remote / Hybrid"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
            <div>
              <label
                htmlFor="job-exp-input"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Min Experience (yrs)
              </label>
              <input
                id="job-exp-input"
                type="number"
                min="0"
                max="40"
                step="0.5"
                value={minExperience}
                onChange={(e) => setMinExperience(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="job-skills-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Required Skills Tags
            </label>
            <div className="flex gap-2">
              <input
                id="job-skills-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addSkill(skillInput);
                  }
                }}
                placeholder="Type a skill and press Enter (e.g., Kubernetes)"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              <button
                type="button"
                id="add-skill-tag-btn"
                onClick={() => addSkill(skillInput)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {skills.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      className="rounded-full p-0.5 hover:bg-blue-200/70"
                      aria-label={`Remove ${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[11px] font-medium text-slate-400">
                Quick add:
              </span>
              {SUGGESTED_SKILLS.filter(
                (s) => !skills.some((x) => x.toLowerCase() === s.toLowerCase())
              )
                .slice(0, 8)
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addSkill(s)}
                    className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  >
                    + {s}
                  </button>
                ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="job-desc-textarea"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Full Job Description *
            </label>
            <textarea
              id="job-desc-textarea"
              rows={6}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Paste the complete job responsibilities, qualifications, and technical requirements..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="save-job-btn"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : job ? 'Save & Re-score' : 'Create Role'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
