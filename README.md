# society-financial-management-system
To confirm, type "RathodJairam/society-financial-management-system" in the box below
# Society Financial Management System with AI-Based Future Expense Prediction

A third-year CSE mini project built with a modern full-stack architecture:

- **Frontend:** React.js + Vite + Tailwind CSS (`frontend/`)
- **Backend:** Node.js + Express.js (`backend/`)
- **AI Service:** Python + FastAPI (`ai-service/`)
- **Database:** MySQL (`database/`)
- **Documentation:** Project docs (`docs/`)

## Current Status: Phase 1 — Project Setup

Phase 1 establishes the project directory structure, environment templates, Git configuration, and runnable skeleton services with health checks.

## Quick Start

### 1. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### 2. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
Health check: `GET http://localhost:5001/api/health`

### 3. AI Service
```bash
cd ai-service
cp .env.example .env
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Health check: `GET http://localhost:8000/health`
