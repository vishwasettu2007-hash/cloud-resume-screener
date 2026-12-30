"""Abstracted cloud-ready storage layer for TalentRank resumes.

Uses local disk storage (backend/uploads/) by default so the app runs out of
the box without cloud credentials. Switch STORAGE_BACKEND to "s3" or "gcs"
in .env to persist resumes in AWS S3 or Google Cloud Storage.
"""

from __future__ import annotations

import re
import uuid
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Tuple

from .config import settings


def sanitize_filename(filename: str) -> str:
    """Keep only safe filename characters while preserving the extension."""
    name = Path(filename).name
    stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", Path(name).stem).strip("._") or "resume"
    ext = Path(name).suffix.lower()
    return f"{stem[:80]}{ext}"


class BaseStorageService(ABC):
    backend_name: str = "base"

    @abstractmethod
    def save_file(self, job_id: int, filename: str, content: bytes) -> Tuple[str, str]:
        """Persist bytes and return (storage_key, safe_filename)."""

    @abstractmethod
    def get_file_bytes(self, storage_key: str) -> bytes:
        """Retrieve raw bytes for a stored file key."""

    @abstractmethod
    def delete_file(self, storage_key: str) -> None:
        """Delete file if it exists (idempotent)."""


class LocalStorageService(BaseStorageService):
    backend_name = "local"

    def __init__(self, base_dir: Path | None = None):
        self.base_dir = (base_dir or settings.LOCAL_UPLOAD_DIR).resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _resolve_safe_path(self, storage_key: str) -> Path:
        target = (self.base_dir / storage_key).resolve()
        if not str(target).startswith(str(self.base_dir)):
            raise ValueError("Invalid storage key path traversal attempt.")
        return target

    def save_file(self, job_id: int, filename: str, content: bytes) -> Tuple[str, str]:
        safe_name = sanitize_filename(filename)
        unique_prefix = uuid.uuid4().hex[:10]
        storage_key = f"job_{job_id}/{unique_prefix}_{safe_name}"
        full_path = self._resolve_safe_path(storage_key)
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_bytes(content)
        return storage_key, safe_name

    def get_file_bytes(self, storage_key: str) -> bytes:
        full_path = self._resolve_safe_path(storage_key)
        if not full_path.exists():
            raise FileNotFoundError(f"Resume file not found: {storage_key}")
        return full_path.read_bytes()

    def delete_file(self, storage_key: str) -> None:
        try:
            full_path = self._resolve_safe_path(storage_key)
            if full_path.exists():
                full_path.unlink()
        except Exception:
            pass


class S3StorageService(BaseStorageService):
    """AWS S3 storage adapter (requires `pip install boto3` and .env credentials)."""

    backend_name = "s3"

    def __init__(self):
        if not settings.AWS_S3_BUCKET:
            raise RuntimeError(
                "AWS_S3_BUCKET must be set when STORAGE_BACKEND=s3."
            )
        try:
            import boto3  # type: ignore
        except ImportError as exc:
            raise RuntimeError(
                "Install boto3 (`pip install boto3`) to use AWS S3 storage."
            ) from exc

        self.bucket = settings.AWS_S3_BUCKET
        self.client = boto3.client(
            "s3",
            region_name=settings.AWS_REGION,
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID or None,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY or None,
        )

    def save_file(self, job_id: int, filename: str, content: bytes) -> Tuple[str, str]:
        safe_name = sanitize_filename(filename)
        storage_key = f"resumes/job_{job_id}/{uuid.uuid4().hex[:10]}_{safe_name}"
        self.client.put_object(Bucket=self.bucket, Key=storage_key, Body=content)
        return storage_key, safe_name

    def get_file_bytes(self, storage_key: str) -> bytes:
        response = self.client.get_object(Bucket=self.bucket, Key=storage_key)
        return response["Body"].read()

    def delete_file(self, storage_key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=storage_key)


class GCSStorageService(BaseStorageService):
    """Google Cloud Storage adapter (requires `pip install google-cloud-storage`)."""

    backend_name = "gcs"

    def __init__(self):
        if not settings.GCS_BUCKET_NAME:
            raise RuntimeError(
                "GCS_BUCKET_NAME must be set when STORAGE_BACKEND=gcs."
            )
        try:
            from google.cloud import storage  # type: ignore
        except ImportError as exc:
            raise RuntimeError(
                "Install google-cloud-storage to use GCS storage."
            ) from exc

        self.client = storage.Client()
        self.bucket = self.client.bucket(settings.GCS_BUCKET_NAME)

    def save_file(self, job_id: int, filename: str, content: bytes) -> Tuple[str, str]:
        safe_name = sanitize_filename(filename)
        storage_key = f"resumes/job_{job_id}/{uuid.uuid4().hex[:10]}_{safe_name}"
        blob = self.bucket.blob(storage_key)
        blob.upload_from_string(content)
        return storage_key, safe_name

    def get_file_bytes(self, storage_key: str) -> bytes:
        blob = self.bucket.blob(storage_key)
        return blob.download_as_bytes()

    def delete_file(self, storage_key: str) -> None:
        blob = self.bucket.blob(storage_key)
        if blob.exists():
            blob.delete()


def get_storage_service() -> BaseStorageService:
    backend = settings.STORAGE_BACKEND
    if backend == "s3":
        return S3StorageService()
    if backend == "gcs":
        return GCSStorageService()
    return LocalStorageService()


storage_service: BaseStorageService = get_storage_service()
