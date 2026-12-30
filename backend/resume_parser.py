"""Resume text extraction and structured entity parser (pypdf + python-docx).

Extracts candidate name, email, phone, education, years of experience, skills,
and a concise summary without requiring any paid external LLM APIs.
"""

from __future__ import annotations

import io
import re
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Set

from docx import Document
from pypdf import PdfReader

# Canonical skill -> lowercase alias patterns for accurate extraction & matching
SKILL_TAXONOMY: Dict[str, List[str]] = {
    # Languages
    "Python": ["python", "py"],
    "JavaScript": ["javascript", "js", "es6", "ecmascript"],
    "TypeScript": ["typescript", "ts"],
    "Java": ["java"],
    "C++": ["c++", "cpp"],
    "C#": ["c#", "csharp", "c sharp"],
    "Go": ["golang", "go language"],
    "Rust": ["rust"],
    "SQL": ["sql", "t-sql", "pl/sql"],
    "R": ["r language", "rstudio"],
    "PHP": ["php"],
    "Ruby": ["ruby", "ruby on rails"],
    "Swift": ["swift"],
    "Kotlin": ["kotlin"],
    "Scala": ["scala"],
    "Bash": ["bash", "shell scripting", "shell"],
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3", "scss", "sass"],
    # Frontend
    "React": ["react", "react.js", "reactjs"],
    "Next.js": ["next.js", "nextjs"],
    "Vue.js": ["vue", "vue.js", "vuejs"],
    "Angular": ["angular", "angularjs"],
    "Tailwind CSS": ["tailwind", "tailwind css", "tailwindcss"],
    "Redux": ["redux", "redux toolkit"],
    "Vite": ["vite"],
    "Webpack": ["webpack"],
    "GraphQL": ["graphql", "apollo"],
    # Backend & APIs
    "FastAPI": ["fastapi", "fast api"],
    "Django": ["django", "django rest framework", "drf"],
    "Flask": ["flask"],
    "Node.js": ["node.js", "nodejs", "node js"],
    "Express": ["express", "express.js", "expressjs"],
    "Spring Boot": ["spring boot", "springboot", "spring framework"],
    "REST APIs": ["rest api", "rest apis", "restful", "restful apis", "rest"],
    "gRPC": ["grpc"],
    "Microservices": ["microservices", "microservice architecture"],
    "WebSockets": ["websocket", "websockets"],
    "Celery": ["celery"],
    # Databases & Caching
    "PostgreSQL": ["postgresql", "postgres", "psql"],
    "MySQL": ["mysql"],
    "SQLite": ["sqlite", "sqlite3"],
    "MongoDB": ["mongodb", "mongo"],
    "Redis": ["redis"],
    "Elasticsearch": ["elasticsearch", "elastic search"],
    "DynamoDB": ["dynamodb"],
    "Snowflake": ["snowflake"],
    "BigQuery": ["bigquery"],
    # Cloud & DevOps
    "AWS": ["aws", "amazon web services", "ec2", "s3", "lambda", "ecs", "eks", "rds"],
    "GCP": ["gcp", "google cloud", "google cloud platform", "cloud run", "gke"],
    "Azure": ["azure", "microsoft azure", "aks"],
    "Docker": ["docker", "containerization", "containers", "dockerfile"],
    "Kubernetes": ["kubernetes", "k8s", "helm"],
    "Terraform": ["terraform", "iac"],
    "CI/CD": ["ci/cd", "cicd", "github actions", "gitlab ci", "jenkins", "circleci"],
    "Linux": ["linux", "ubuntu", "debian"],
    "Nginx": ["nginx"],
    "Git": ["git", "github", "gitlab", "bitbucket"],
    # Data Science & AI / ML
    "Machine Learning": ["machine learning", "ml"],
    "Deep Learning": ["deep learning", "neural networks", "cnn", "rnn"],
    "NLP": ["nlp", "natural language processing", "text mining", "named entity recognition", "ner"],
    "LLMs": ["llm", "llms", "large language models", "rag", "langchain", "openai", "transformers"],
    "Scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
    "PyTorch": ["pytorch", "torch"],
    "TensorFlow": ["tensorflow", "keras"],
    "Hugging Face": ["hugging face", "huggingface", "transformers"],
    "Pandas": ["pandas"],
    "NumPy": ["numpy"],
    "SpaCy": ["spacy"],
    "NLTK": ["nltk"],
    "OpenCV": ["opencv", "computer vision"],
    "MLOps": ["mlops", "mlflow", "kubeflow", "weights & biases", "model deployment"],
    "Airflow": ["airflow", "apache airflow"],
    "Spark": ["spark", "pyspark", "apache spark"],
    "Kafka": ["kafka", "apache kafka"],
    "Tableau": ["tableau"],
    "Power BI": ["power bi", "powerbi"],
    # Testing & Practices
    "Pytest": ["pytest", "unit testing"],
    "Jest": ["jest", "vitest", "cypress", "playwright"],
    "Agile": ["agile", "scrum", "kanban"],
    "System Design": ["system design", "distributed systems", "scalability"],
    "OAuth": ["oauth", "oauth2", "jwt", "rbac", "sso"],
    "Prometheus": ["prometheus", "grafana", "datadog", "observability"],
    "Jira": ["jira"],
    "Figma": ["figma"],
}

