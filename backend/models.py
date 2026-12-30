from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Float,
    DateTime,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    department = Column(String(120), nullable=False, default="Engineering")
    location = Column(String(160), nullable=False, default="Remote")
    employment_type = Column(String(60), nullable=False, default="Full-time")
    required_skills = Column(JSON, nullable=False, default=list)
    min_experience = Column(Float, nullable=False, default=0.0)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    candidates = relationship(
        "Candidate",
        back_populates="job",
        cascade="all, delete-orphan",
        order_by="desc(Candidate.match_score)",
    )


class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(
        Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name = Column(String(200), nullable=False)
    email = Column(String(200), nullable=True, default="")
    phone = Column(String(80), nullable=True, default="")
    education = Column(String(300), nullable=True, default="Not specified")
    experience_years = Column(Float, nullable=False, default=0.0)

    extracted_skills = Column(JSON, nullable=False, default=list)
    matched_skills = Column(JSON, nullable=False, default=list)
    missing_skills = Column(JSON, nullable=False, default=list)

    match_score = Column(Float, nullable=False, default=0.0, index=True)
    skill_score = Column(Float, nullable=False, default=0.0)
    semantic_score = Column(Float, nullable=False, default=0.0)
    experience_score = Column(Float, nullable=False, default=0.0)
    raw_cosine_similarity = Column(Float, nullable=False, default=0.0)

    summary = Column(Text, nullable=True, default="")
    resume_text = Column(Text, nullable=True, default="")
    file_name = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    storage_backend = Column(String(32), nullable=False, default="local")

    status = Column(String(32), nullable=False, default="Pending", index=True)
    notes = Column(Text, nullable=True, default="")

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    job = relationship("Job", back_populates="candidates")
