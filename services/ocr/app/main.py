"""KTP OCR microservice — contract: docs/API_Contract.md §7.

Rules from the contract: images live in memory only, never on disk or in logs;
extracted fields are never logged.
"""

import hmac
import os

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, HttpUrl

app = FastAPI(title="CariKosan OCR", docs_url=None, redoc_url=None)


def require_secret(authorization: str = Header(default="")) -> None:
    expected = os.environ.get("OCR_SERVICE_SECRET", "")
    # Fail closed if the secret is not configured.
    if not expected or not hmac.compare_digest(authorization, f"Bearer {expected}"):
        raise HTTPException(status_code=401, detail="unauthorized")


class ExtractRequest(BaseModel):
    imageUrl: HttpUrl
    requestId: str


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/v1/ktp/extract", dependencies=[Depends(require_secret)])
def extract(req: ExtractRequest) -> dict:
    # Not built yet (feature F6). The Next.js side treats non-200 as ocrStatus = "failed"
    # and still queues the KTP for manual admin review (FR-VER-03).
    raise HTTPException(status_code=501, detail="not implemented")
