from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


CandidateStatus = Literal["Pending", "Shortlisted", "Rejected"]


class JobBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    department: str = Field(default="Engineering", min_length=1, max_length=120)
    location: str = Field(default="Remote", min_length=1, max_length=160)
    employment_type: str = Field(default="Full-time", max_length=60)
    required_skills: list[str] = Field(default_factory=list)
    min_experience: float = Field(default=0.0, ge=0.0, le=50.0)
    description: str = Field(..., min_length=10)

    @field_validator("required_skills", mode="before")
    @classmethod
    def clean_skills(cls, value):
        if isinstance(value, str):
            value = [item.strip() for item in value.split(",")]
        if not isinstance(value, list):
            return []
        seen = set()
        cleaned = []
        for item in value:
            text = str(item).strip()
            if text and text.lower() not in seen:
                seen.add(text.lower())
                cleaned.append(text)
        return cleaned


class JobCreate(JobBase):
    pass


class JobUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    department: Optional[str] = Field(default=None, min_length=1, max_length=120)
    location: Optional[str] = Field(default=None, min_length=1, max_length=160)
    employment_type: Optional[str] = Field(default=None, max_length=60)
    required_skills: Optional[list[str]] = None
    min_experience: Optional[float] = Field(default=None, ge=0.0, le=50.0)
    description: Optional[str] = Field(default=None, min_length=10)

    @field_validator("required_skills", mode="before")
    @classmethod
    def clean_skills(cls, value):
        if value is None:
            return None
        if isinstance(value, str):
            value = [item.strip() for item in value.split(",")]
        seen = set()
        cleaned = []
        for item in value:
            text = str(item).strip()
            if text and text.lower() not in seen:
                seen.add(text.lower())
                cleaned.append(text)
        return cleaned


class JobOut(JobBase):
    id: int
    candidate_count: int = 0
    shortlisted_count: int = 0
    pending_count: int = 0
    rejected_count: int = 0
    avg_score: float = 0.0
    top_score: float = 0.0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ScoreBreakdown(BaseModel):
    skill_score: float
    skill_weight: float
    semantic_score: float
    semantic_weight: float
    experience_score: float
    experience_weight: float
    raw_cosine_similarity: float
    weighted_total: float


class CandidateOut(BaseModel):
    id: int
    job_id: int
    name: str
    email: str
    phone: str
    education: str
    experience_years: float
    extracted_skills: list[str]
    matched_skills: list[str]
    missing_skills: list[str]
    match_score: float
    skill_score: float
    semantic_score: float
    experience_score: float
    raw_cosine_similarity: float
    summary: str
    resume_text: str
    file_name: str
    storage_backend: str
    status: CandidateStatus
    notes: str
    score_breakdown: Optional[ScoreBreakdown] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CandidateUpdate(BaseModel):
    status: Optional[CandidateStatus] = None
    notes: Optional[str] = Field(default=None, max_length=4000)


class KpiSummary(BaseModel):
    total_screened: int
    shortlisted_count: int
    pending_count: int
    rejected_count: int
    avg_match_score: float
    top_candidate_score: float
    top_candidate_name: Optional[str] = None


class JobCandidatesResponse(BaseModel):
    job: JobOut
    kpis: KpiSummary
    candidates: list[CandidateOut]


class UploadFileError(BaseModel):
    file_name: str
    error: str


class BulkUploadResponse(BaseModel):
    uploaded_count: int
    failed_count: int
    candidates: list[CandidateOut]
    errors: list[UploadFileError]
