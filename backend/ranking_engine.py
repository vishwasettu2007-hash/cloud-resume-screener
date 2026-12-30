"""TF-IDF cosine similarity + skill overlap + experience fit ranking engine."""

from __future__ import annotations

from typing import List

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .config import settings
from .resume_parser import extract_skills, match_required_skills


def compute_tfidf_similarity(job_text: str, resume_text: str) -> float:
    """Return raw TF-IDF cosine similarity in [0.0, 1.0]."""
    job_clean = (job_text or "").strip()
    resume_clean = (resume_text or "").strip()
    if not job_clean or not resume_clean:
        return 0.0

    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2),
        sublinear_tf=True,
        max_features=5000,
    )
    try:
        matrix = vectorizer.fit_transform([job_clean, resume_clean])
        score = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
        return max(0.0, min(1.0, score))
    except ValueError:
        return 0.0


def scale_semantic_score(raw_cosine: float) -> float:
    """Map raw TF-IDF cosine similarity (typically 0.05-0.55) to a readable 0-100 score."""
    if raw_cosine <= 0:
        return 0.0
    # Smooth calibrated scaling so strong domain alignment reaches 85-98%
    scaled = (raw_cosine / 0.45) * 100.0
    return round(max(0.0, min(100.0, scaled)), 1)


def compute_experience_score(candidate_years: float, min_experience: float) -> float:
    """Compute experience fit score (0-100) comparing candidate vs required years."""
    if min_experience <= 0:
        return 100.0
    if candidate_years >= min_experience:
        return 100.0
    if candidate_years <= 0:
        return 15.0
    ratio = candidate_years / min_experience
    return round(max(15.0, min(100.0, ratio * 100.0)), 1)


def score_candidate_against_job(
    resume_text: str,
    candidate_experience_years: float,
    job_title: str,
    job_description: str,
    required_skills: List[str],
    min_experience: float,
) -> dict:
    """Evaluate a candidate against a job and return scores + matched/missing skills."""
    extracted_skills = extract_skills(resume_text, extra_targets=required_skills)
    matched_skills, missing_skills = match_required_skills(
        resume_text, extracted_skills, required_skills
    )

    skills_blob = " ".join(required_skills * 2)
    job_corpus = f"{job_title}\n{job_title}\n{skills_blob}\n{job_description}"
    raw_cosine = compute_tfidf_similarity(job_corpus, resume_text)
    semantic_score = scale_semantic_score(raw_cosine)

    if required_skills:
        skill_score = round((len(matched_skills) / len(required_skills)) * 100.0, 1)
    else:
        skill_score = semantic_score

    experience_score = compute_experience_score(
        candidate_experience_years, min_experience
    )

    w_skill = settings.WEIGHT_SKILL
    w_sem = settings.WEIGHT_SEMANTIC
    w_exp = settings.WEIGHT_EXPERIENCE
    total_weight = w_skill + w_sem + w_exp or 1.0

    weighted_total = (
        skill_score * w_skill
        + semantic_score * w_sem
        + experience_score * w_exp
    ) / total_weight

    return {
        "extracted_skills": extracted_skills,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "skill_score": skill_score,
        "semantic_score": semantic_score,
        "experience_score": experience_score,
        "raw_cosine_similarity": round(raw_cosine, 4),
        "match_score": round(max(0.0, min(100.0, weighted_total)), 1),
    }
