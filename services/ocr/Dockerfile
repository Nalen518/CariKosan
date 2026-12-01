FROM python:3.12-slim

# OpenCV and Paddle (OpenMP) need these system libraries.
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app

# Download the OCR models at build time so a cold start never fetches them.
ENV PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True
RUN python -c "from app.main import engine; engine()"

# Never run as root.
RUN useradd --create-home --uid 10001 ocr && cp -r /root/.paddlex /home/ocr/.paddlex \
    && chown -R ocr:ocr /home/ocr/.paddlex
USER ocr

ENV PORT=8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