ALIAS_TO_CANONICAL: Dict[str, str] = {}
for canonical, aliases in SKILL_TAXONOMY.items():
    ALIAS_TO_CANONICAL[canonical.lower()] = canonical
    for alias in aliases:
        ALIAS_TO_CANONICAL[alias.lower()] = canonical


def canonicalize_skill(skill: str) -> str:
    cleaned = skill.strip()
    return ALIAS_TO_CANONICAL.get(cleaned.lower(), cleaned)


def _skill_pattern(term: str) -> re.Pattern:
    escaped = re.escape(term)
    # Use symbol-safe boundaries so terms like C++, C#, Node.js, CI/CD match properly
    return re.compile(rf"(?<![A-Za-z0-9_]){escaped}(?![A-Za-z0-9_])", re.IGNORECASE)


# Pre-compile patterns for speed
_COMPILED_SKILL_PATTERNS: List[tuple[str, List[re.Pattern]]] = [
    (canonical, [_skill_pattern(a) for a in set([canonical.lower(), *aliases])])
    for canonical, aliases in SKILL_TAXONOMY.items()
]


def extract_text_from_bytes(filename: str, content: bytes) -> str:
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        reader = PdfReader(io.BytesIO(content))
        pages = []
        for page in reader.pages:
            page_text = page.extract_text() or ""
            if page_text.strip():
                pages.append(page_text)
        return "\n".join(pages).strip()
    if ext == ".docx":
        doc = Document(io.BytesIO(content))
        parts: List[str] = []
        for para in doc.paragraphs:
            if para.text.strip():
                parts.append(para.text.strip())
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(
                    cell.text.strip() for cell in row.cells if cell.text.strip()
                )
                if row_text:
                    parts.append(row_text)
        return "\n".join(parts).strip()
    if ext == ".txt":
        return content.decode("utf-8", errors="ignore").strip()
    raise ValueError(f"Unsupported file format: {ext}. Upload .pdf or .docx files.")


def extract_skills(text: str, extra_targets: List[str] | None = None) -> List[str]:
    """Extract canonical skills present in text, plus any custom job-specific skills."""
    found: List[str] = []
    seen_lower: Set[str] = set()

    for canonical, patterns in _COMPILED_SKILL_PATTERNS:
        # Avoid false-positive matches on 2-letter 'py' or 'js' / 'ts' inside odd tokens
        if canonical == "Python":
            matched = any(p.search(text) for p in [_skill_pattern("python")])
        else:
            matched = any(p.search(text) for p in patterns)
        if matched and canonical.lower() not in seen_lower:
            found.append(canonical)
            seen_lower.add(canonical.lower())

    if extra_targets:
        for target in extra_targets:
            t_clean = target.strip()
            if not t_clean or t_clean.lower() in seen_lower:
                continue
            if _skill_pattern(t_clean).search(text):
                found.append(t_clean)
                seen_lower.add(t_clean.lower())

    return sorted(found, key=str.lower)


