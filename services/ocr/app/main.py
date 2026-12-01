"""KTP OCR microservice — contract: docs/API_Contract.md §7.

Rules from the contract: images live in memory only, never on disk or in logs;
extracted fields are never logged.
"""

import hmac
import logging
import os
import threading
from contextlib import asynccontextmanager

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, HttpUrl

from app.ktp import Box, parse_ktp

# Skip PaddleX's model-hoster connectivity check on every start (models are baked into the image).
os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")

log = logging.getLogger("ocr")


# A KTP photo is ≤ 5 MB (FR-VER-01); refuse anything much bigger instead of buffering it.
MAX_IMAGE_BYTES = 6 * 1024 * 1024
# The Next.js side gives up after 30 s; leave room for recognition.
DOWNLOAD_TIMEOUT_S = 10.0

_engine = None
_engine_lock = threading.Lock()  # one recognition at a time: the pipeline is not thread-safe


def engine():
    """Loads PaddleOCR once (English latin models: KTP text is upper-case A–Z and digits)."""
    global _engine
    if _engine is None:
        from paddleocr import PaddleOCR

        _engine = PaddleOCR(
            lang="en",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=False,
            # Paddle 3.x with oneDNN fails on x86 CPUs ("ConvertPirAttribute2RuntimeAttribute not
            # support"), which is what Railway runs; plain CPU inference works everywhere.
            enable_mkldnn=False,
        )
    return _engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    engine()  # load the models before the first request so it stays inside the 30 s budget
    yield


app = FastAPI(
    title="CariKosan OCR", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan
)


def engine_name() -> str:
    from paddleocr import __version__

    return f"paddleocr-{__version__}"


def require_secret(authorization: str = Header(default="")) -> None:
    expected = os.environ.get("OCR_SERVICE_SECRET", "")
    # Fail closed if the secret is not configured.
    if not expected or not hmac.compare_digest(authorization, f"Bearer {expected}"):
        raise HTTPException(status_code=401, detail="unauthorized")


class ExtractRequest(BaseModel):
    imageUrl: HttpUrl
    requestId: str


def download(url: str) -> bytes:
    """Fetches the signed image into memory only (never to disk)."""
    try:
        with httpx.Client(timeout=DOWNLOAD_TIMEOUT_S, follow_redirects=False) as client:
            with client.stream("GET", url) as res:
                if res.status_code != 200:
                    raise HTTPException(status_code=422, detail="image could not be fetched")
                buf = bytearray()
                for chunk in res.iter_bytes():
                    buf.extend(chunk)
                    if len(buf) > MAX_IMAGE_BYTES:
                        raise HTTPException(status_code=422, detail="image too large")
                return bytes(buf)
    except httpx.HTTPError:
        raise HTTPException(status_code=422, detail="image could not be fetched") from None


def decode(data: bytes):
    import cv2
    import numpy as np

    img = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=422, detail="image could not be decoded")
    return img


def recognise(img) -> list[Box]:
    with _engine_lock:
        results = engine().predict(img)
    boxes: list[Box] = []
    for res in results:
        for text, score, poly in zip(res["rec_texts"], res["rec_scores"], res["rec_polys"]):
            xs = [float(p[0]) for p in poly]
            ys = [float(p[1]) for p in poly]
            boxes.append(
                Box(
                    text=str(text),
                    score=float(score),
                    x=sum(xs) / len(xs),
                    y=sum(ys) / len(ys),
                    height=max(ys) - min(ys),
                )
            )
    return boxes


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/v1/ktp/extract", dependencies=[Depends(require_secret)])
def extract(req: ExtractRequest) -> dict:
    img = decode(download(str(req.imageUrl)))
    try:
        boxes = recognise(img)
    except Exception:
        # Log the request id only: never the image or any text read from it.
        log.error("ocr failed requestId=%s", req.requestId)
        raise HTTPException(status_code=500, detail="ocr failed") from None
    finally:
        del img

    f = parse_ktp(boxes)
    # Low confidence is not an error: the Next.js side decides (§7).
    return {
        "requestId": req.requestId,
        "fields": {"nik": f.nik, "name": f.name, "dob": f.dob},
        "confidence": {
            "overall": f.overall,
            "nik": f.conf_nik,
            "name": f.conf_name,
            "dob": f.conf_dob,
        },
        "rawTextLines": len(boxes),
        "engine": engine_name(),
    }
