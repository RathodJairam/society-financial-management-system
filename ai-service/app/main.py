from datetime import datetime, timezone
from fastapi import FastAPI

app = FastAPI(
    title="Society Financial AI Service",
    description="AI-Based Future Expense Prediction Service (Phase 1 Setup)",
    version="1.0.0",
)


@app.get("/health")
def health_check():
    """Health-check endpoint to verify the FastAPI service is running."""
    return {
        "success": True,
        "service": "society-financial-ai-service",
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