def match_required_skills(
    resume_text: str, extracted_skills: List[str], required_skills: List[str]
) -> tuple[List[str], List[str]]:
    """Return (matched_skills, missing_skills) preserving required_skills order."""
    extracted_lower = {s.lower() for s in extracted_skills}
    matched: List[str] = []
    missing: List[str] = []

    for req in required_skills:
        req_clean = req.strip()
        if not req_clean:
            continue
        canonical = canonicalize_skill(req_clean)
        aliases = SKILL_TAXONOMY.get(canonical, [])
        is_hit = (
            req_clean.lower() in extracted_lower
            or canonical.lower() in extracted_lower
            or _skill_pattern(req_clean).search(resume_text) is not None
            or any(_skill_pattern(a).search(resume_text) is not None for a in aliases)
        )
        if is_hit:
            matched.append(req_clean)
        else:
            missing.append(req_clean)

    return matched, missing


EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(
    r"(?:(?:\+|00)\d{1,3}[\s.\-]?)?(?:\(?\d{2,5}\)?[\s.\-]?)\d{3,5}[\s.\-]?\d{3,5}"
)

SKIP_NAME_WORDS = {
    "resume",
    "curriculum",
    "vitae",
    "cv",
    "profile",
    "summary",
    "objective",
    "contact",
    "email",
    "phone",
    "linkedin",
    "github",
    "portfolio",
    "experience",
    "education",
    "skills",
    "projects",
    "page",
}


def extract_name(text: str, fallback_filename: str = "") -> str:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    for line in lines[:8]:
        # Remove leading decorators like pipes/bullets
        candidate = re.sub(r"^[•|*\-\s]+", "", line).strip()
        # Handle "Name | Role" or "Name - Role"
        if "|" in candidate:
            candidate = candidate.split("|", 1)[0].strip()
        if " - " in candidate and len(candidate.split(" - ")[0].split()) <= 4:
            candidate = candidate.split(" - ", 1)[0].strip()
        if EMAIL_RE.search(candidate) or "http" in candidate.lower() or "www." in candidate.lower():
            continue
        if re.search(r"\d{3,}", candidate):
            continue
        words = candidate.split()
        if 1 < len(words) <= 4:
            if any(w.lower().strip(",.:") in SKIP_NAME_WORDS for w in words):
                continue
            if all(re.match(r"^[A-Za-z][A-Za-z.'\-]*$", w) for w in words):
                return " ".join(w.capitalize() if w.isupper() else w for w in words)

    # Fallback from filename
    stem = Path(fallback_filename).stem
    stem = re.sub(r"(?i)\b(resume|cv|updated|final|v\d+)\b", "", stem)
    stem = re.sub(r"[_\-.]+", " ", stem).strip()
    if stem:
        return " ".join(word.capitalize() for word in stem.split()[:4])
    return "Unknown Candidate"


def extract_email(text: str) -> str:
    m = EMAIL_RE.search(text)
    return m.group(0).lower() if m else ""


def extract_phone(text: str) -> str:
    for m in PHONE_RE.finditer(text):
        raw = m.group(0).strip()
        digits = re.sub(r"\D", "", raw)
        # Filter out year ranges like 2020-2024 or short numbers
        if 10 <= len(digits) <= 13:
            if re.match(r"^(19|20)\d{2}[\s.\-]+(19|20)\d{2}$", raw):
                continue
            return raw
    return ""


EXPERIENCE_PATTERNS = [
    re.compile(
        r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:professional\s+|hands-on\s+|relevant\s+|industry\s+|software\s+|work\s+)?experience",
        re.IGNORECASE,
    ),
    re.compile(
        r"experience\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)",
        re.IGNORECASE,
    ),
    re.compile(r"over\s+(\d+(?:\.\d+)?)\s*(?:years?|yrs?)", re.IGNORECASE),
]

DATE_RANGE_RE = re.compile(
    r"\b((?:19|20)\d{2})\s*(?:[\-–—]|to)\s*((?:19|20)\d{2}|present|current|now)\b",
    re.IGNORECASE,
)


def extract_experience_years(text: str) -> float:
    explicit_values: List[float] = []
    for pattern in EXPERIENCE_PATTERNS:
        for match in pattern.finditer(text):
            try:
                val = float(match.group(1))
                if 0 <= val <= 40:
                    explicit_values.append(val)
            except ValueError:
                pass
    if explicit_values:
        return round(max(explicit_values), 1)

    # Estimate span from work history date ranges (focusing on experience lines)
    current_year = datetime.now().year
    years_seen: List[tuple[int, int]] = []
    for match in DATE_RANGE_RE.finditer(text):
        start_y = int(match.group(1))
        end_token = match.group(2).lower()
        end_y = current_year if end_token in {"present", "current", "now"} else int(end_token)
        if 1990 <= start_y <= current_year and start_y <= end_y <= current_year + 1:
            years_seen.append((start_y, end_y))

    if years_seen:
        # Take span across reasonable non-edu work history (cap at 25)
        span = max(end for _, end in years_seen) - min(start for start, _ in years_seen)
        # Avoid inflating if earliest range is clearly a bachelor's degree far earlier than work
        total_individual = sum(max(1, end - start) for start, end in years_seen)
        estimate = min(span, total_individual, 25)
        return round(float(max(0, estimate)), 1)

    return 0.0


