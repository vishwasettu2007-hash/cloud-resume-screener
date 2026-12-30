# TalentRank — Cloud-Based Resume Screening & Candidate Ranking System

TalentRank is a full-stack, cloud-ready applicant screening and candidate ranking platform. Recruiters can create job descriptions, bulk upload `.pdf` and `.docx` resumes, and immediately inspect ranked candidates with transparent skill-match, semantic similarity, and experience-fit breakdowns—with **no paid LLM API keys required**.

## Architecture Overview

```mermaid
flowchart LR
    UI["React + Vite + Tailwind UI<br/>(Port 5173)"] -->|"/api, /docs, /openapi.json"| API["FastAPI REST Backend<br/>(Port 8000)"]
    API --> Parser["Resume Parser<br/>(pypdf + python-docx)"]
    Parser --> Ranker["NLP Ranking Engine<br/>(scikit-learn TF-IDF + Skill Match)"]
    API --> DB[("SQLite / SQLAlchemy<br/>(PostgreSQL-ready)")]
    API --> Storage["storage_service.py<br/>(Local / AWS S3 / GCS)"]
```

### Project Structure

```text
resume-screener/
├── backend/
│   ├── config.py           # Environment configuration (DB, cloud storage, weights)
│   ├── database.py         # SQLAlchemy engine & session dependency
│   ├── models.py           # Job and Candidate ORM models
│   ├── schemas.py          # Pydantic request/response schemas
│   ├── storage_service.py  # Pluggable storage adapter (Local, AWS S3, GCS)
│   ├── resume_parser.py    # PDF/DOCX extraction + regex/taxonomy entity parsing
│   ├── ranking_engine.py   # TF-IDF cosine similarity + skill + experience scoring
│   ├── seed.py             # Auto-seeds 2 jobs & 8 realistic pre-scored candidates
│   ├── main.py             # FastAPI app, CORS, REST routes, Swagger (/docs)
│   └── uploads/            # Local resume store (swappable with S3/GCS)
├── frontend/
│   ├── vite.config.js      # Proxies /api, /docs, /openapi.json to :8000
│   ├── tailwind.config.js
│   └── src/
│       ├── api.js          # Fetch client with tunnel-bypass header
│       ├── App.jsx
│       └── components/     # Sidebar, KpiCards, CandidateTable, Drawer, Modals
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

## Candidate Ranking Formula

Every uploaded resume is scored from **0% to 100%** using three configurable weights:

| Component | Default Weight | Method |
| --- | :---: | --- |
| Required Skill Match | `50%` | Canonicalized skill & alias overlap against job required skills |
| Semantic Similarity | `30%` | `scikit-learn` TF-IDF (`ngram_range=(1,2)`, sublinear TF) cosine similarity |
| Experience Fit | `20%` | Extracted years of experience vs. job minimum experience |

## Key Features

- **Job Description Manager:** Create, edit, delete, and switch between job roles. Updating a role automatically re-scores all existing candidates.
- **Bulk Resume Upload:** Drag-and-drop multiple `.pdf` and `.docx` resumes at once. Extracts name, email, phone, skills, education, experience years, and summary.
- **Interactive Recruiter Dashboard:**
  - KPI summary cards (`Screened Resumes`, `Shortlisted`, `Average Match`, `Top Candidate`).
  - Ranked leaderboard table with match score bars, matched vs. missing skill tags, status filter pills (`All`, `Shortlisted`, `Pending`, `Rejected`), search, sorting, and quick shortlist/reject buttons.
  - Slide-out candidate drawer with full score breakdown, recruiter notes, resume download, and raw extracted text preview.
  - One-click **CSV Export** and built-in **Swagger API Docs** at `/docs`.
- **Rich First-Run Seed Data:** Automatically pre-seeds 2 roles (*Senior Full-Stack Engineer* and *Machine Learning Engineer (NLP)*) and 8 realistic pre-scored candidates with downloadable `.docx` artifacts.

## Local Setup

### 1. Backend (FastAPI)

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive API documentation is available at `http://localhost:8000/docs`.

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api`, `/docs`, and `/openapi.json` to the FastAPI backend on port `8000`.

## Enabling Cloud Storage (AWS S3 or GCS)

`backend/storage_service.py` abstracts file persistence so the app runs locally out of the box and switches to cloud object storage via `.env`:

1. Copy `.env.example` to `.env`.
2. For **AWS S3**: install `boto3`, set `STORAGE_BACKEND="s3"`, and fill in `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, and `AWS_S3_BUCKET`.
3. For **Google Cloud Storage**: install `google-cloud-storage`, set `STORAGE_BACKEND="gcs"`, and fill in `GCS_BUCKET_NAME` and `GOOGLE_APPLICATION_CREDENTIALS`.

## Core REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health, storage backend, and DB counts |
| `GET` | `/api/jobs` | List all roles with screening stats |
| `POST` | `/api/jobs` | Create a new job description |
| `PUT` | `/api/jobs/{job_id}` | Update a job and auto re-score candidates |
| `DELETE` | `/api/jobs/{job_id}` | Delete a role and its resumes |
| `GET` | `/api/jobs/{job_id}/candidates` | Ranked leaderboard + KPIs (supports `status`, `search`, `sort`) |
| `POST` | `/api/jobs/{job_id}/upload` | Bulk upload `.pdf` / `.docx` resumes |
| `POST` | `/api/jobs/{job_id}/rescore` | Re-score all candidates for a job |
| `PATCH` | `/api/candidates/{id}` | Update status (`Pending` / `Shortlisted` / `Rejected`) or notes |
| `GET` | `/api/candidates/{id}/resume` | Download original stored resume |
| `GET` | `/api/jobs/{job_id}/export-csv` | Export ranked candidates to CSV |
