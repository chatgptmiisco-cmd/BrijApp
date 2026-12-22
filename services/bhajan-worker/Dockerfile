# Mode A + analysis worker (CPU). ACE-Step runs as its own GPU service, see deploy/modal_acestep.py.
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends libsndfile1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY bhajan_worker ./bhajan_worker
USER nobody
ENTRYPOINT ["python", "-m", "bhajan_worker.cli"]