DEGREE_RE = re.compile(
    r"(?i)\b("
    r"ph\.?d\.?|doctorate|"
    r"m\.?\s?tech\.?|m\.?\s?sc\.?|m\.?\s?s\.?(?:\s+in\s+[A-Za-z &]+)?|master(?:'s)?(?:\s+of\s+[A-Za-z &]+|\s+in\s+[A-Za-z &]+)?|mba|"
    r"b\.?\s?tech\.?|b\.?\s?e\.?|b\.?\s?sc\.?|b\.?\s?s\.?(?:\s+in\s+[A-Za-z &]+)?|bachelor(?:'s)?(?:\s+of\s+[A-Za-z &]+|\s+in\s+[A-Za-z &]+)?|"
    r"associate(?:'s)?\s+degree|diploma\s+in\s+[A-Za-z &]+"
    r")\b"
)


def extract_education(text: str) -> str:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    for idx, line in enumerate(lines):
        if len(line) > 160:
            continue
        if DEGREE_RE.search(line):
            cleaned = re.sub(r"\s+", " ", line).strip(" •|-")
            # Avoid accidentally matching generic phrases like "Bachelor's degree required"
            if any(w in cleaned.lower() for w in ["university", "institute", "college", "school", "iit", "nit", "bits", "state", "tech", "20", "19", "computer", "science", "engineering", "data", "business", "ai", "math"]):
                return cleaned[:180]
            # Append next line if it names a university
            if idx + 1 < len(lines) and any(
                w in lines[idx + 1].lower()
                for w in ["university", "institute", "college", "school", "iit", "nit", "bits"]
            ):
                return f"{cleaned}, {lines[idx + 1]}"[:180]
            return cleaned[:180]
    return "Not specified"


SUMMARY_HEADING_RE = re.compile(
    r"^(?:professional\s+summary|summary|profile|objective|about\s+me)\s*[:\-]?$",
    re.IGNORECASE,
)
NEXT_SECTION_RE = re.compile(
    r"^(?:experience|work\s+experience|employment|skills|technical\s+skills|education|projects|certifications|achievements|publications)\s*[:\-]?$",
    re.IGNORECASE,
)


def extract_summary(text: str, name: str, exp_years: float, skills: List[str]) -> str:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    for idx, line in enumerate(lines):
        if SUMMARY_HEADING_RE.match(line):
            snippet_lines = []
            for next_line in lines[idx + 1 : idx + 6]:
                if NEXT_SECTION_RE.match(next_line):
                    break
                snippet_lines.append(next_line)
            summary = " ".join(snippet_lines).strip()
            if len(summary) >= 35:
                return summary[:450]

    # Fallback: build concise factual summary from parsed signals
    top_skills = ", ".join(skills[:6]) if skills else "general technical tools"
    exp_label = f"{exp_years:g} years" if exp_years > 0 else "relevant"
    return (
        f"{name} brings {exp_label} of experience with hands-on exposure to "
        f"{top_skills}."
    )


def parse_resume_text(
    text: str, filename: str, required_skills: List[str] | None = None
) -> dict:
    name = extract_name(text, fallback_filename=filename)
    email = extract_email(text)
    phone = extract_phone(text)
    experience_years = extract_experience_years(text)
    education = extract_education(text)
    extracted_skills = extract_skills(text, extra_targets=required_skills)
    matched_skills, missing_skills = match_required_skills(
        text, extracted_skills, required_skills or []
    )
    summary = extract_summary(text, name, experience_years, extracted_skills)

    return {
        "name": name,
        "email": email,
        "phone": phone,
        "education": education,
        "experience_years": experience_years,
        "extracted_skills": extracted_skills,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "summary": summary,
        "resume_text": text,
    }
