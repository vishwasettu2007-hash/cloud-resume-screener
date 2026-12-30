const DEFAULT_HEADERS = {
  'bypass-tunnel-reminder': 'true',
};

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...DEFAULT_HEADERS,
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (typeof data?.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        message = data.detail.map((d) => d.msg).join(', ');
      }
    } catch {
      const text = await response.text().catch(() => '');
      if (text) message = text.slice(0, 200);
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

async function downloadBlob(path, fallbackFilename) {
  const response = await fetch(path, {
    method: 'GET',
    headers: { ...DEFAULT_HEADERS },
  });

  if (!response.ok) {
    throw new Error(`Download failed (${response.status})`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  getHealth: () => request('/api/health'),

  listJobs: () => request('/api/jobs'),

  getJob: (jobId) => request(`/api/jobs/${jobId}`),

  createJob: (payload) =>
    request('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateJob: (jobId, payload) =>
    request(`/api/jobs/${jobId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteJob: (jobId) =>
    request(`/api/jobs/${jobId}`, {
      method: 'DELETE',
    }),

  rescoreJob: (jobId) =>
    request(`/api/jobs/${jobId}/rescore`, {
      method: 'POST',
    }),

  getJobCandidates: (jobId, { status = 'All', search = '', sort = 'score_desc' } = {}) => {
    const params = new URLSearchParams();
    if (status && status !== 'All') params.set('status', status);
    if (search.trim()) params.set('search', search.trim());
    if (sort) params.set('sort', sort);
    const qs = params.toString();
    return request(`/api/jobs/${jobId}/candidates${qs ? `?${qs}` : ''}`);
  },

  uploadResumes: (jobId, files) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }
    return request(`/api/jobs/${jobId}/upload`, {
      method: 'POST',
      body: formData,
    });
  },

  getCandidate: (candidateId) => request(`/api/candidates/${candidateId}`),

  updateCandidate: (candidateId, payload) =>
    request(`/api/candidates/${candidateId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteCandidate: (candidateId) =>
    request(`/api/candidates/${candidateId}`, {
      method: 'DELETE',
    }),

  downloadResume: (candidateId, fileName) =>
    downloadBlob(`/api/candidates/${candidateId}/resume`, fileName || 'resume.docx'),

  exportCsv: (jobId, status = 'All') => {
    const params = new URLSearchParams();
    if (status && status !== 'All') params.set('status', status);
    const qs = params.toString();
    return downloadBlob(
      `/api/jobs/${jobId}/export-csv${qs ? `?${qs}` : ''}`,
      'talentrank_candidates.csv'
    );
  },
};
