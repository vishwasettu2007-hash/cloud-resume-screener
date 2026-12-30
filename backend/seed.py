"""Idempotent startup seeding with 2 sample jobs and 8 realistic pre-scored candidates."""

from __future__ import annotations

import io
from docx import Document
from sqlalchemy.orm import Session

from .models import Candidate, Job
from .ranking_engine import score_candidate_against_job
from .resume_parser import parse_resume_text
from .storage_service import storage_service


def _text_to_docx_bytes(text: str) -> bytes:
    """Create a real .docx resume artifact so downloads work identically to uploaded files."""
    doc = Document()
    for line in text.splitlines():
        doc.add_paragraph(line)
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


SAMPLE_JOBS = [
    {
        "title": "Senior Full-Stack Engineer",
        "department": "Engineering",
        "location": "Remote (India / US Overlap)",
        "employment_type": "Full-time",
        "min_experience": 4.0,
        "required_skills": [
            "Python",
            "FastAPI",
            "React",
            "TypeScript",
            "PostgreSQL",
            "Docker",
            "AWS",
            "REST APIs",
            "Redis",
            "Git",
        ],
        "description": (
            "We are looking for a Senior Full-Stack Engineer to architect and ship "
            "cloud-native SaaS products used by enterprise recruiting teams. You will "
            "design high-throughput Python and FastAPI microservices backed by PostgreSQL "
            "and Redis, build responsive React and TypeScript interfaces, and operate "
            "containerized workloads on AWS using Docker and CI/CD pipelines. Strong "
            "experience with REST APIs, distributed systems, automated testing, and Git "
            "workflows is essential. You will mentor engineers, collaborate closely with "
            "product designers, and own features end to end from system design to production observability."
        ),
        "candidates": [
            {
                "status": "Shortlisted",
                "notes": "Strong FastAPI + React production portfolio. Recommended for technical deep-dive.",
                "file_name": "Priya_Nair_Resume.docx",
                "text": """Priya Nair
priya.nair@example.com | +91 98450 32145 | Bengaluru, India

PROFESSIONAL SUMMARY
Senior Full-Stack Engineer with 6 years of experience architecting scalable SaaS web platforms using Python, FastAPI, React, TypeScript, and PostgreSQL. Proven track record deploying Dockerized microservices on AWS with Redis caching and automated CI/CD pipelines.

TECHNICAL SKILLS
Languages: Python, TypeScript, JavaScript, SQL, Bash
Backend: FastAPI, Django, Node.js, REST APIs, Celery, Microservices
Frontend: React, Next.js, Tailwind CSS, Redux, Vite
Cloud & Data: AWS (EC2, S3, RDS, Lambda), Docker, Kubernetes, PostgreSQL, Redis, Git, GitHub Actions, CI/CD, Linux

WORK EXPERIENCE
Senior Software Engineer — NimbusCloud Labs | 2022 - Present
- Led backend migration from monolithic Django to FastAPI microservices, cutting p95 REST API latency by 48%.
- Built an interactive React and TypeScript analytics dashboard serving 40k+ monthly active users.
- Designed PostgreSQL indexing strategies and Redis read-through caching for high-volume search workloads.
- Containerized 14 services with Docker and deployed on AWS ECS via GitHub Actions CI/CD.

Software Engineer — Meridian Digital | 2020 - 2022
- Developed customer billing APIs in Python and PostgreSQL with full Pytest coverage.
- Collaborated with design to deliver reusable React components and OAuth2/JWT authentication flows.

EDUCATION
B.Tech in Computer Science and Engineering, National Institute of Technology Surathkal (2016 - 2020)""",
            },
            {
                "status": "Shortlisted",
                "notes": "Solid systems design background and strong AWS + Docker fluency.",
                "file_name": "Daniel_Okafor_Resume.docx",
                "text": """Daniel Okafor
daniel.okafor@example.com | +1 (415) 890-4412 | Austin, TX

PROFESSIONAL SUMMARY
Full-stack software engineer with 5+ years of experience delivering high-availability web applications and distributed REST APIs. Experienced with Python, FastAPI, React, TypeScript, PostgreSQL, Docker, and AWS cloud infrastructure.

SKILLS
Python, TypeScript, JavaScript, React, FastAPI, Flask, Node.js, PostgreSQL, Redis, Docker, AWS, REST APIs, Git, Terraform, System Design, Pytest, Agile

EXPERIENCE
Full-Stack Engineer II — HarborPay Technologies | 2021 - Present
- Engineered multi-tenant REST APIs in FastAPI and PostgreSQL handling 12M daily requests.
- Implemented React + TypeScript reconciliation workflows with optimistic updates and real-time filters.
- Managed Docker builds, Terraform modules, and AWS S3/RDS infrastructure across staging and production.

Software Developer — Clearpath Systems | 2019 - 2021
- Built internal workflow dashboards using React, Flask, and SQL databases.
- Integrated Git code reviews and automated unit testing into sprint releases.

EDUCATION
B.S. in Computer Science, University of Texas at Austin (2015 - 2019)""",
            },
            {
                "status": "Pending",
                "notes": "Strong frontend & Node skills; limited FastAPI and Redis exposure.",
                "file_name": "Rohan_Kulkarni_Resume.docx",
                "text": """Rohan Kulkarni
rohan.kulkarni@example.com | +91 97654 11209 | Pune, India

SUMMARY
Product-focused Full-Stack Developer with 4 years of experience building responsive React and TypeScript applications paired with Python and Node.js backend services on AWS.

SKILLS
React, TypeScript, JavaScript, Next.js, Tailwind CSS, Node.js, Express, Python, Django, REST APIs, PostgreSQL, MongoDB, Docker, AWS, Git, Jest

EXPERIENCE
Software Engineer — Craftly Commerce | 2022 - Present
- Designed high-conversion storefront flows in React, Next.js, and TypeScript.
- Built REST APIs with Node.js and Python/Django backed by PostgreSQL.
- Containerized dev environments with Docker and deployed static assets to AWS S3.

Associate Software Engineer — VerveTech Solutions | 2021 - 2022
- Maintained client dashboards using React and JavaScript with Git version control.

EDUCATION
B.E. in Information Technology, Pune Institute of Computer Technology (2017 - 2021)""",
            },
            {
                "status": "Pending",
                "notes": "Backend heavy with FastAPI and Redis; would need ramp-up on React/TypeScript.",
                "file_name": "Elena_Morales_Resume.docx",
                "text": """Elena Morales
elena.morales@example.com | +1 (312) 555-0194 | Chicago, IL

PROFESSIONAL SUMMARY
Backend Engineer with 4.5 years of experience specializing in Python APIs, FastAPI microservices, PostgreSQL schema design, Redis queues, and Dockerized cloud deployments.

SKILLS
Python, FastAPI, Flask, SQL, PostgreSQL, Redis, Celery, Docker, Kubernetes, GCP, REST APIs, Git, Linux, Prometheus, Pytest

EXPERIENCE
Backend Engineer — SignalStack Data | 2021 - Present
- Built asynchronous ingestion pipelines with FastAPI, Celery, Redis, and PostgreSQL.
- Deployed containerized services on Kubernetes and GCP Cloud Run with Prometheus monitoring.
- Authored OpenAPI specifications and automated regression suites using Pytest.

Software Engineer — Lakefront Analytics | 2020 - 2021
- Developed internal reporting REST APIs in Python and SQL.

EDUCATION
M.S. in Software Engineering, DePaul University (2018 - 2020)""",
            },
            {
                "status": "Rejected",
                "notes": "Primarily junior frontend background; below minimum experience requirement.",
                "file_name": "Kabir_Verma_Resume.docx",
                "text": """Kabir Verma
kabir.verma@example.com | +91 98111 77654 | New Delhi, India

SUMMARY
Junior Frontend Developer with 1.5 years of experience creating marketing websites and responsive landing pages using HTML, CSS, JavaScript, and React.

SKILLS
HTML, CSS, JavaScript, React, Tailwind CSS, Git, Figma, Vite

EXPERIENCE
Frontend Developer — BrightPixel Studio | 2024 - Present
- Built responsive websites and reusable UI sections in React and Tailwind CSS.
- Partnered with UI designers in Figma to match typography and spacing specs.

Intern — WebSprout Media | 2023 - 2024
- Fixed CSS layout bugs and maintained static HTML/JS pages using Git.

EDUCATION
B.Tech in Electronics and Communication, Guru Gobind Singh Indraprastha University (2019 - 2023)""",
            },
        ],
    },
    {
        "title": "Machine Learning Engineer (NLP)",
        "department": "AI & Data Science",
        "location": "Bengaluru / Hybrid",
        "employment_type": "Full-time",
        "min_experience": 3.0,
        "required_skills": [
            "Python",
            "NLP",
            "Scikit-learn",
            "PyTorch",
            "FastAPI",
            "SQL",
            "Docker",
            "AWS",
            "TensorFlow",
            "MLOps",
        ],
        "description": (
            "Join our applied AI team to build production natural language processing (NLP) "
            "systems for document parsing, semantic candidate matching, and ranking. You will "
            "train and evaluate models in Python using Scikit-learn, PyTorch, and TensorFlow, "
            "ship inference APIs via FastAPI and Docker, orchestrate MLOps pipelines on AWS, "
            "and analyze model metrics and evaluation datasets using SQL. Experience with "
            "transformers, LLMs, feature engineering, and production monitoring is a strong plus."
        ),
        "candidates": [
            {
                "status": "Shortlisted",
                "notes": "Ideal NLP + FastAPI deployment experience with strong MLOps track record.",
                "file_name": "Ananya_Deshmukh_Resume.docx",
                "text": """Ananya Deshmukh
ananya.deshmukh@example.com | +91 99002 54321 | Bengaluru, India

PROFESSIONAL SUMMARY
Machine Learning Engineer with 5 years of experience shipping production NLP pipelines, semantic search, and ranking models. Fluent in Python, PyTorch, Scikit-learn, TensorFlow, FastAPI, Docker, AWS, and end-to-end MLOps.

SKILLS
Python, NLP, Machine Learning, Deep Learning, PyTorch, TensorFlow, Scikit-learn, Hugging Face, LLMs, SpaCy, FastAPI, SQL, PostgreSQL, Docker, Kubernetes, AWS, MLOps, MLflow, Pandas, NumPy

WORK EXPERIENCE
Senior ML Engineer — LexisAI Systems | 2022 - Present
- Built resume parsing and ranking pipelines combining Scikit-learn TF-IDF models with PyTorch transformer embeddings, lifting recruiter precision@10 by 29%.
- Deployed low-latency inference endpoints using FastAPI and Docker on AWS EKS with MLflow tracking.
- Designed automated MLOps retraining workflows and SQL evaluation dashboards.

Data Scientist — QuantLeaf Analytics | 2020 - 2022
- Developed multi-label text classifiers in TensorFlow and Scikit-learn for 2M+ support tickets.
- Engineered SQL feature pipelines and mentored two junior analysts.

EDUCATION
M.Tech in Artificial Intelligence, Indian Institute of Science Bengaluru (2018 - 2020)""",
            },
            {
                "status": "Pending",
                "notes": "Strong research and PyTorch fundamentals; light on AWS & TensorFlow.",
                "file_name": "Marcus_Chen_Resume.docx",
                "text": """Marcus Chen
marcus.chen@example.com | +1 (650) 442-8871 | San Jose, CA

SUMMARY
Applied NLP Engineer with 3.5 years of experience focused on information extraction, named entity recognition, and LLM evaluation using Python, PyTorch, Scikit-learn, and FastAPI.

SKILLS
Python, NLP, PyTorch, Scikit-learn, Hugging Face, LLMs, SpaCy, FastAPI, Docker, SQL, Pandas, NumPy, Git, GCP

EXPERIENCE
ML Engineer — VerbaLabs | 2022 - Present
- Trained NER and semantic similarity models in PyTorch and Scikit-learn for legal documents.
- Served models via FastAPI and Docker containers with automated unit tests.
- Analyzed error slices and annotation quality using SQL and Pandas.

Research Assistant — Stanford NLP Group | 2021 - 2022
- Benchmarked transformer encoders on retrieval-augmented classification tasks.

EDUCATION
M.S. in Computer Science, San Jose State University (2020 - 2022)""",
            },
            {
                "status": "Pending",
                "notes": "Good analytics & SQL background; transitioning into deep learning NLP.",
                "file_name": "Siddharth_Menon_Resume.docx",
                "text": """Siddharth Menon
siddharth.menon@example.com | +91 98201 33490 | Mumbai, India

PROFESSIONAL SUMMARY
Data Scientist with 3 years of experience building predictive analytics models, customer churn classifiers, and BI dashboards using Python, Scikit-learn, SQL, and Tableau.

SKILLS
Python, Scikit-learn, Machine Learning, SQL, PostgreSQL, Pandas, NumPy, Tableau, Power BI, Flask, Docker, AWS, Git

EXPERIENCE
Data Scientist — FinSight Advisory | 2022 - Present
- Developed credit risk and churn models using Scikit-learn and Python, improving AUC by 8%.
- Built automated SQL data marts and executive dashboards in Tableau and Power BI.
- Packaged scoring scripts in Docker and scheduled batch runs on AWS EC2.

Data Analyst — MetroRetail Group | 2021 - 2022
- Performed cohort analysis and weekly KPI reporting with SQL and Pandas.

EDUCATION
B.Tech in Data Science, VIT Vellore (2017 - 2021)""",
            },
        ],
    },
]


def seed_database(db: Session) -> None:
    """Seed sample jobs and pre-scored candidates only if the database is empty."""
    if db.query(Job).count() > 0:
        return

    for job_data in SAMPLE_JOBS:
        job = Job(
            title=job_data["title"],
            department=job_data["department"],
            location=job_data["location"],
            employment_type=job_data["employment_type"],
            min_experience=job_data["min_experience"],
            required_skills=job_data["required_skills"],
            description=job_data["description"],
        )
        db.add(job)
        db.flush()

        for cand_data in job_data["candidates"]:
            text = cand_data["text"].strip()
            file_name = cand_data["file_name"]
            docx_bytes = _text_to_docx_bytes(text)
            storage_key, safe_name = storage_service.save_file(
                job.id, file_name, docx_bytes
            )

            parsed = parse_resume_text(
                text, safe_name, required_skills=job.required_skills
            )
            scores = score_candidate_against_job(
                resume_text=text,
                candidate_experience_years=parsed["experience_years"],
                job_title=job.title,
                job_description=job.description,
                required_skills=job.required_skills,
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
                status=cand_data["status"],
                notes=cand_data["notes"],
            )
            db.add(candidate)

    db.commit()
