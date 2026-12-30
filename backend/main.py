"""TalentRank — Cloud-Based Resume Screening & Candidate Ranking FastAPI Backend."""

from __future__ import annotations

import csv
import io
import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .models import Candidate, Job
from .ranking_engine import score_candidate_against_job
from .resume_parser import extract_text_from_bytes, parse_resume_text
from .schemas import (
    BulkUploadResponse,
    CandidateOut,
    CandidateUpdate,
    JobCandidatesResponse,
    JobCreate,
    JobOut,
    JobUpdate,
    KpiSummary,
    ScoreBreakdown,
    UploadFileError,
)
from .seed import seed_database
from .storage_service import storage_service


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "REST API for TalentRank — a cloud-ready resume screening, parsing, "
        "and TF-IDF candidate ranking platform."
    ),
    docs_url="/docs",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS or ["*"],
    allow_credentials=False if "*" in settings.CORS_ORIGINS else True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _serialize_job(job: Job) -> JobOut:
    cands = job.candidates or []
    total = len(cands)
    shortlisted = sum(1 for c in cands if c.status == "Shortlisted")
    pending = sum(1 for c in cands if c.status == "Pending")
    rejected = sum(1 for c in cands if c.status == "Rejected")
    avg_score = round(sum(c.match_score for c in cands) / total, 1) if total else 0.0
    top_score = round(max((c.match_score for c in cands), default=0.0), 1)

    return JobOut(
        id=job.id,
        title=job.title,
        department=job.department,
        location=job.location,
        employment_type=job.employment_type,
        required_skills=job.required_skills or [],
        min_experience=job.min_experience,
        description=job.description,
        candidate_count=total,
        shortlisted_count=shortlisted,
        pending_count=pending,
        rejected_count=rejected,
        avg_score=avg_score,
        top_score=top_score,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


def _serialize_candidate(cand: Candidate) -> CandidateOut:
    breakdown = ScoreBreakdown(
        skill_score=cand.skill_score,
        skill_weight=settings.WEIGHT_SKILL,
        semantic_score=cand.semantic_score,
        semantic_weight=settings.WEIGHT_SEMANTIC,
        experience_score=cand.experience_score,
        experience_weight=settings.WEIGHT_EXPERIENCE,
        raw_cosine_similarity=cand.raw_cosine_similarity,
        weighted_total=cand.match_score,
    )
    return CandidateOut(
        id=cand.id,
        job_id=cand.job_id,
        name=cand.name,
        email=cand.email or "",
        phone=cand.phone or "",
        education=cand.education or "Not specified",
        experience_years=cand.experience_years,
        extracted_skills=cand.extracted_skills or [],
        matched_skills=cand.matched_skills or [],
        missing_skills=cand.missing_skills or [],
        match_score=cand.match_score,
        skill_score=cand.skill_score,
        semantic_score=cand.semantic_score,
        experience_score=cand.experience_score,
        raw_cosine_similarity=cand.raw_cosine_similarity,
        summary=cand.summary or "",
        resume_text=cand.resume_text or "",
        file_name=cand.file_name,
        storage_backend=cand.storage_backend,
        status=cand.status,
        notes=cand.notes or "",
        score_breakdown=breakdown,
        created_at=cand.created_at,
        updated_at=cand.updated_at,
    )


def _rescore_job_candidates(db: Session, job: Job) -> int:
    count = 0
    for cand in job.candidates:
        scores = score_candidate_against_job(
            resume_text=cand.resume_text or "",
            candidate_experience_years=cand.experience_years,
            job_title=job.title,
            job_description=job.description,
            required_skills=job.required_skills or [],
            min_experience=job.min_experience,
        )
        cand.extracted_skills = scores["extracted_skills"]
        cand.matched_skills = scores["matched_skills"]
        cand.missing_skills = scores["missing_skills"]
        cand.skill_score = scores["skill_score"]
        cand.semantic_score = scores["semantic_score"]
        cand.experience_score = scores["experience_score"]
        cand.raw_cosine_similarity = scores["raw_cosine_similarity"]
        cand.match_score = scores["match_score"]
        count += 1
    db.commit()
    return count


@app.get("/api/health", tags=["System"])
def health_check(db: Session = Depends(get_db)):
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "storage_backend": storage_service.backend_name,
        "jobs_count": db.query(Job).count(),
        "candidates_count": db.query(Candidate).count(),
        "scoring_weights": {
            "skill": settings.WEIGHT_SKILL,
            "semantic": settings.WEIGHT_SEMANTIC,
            "experience": settings.WEIGHT_EXPERIENCE,
        },
    }


@app.get("/api/jobs", response_model=List[JobOut], tags=["Jobs"])
def list_jobs(db: Session = Depends(get_db)):
    jobs = db.query(Job).order_by(Job.created_at.desc()).all()
    return [_serialize_job(job) for job in jobs]


