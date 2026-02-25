# Railway Deployment Configuration

This project is configured for easy deployment to Railway.

## Quick Deploy

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/placeholder)

## Manual Deployment

### 1. Create Railway Account
- Go to https://railway.app/
- Sign up with GitHub

### 2. Deploy Backend

```bash
# From project root
cd backend

# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Create project
railway init

# Add environment variables
railway variables set KIMI_API_KEY=your_key_here
railway variables set WHISPER_MODEL=base

# Deploy
railway up
```

### 3. Deploy Frontend

```bash
cd ../frontend

# Create project
railway init

# Add environment variable for API URL
railway variables set VITE_API_URL=https://your-backend-url.up.railway.app/api

# Deploy
railway up
```

### 4. Configure CORS

Update backend environment variable:
```bash
railway variables set CORS_ORIGINS=https://your-frontend-url.up.railway.app
```

## Environment Variables

### Backend
- `KIMI_API_KEY` (required) - Your Moonshot AI API key
- `WHISPER_MODEL` (optional) - tiny/base/small/medium/large, default: base
- `CORS_ORIGINS` (optional) - Frontend URL for CORS

### Frontend
- `VITE_API_URL` (required) - Backend API URL + /api

## Troubleshooting

### Build fails
- Check Docker daemon is running
- Verify Dockerfile syntax

### API errors
- Check `KIMI_API_KEY` is set correctly
- View logs: `railway logs`

### CORS errors
- Ensure `CORS_ORIGINS` matches frontend URL exactly

## Free Tier Limits

- 500 hours/month runtime
- 1 GB RAM
- 1 GB disk
- Suitable for light usage

For heavy usage, upgrade to Hobby plan ($5/month).
