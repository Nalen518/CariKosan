# OCR service (PaddleOCR)

Extracts NIK, name and date of birth from a KTP photo for owner verification (feature F6).
The contract is in `docs/API_Contract.md` §7. It is deployed separately (e.g. Railway) because PaddleOCR is too large for Vercel.

- `app/main.py`: FastAPI app. Downloads the signed image into memory, runs PaddleOCR (English latin models, oneDNN off), returns fields + confidence. Never writes the image to disk and never logs it or the fields.
- `app/ktp.py`: pure parser from OCR text lines to NIK (16 digits, else `null`), name and DOB (`YYYY-MM-DD`). Per-field confidence = recognition score of the line it came from (0 when not found); `overall` = mean of the three.
- `tests/`: parser tests (standard library `unittest`, made-up data only).

## Run locally

```bash
cd services/ocr
python3.12 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export OCR_SERVICE_SECRET=dev-secret-change-me   # same value as in the app's .env.local
uvicorn app.main:app --port 8000
```

The first start downloads the OCR models (~100 MB) into `~/.paddlex`; later starts reuse them.

Tests: `python -m unittest discover -s tests -t .`
Health check: `GET http://127.0.0.1:8000/health`.

## Docker / Railway

```bash
docker build --platform linux/amd64 -t carikosan-ocr .
docker run -e OCR_SERVICE_SECRET=... -p 8000:8000 carikosan-ocr
```

The image bakes the models in at build time and runs as a non-root user. Set `OCR_SERVICE_SECRET` on the service, and point the app's `OCR_SERVICE_URL` at it. `PORT` is read from the environment (Railway sets it).