@app.get("/api/jobs/{job_id}", response_model=JobOut, tags=["Jobs"])
def get_job(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return _serialize_job(job)


@app.post(
    "/api/jobs",
    response_model=JobOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Jobs"],
)
def create_job(payload: JobCreate, db: Session = Depends(get_db)):
    job = Job(
        title=payload.title.strip(),
        department=payload.department.strip(),
        location=payload.location.strip(),
        employment_type=payload.employment_type.strip(),
        required_skills=payload.required_skills,
        min_experience=payload.min_experience,
        description=payload.description.strip(),
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return _serialize_job(job)


@app.put("/api/jobs/{job_id}", response_model=JobOut, tags=["Jobs"])
def update_job(job_id: int, payload: JobUpdate, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(job, field, value)

    db.commit()
    db.refresh(job)

    # Re-score all candidates whenever job criteria change
    if any(
        k in updates
        for k in ("title", "description", "required_skills", "min_experience")
    ):
        _rescore_job_candidates(db, job)
        db.refresh(job)

    return _serialize_job(job)


@app.delete("/api/jobs/{job_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Jobs"])
def delete_job(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    for cand in job.candidates:
        storage_service.delete_file(cand.file_path)
    db.delete(job)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/jobs/{job_id}/rescore", tags=["Jobs"])
def rescore_job(job_id: int, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    rescored = _rescore_job_candidates(db, job)
    return {"job_id": job_id, "rescored_count": rescored}


@app.get(
    "/api/jobs/{job_id}/candidates",
    response_model=JobCandidatesResponse,
    tags=["Candidates"],
)
def list_job_candidates(
    job_id: int,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    sort: str = Query(default="score_desc"),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    all_candidates = list(job.candidates or [])
    total = len(all_candidates)
    shortlisted = sum(1 for c in all_candidates if c.status == "Shortlisted")
    pending = sum(1 for c in all_candidates if c.status == "Pending")
    rejected = sum(1 for c in all_candidates if c.status == "Rejected")
    avg_score = (
        round(sum(c.match_score for c in all_candidates) / total, 1) if total else 0.0
    )
    top_cand = max(all_candidates, key=lambda c: c.match_score, default=None)

    kpis = KpiSummary(
        total_screened=total,
        shortlisted_count=shortlisted,
        pending_count=pending,
        rejected_count=rejected,
        avg_match_score=avg_score,
        top_candidate_score=top_cand.match_score if top_cand else 0.0,
        top_candidate_name=top_cand.name if top_cand else None,
    )

    filtered = all_candidates
    if status_filter and status_filter.lower() != "all":
        filtered = [
            c for c in filtered if c.status.lower() == status_filter.strip().lower()
        ]
    if search and search.strip():
        q = search.strip().lower()
        filtered = [
            c
            for c in filtered
            if q in (c.name or "").lower()
            or q in (c.email or "").lower()
            or q in (c.education or "").lower()
            or q in (c.file_name or "").lower()
            or any(q in s.lower() for s in (c.extracted_skills or []))
            or any(q in s.lower() for s in (c.matched_skills or []))
        ]

    if sort == "score_asc":
        filtered.sort(key=lambda c: c.match_score)
    elif sort == "exp_desc":
        filtered.sort(key=lambda c: (c.experience_years, c.match_score), reverse=True)
    elif sort == "newest":
        filtered.sort(key=lambda c: c.created_at, reverse=True)
    elif sort == "name_asc":
        filtered.sort(key=lambda c: (c.name or "").lower())
    else:
        filtered.sort(key=lambda c: c.match_score, reverse=True)

    return JobCandidatesResponse(
        job=_serialize_job(job),
        kpis=kpis,
        candidates=[_serialize_candidate(c) for c in filtered],
    )


@app.post(
    "/api/jobs/{job_id}/upload",
    response_model=BulkUploadResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Candidates"],
)
async def upload_resumes(
    job_id: int,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    created_candidates: List[Candidate] = []
    errors: List[UploadFileError] = []

    for upload in files:
        filename = upload.filename or "resume"
        ext = Path(filename).suffix.lower()
        if ext not in settings.ALLOWED_EXTENSIONS:
            errors.append(
                UploadFileError(
                    file_name=filename,
                    error="Unsupported file type. Please upload .pdf or .docx resumes.",
                )
            )
            continue

        try:
            content = await upload.read()
            if not content:
                raise ValueError("Uploaded file is empty.")
            if len(content) > max_bytes:
                raise ValueError(
                    f"File exceeds {settings.MAX_UPLOAD_SIZE_MB} MB limit."
                )

            text = extract_text_from_bytes(filename, content)
            if len(text.strip()) < 20:
                raise ValueError(
                    "Could not extract readable text from this document (possibly a scanned image PDF)."
                )

            storage_key, safe_name = storage_service.save_file(
                job.id, filename, content
            )
            parsed = parse_resume_text(
                text, safe_name, required_skills=job.required_skills or []
            )
            scores = score_candidate_against_job(
                resume_text=text,
                candidate_experience_years=parsed["experience_years"],
                job_title=job.title,
                job_description=job.description,
                required_skills=job.required_skills or [],
                min_experience=job.min_experience,
            )

            candidate = Candidate(
                job_id=job.id,
                name=parsed["name"],
                email=parsed["email"],
                phone=parsed["phone"],
                education=parsed["education"],
                experience_years=parsed["experience_years"],
                extracted_skills=scores["extracted_skills"],
                matched_skills=scores["matched_skills"],
                missing_skills=scores["missing_skills"],
                match_score=scores["match_score"],
                skill_score=scores["skill_score"],
                semantic_score=scores["semantic_score"],
                experience_score=scores["experience_score"],
                raw_cosine_similarity=scores["raw_cosine_similarity"],
                summary=parsed["summary"],
                resume_text=text,
                file_name=safe_name,
                file_path=storage_key,
                storage_backend=storage_service.backend_name,
                status="Pending",
                notes="",
            )
            db.add(candidate)
            db.flush()
            created_candidates.append(candidate)
        except Exception as exc:
            errors.append(UploadFileError(file_name=filename, error=str(exc)))

    if created_candidates:
        db.commit()
        for cand in created_candidates:
            db.refresh(cand)

    created_candidates.sort(key=lambda c: c.match_score, reverse=True)
    return BulkUploadResponse(
        uploaded_count=len(created_candidates),
        failed_count=len(errors),
        candidates=[_serialize_candidate(c) for c in created_candidates],
        errors=errors,
    )


@app.get(
    "/api/candidates/{candidate_id}",
    response_model=CandidateOut,
    tags=["Candidates"],
)
def get_candidate(candidate_id: int, db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found.")
    return _serialize_candidate(cand)


@app.patch(
    "/api/candidates/{candidate_id}",
    response_model=CandidateOut,
    tags=["Candidates"],
)
def update_candidate(
    candidate_id: int, payload: CandidateUpdate, db: Session = Depends(get_db)
):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "status" in updates and updates["status"] is not None:
        cand.status = updates["status"]
    if "notes" in updates and updates["notes"] is not None:
        cand.notes = updates["notes"]

    db.commit()
    db.refresh(cand)
    return _serialize_candidate(cand)


@app.delete(
    "/api/candidates/{candidate_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Candidates"],
)
def delete_candidate(candidate_id: int, db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found.")
    storage_service.delete_file(cand.file_path)
    db.delete(cand)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/candidates/{candidate_id}/resume", tags=["Candidates"])
def download_candidate_resume(candidate_id: int, db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found.")
    try:
        file_bytes = storage_service.get_file_bytes(cand.file_path)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Stored resume file not found.")

    mime_type, _ = mimetypes.guess_type(cand.file_name)
    return Response(
        content=file_bytes,
        media_type=mime_type or "application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{cand.file_name}"'
        },
    )


@app.get("/api/jobs/{job_id}/export-csv", tags=["Export"])
def export_candidates_csv(
    job_id: int,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")

    candidates = list(job.candidates or [])
    if status_filter and status_filter.lower() != "all":
        candidates = [
            c for c in candidates if c.status.lower() == status_filter.strip().lower()
        ]
    candidates.sort(key=lambda c: c.match_score, reverse=True)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Rank",
            "Name",
            "Email",
            "Phone",
            "Status",
            "Match Score (%)",
            "Skill Score (%)",
            "Semantic Score (%)",
            "Experience Score (%)",
            "Experience (Years)",
            "Education",
            "Matched Skills",
            "Missing Skills",
            "All Extracted Skills",
            "File Name",
            "Notes",
        ]
    )
    for idx, c in enumerate(candidates, start=1):
        writer.writerow(
            [
                idx,
                c.name,
                c.email or "",
                c.phone or "",
                c.status,
                c.match_score,
                c.skill_score,
                c.semantic_score,
                c.experience_score,
                c.experience_years,
                c.education or "",
                ", ".join(c.matched_skills or []),
                ", ".join(c.missing_skills or []),
                ", ".join(c.extracted_skills or []),
                c.file_name,
                (c.notes or "").replace("\n", " "),
            ]
        )

    output.seek(0)
    slug = "".join(ch if ch.isalnum() else "_" for ch in job.title.lower()).strip("_")
    filename = f"talentrank_{slug or 'candidates'}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# --- Serve built React (Vite) production bundle from frontend/dist ---
FRONTEND_DIST = (Path(__file__).resolve().parent.parent / "frontend" / "dist").resolve()

if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str):
        # Never swallow API or OpenAPI/docs routes
        if full_path.startswith("api/") or full_path in {
            "api",
            "docs",
            "redoc",
            "openapi.json",
        }:
            raise HTTPException(status_code=404, detail="Not found.")

        if full_path:
            candidate_file = (FRONTEND_DIST / full_path).resolve()
            if (
                str(candidate_file).startswith(str(FRONTEND_DIST))
                and candidate_file.is_file()
            ):
                return FileResponse(str(candidate_file))

        index_file = FRONTEND_DIST / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found.")

