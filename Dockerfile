FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=7860

COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r /app/backend/requirements.txt

COPY ml_service /app/ml_service
COPY backend /app/backend

RUN python -m ml_service.train_model && \
    chmod -R a+rwx /app

EXPOSE 7860

CMD ["python", "backend/run_server.py"]
