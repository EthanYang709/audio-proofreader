# Audio Script Proofreader - Deployment Guide

## Quick Start

### 1. Prerequisites

- Docker & Docker Compose
- (Optional) NVIDIA Docker for GPU acceleration
- A Kimi API key from https://platform.moonshot.cn/

### 2. Configuration

```bash
# Clone or copy the project
cd audio-proofreader-fullstack

# Copy environment file
cp .env.example .env

# Edit .env and add your Kimi API key
nano .env
```

### 3. Deploy

```bash
# Build and start services
docker-compose up -d

# View logs
docker-compose logs -f

# Check status
docker-compose ps
```

### 4. Access

- Frontend: http://localhost
- API: http://localhost/api
- API Docs: http://localhost/api/docs

## GPU Acceleration (Optional)

For faster transcription with NVIDIA GPU:

```bash
# Install nvidia-docker2 first
# Then use GPU compose file
docker-compose -f docker-compose.yml -f docker-compose.gpu.yml up -d
```

## Cloud Deployment

### Option 1: Deploy to VPS (DigitalOcean, Linode, etc.)

```bash
# On your server
git clone <repo-url>
cd audio-proofreader-fullstack
cp .env.example .env
# Edit .env with your API key
docker-compose up -d
```

### Option 2: Deploy to Railway/Render

1. Fork/push code to GitHub
2. Connect to Railway or Render
3. Add environment variables
4. Deploy

### Option 3: Deploy to AWS/GCP/Azure

Use the provided Terraform configurations in `infra/` directory.

## SSL/HTTPS

For production with HTTPS:

```bash
# Using Let's Encrypt with nginx-proxy
docker-compose -f docker-compose.yml -f docker-compose.ssl.yml up -d
```

## Monitoring

```bash
# View logs
docker-compose logs -f backend

# Check resource usage
docker stats

# Restart services
docker-compose restart
```

## Troubleshooting

### Whisper model download fails

```bash
# Pre-download model
docker-compose exec backend python -c "import whisper; whisper.load_model('base')"
```

### Out of memory

```bash
# Use smaller model in .env
WHISPER_MODEL=tiny
```

### API errors

Check backend logs:
```bash
docker-compose logs backend | tail -100
```

## API Documentation

Once deployed, visit `/api/docs` for interactive API documentation (Swagger UI).

## License

MIT
