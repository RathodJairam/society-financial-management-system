# Society Financial Management System — AI Service

Stateless Python + FastAPI forecasting microservice (`pandas`, `numpy`, `scikit-learn`). **Does not connect directly to MySQL.**

## Environment Variables (`ai-service/.env`)

Copy `ai-service/.env.example` to `ai-service/.env` and set local values. **Never commit `.env`.**

- `PORT` (default `8000`)
- `ENV` (`development` | `production`)
- `AI_INTERNAL_API_KEY` — Shared secret required on `X-Internal-API-Key` for `/predict` and `/evaluate` (must match `backend/.env`; fails closed with `503` if unset, `401` if missing/invalid).

## Start & Test

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Run unit & handler tests
venv/bin/python -m unittest discover -s tests -v
```

## Endpoints

- `GET /health` — Public health check.
- `POST /predict` — Protected by `X-Internal-API-Key`. Generates `1`, `3`, or `6`-month forecasts from supplied historical monthly records.
- `POST /evaluate` — Protected by `X-Internal-API-Key`. Runs expanding-window 1-step-ahead evaluation (`MAE`, `RMSE`, zero-safe `MAPE`).

## Data Isolation
- `ai-service/data/demo_expenses.csv` is strictly `DEMO_TEST` data for offline ML evaluation and is never written to MySQL.
