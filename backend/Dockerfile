# Use an official slim Python image
FROM python:3.11-slim

# Prevent interactive installs
ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1

# Install OS packages required for scanning tools and building (git for sqlmap)
RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    nmap \
    curl \
    sslscan \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy and install Python dependencies
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

# Clone sqlmap into /opt/sqlmap and make a small wrapper link to /usr/local/bin/sqlmap
# Use --depth 1 to keep the image smaller
RUN git clone --depth 1 https://github.com/sqlmapproject/sqlmap.git /opt/sqlmap \
    && ln -s /opt/sqlmap/sqlmap.py /usr/local/bin/sqlmap \
    && chmod +x /opt/sqlmap/sqlmap.py

# Copy application source
COPY . /app

# Create reports dir and set permission (you might want more secure perms in prod)
RUN mkdir -p /app/reports && chmod 0777 /app/reports

# Create a non-root user and switch to it for safety
RUN useradd --create-home --shell /bin/bash appuser \
    && chown -R appuser:appuser /app /opt/sqlmap /usr/local/bin/sqlmap
USER appuser

EXPOSE 8000

# Default command — adjust if your entrypoint file is app.py or main.py
# If you have "app" variable inside for gunicorn, consider using gunicorn for production.
CMD ["python", "main.py"]
