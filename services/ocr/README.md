# OCR service (PaddleOCR)

Extracts NIK, name and date of birth from a KTP photo for owner verification (feature F6).
The contract is in `docs/API_Contract.md` §7. It is deployed separately (e.g. Railway) because PaddleOCR is too large for Vercel.

## Run locally

```bash
cd services/ocr
python -m venv .venv
.venv\Scripts\activate          # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
set OCR_SERVICE_SECRET=dev-secret-change-me
uvicorn app.main:app --reload --port 8000
```

Health check: `GET http://127.0.0.1:8000/health`.

Status: only `/health` and the auth check work; `/v1/ktp/extract` returns `501` until F6 is built.
