"""Read-only endpoints for the frozen forecasts (the data the React web app shows)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))

from fastapi import APIRouter, HTTPException
from backend.core import forecast_payload as ff

router = APIRouter(prefix="/forecasts", tags=["forecasts"])


@router.get("")
async def list_forecasts():
    """The states that have a frozen forecast, newest forecast for each."""
    try:
        return ff.load_index()
    except ff.ForecastError as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/{state}")
async def get_forecast(state: str):
    """Seat-by-seat frozen forecast for one state."""
    try:
        return ff.load_forecast(state)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"No frozen forecast for '{state}'")
    except ff.ForecastError as exc:
        raise HTTPException(status_code=500, detail=str(exc))
