"""Turns the newest frozen forecast of a state into the JSON the web app and the API use.

Finding the newest folder is done by backend/core/frozen_forecast.py (the same code the dashboard uses).
The conversion mirrors web/scripts/convert.mjs on purpose: the API and the static JSON must give the same
numbers, and tests/test_forecasts_api.py checks that they do.
"""
import csv
import json
import re
from pathlib import Path

from backend.core.frozen_forecast import FORECAST_DIR as FORECASTS_DIR, frozen_dates
_STATE_ID = re.compile(r"^[a-z_]+$")


class ForecastError(Exception):
    """A frozen forecast is missing or its data is bad."""


def state_label(state_id: str) -> str:
    labels = {"selangor": "Selangor", "melaka": "Melaka", "perak": "Perak"}
    return labels.get(state_id, state_id.replace("_", " ").title())


def _flag(value: str, column: str, seat: str) -> bool:
    v = str(value).strip().lower()
    if v in ("1", "true"):
        return True
    if v in ("0", "false"):
        return False
    raise ForecastError(f'{seat}: unexpected value "{value}" in column {column}')


def _seat(row: dict) -> dict:
    seat_id = (row.get("seat_no") or "").strip()
    if not seat_id:
        raise ForecastError("A row has no seat_no")
    try:
        probability = float(row.get("probability", ""))
    except ValueError:
        probability = float("nan")
    if not 0 <= probability <= 1:  # also false for nan
        raise ForecastError(f'{seat_id}: probability "{row.get("probability")}" is not between 0 and 1')
    full_name = (row.get("seat_name") or "").strip()
    name = full_name[len(seat_id):].strip() if full_name.startswith(seat_id) else full_name
    return {
        "id": seat_id,
        "name": name,
        "probability": round(probability, 4),
        # predicted_opposition = 1 means Harapan; 0 means BN and PN (counted together)
        "harapan": _flag(row.get("predicted_opposition", ""), "predicted_opposition", seat_id),
        "fallback": _flag(row.get("is_ood", ""), "is_ood", seat_id),
        "model": (row.get("model_used") or "").strip(),
        "sameAsLast": _flag(row.get("baseline_same_as_last", ""), "baseline_same_as_last", seat_id),
    }


def _latest_folder(state_dir: Path) -> Path | None:
    dates = frozen_dates(state_dir.name, state_dir.parent)  # oldest first, only folders with both files
    return state_dir / dates[-1] if dates else None


def available_states(base: Path = FORECASTS_DIR) -> list[str]:
    if not base.is_dir():
        return []
    return sorted(p.name for p in base.iterdir() if p.is_dir() and _latest_folder(p) is not None)


def load_forecast(state_id: str, base: Path = FORECASTS_DIR) -> dict:
    """Newest frozen forecast for a state. Raises KeyError if there is none, ForecastError if the data is bad."""
    if not _STATE_ID.match(state_id):  # blocks paths such as ../..
        raise KeyError(state_id)
    state_dir = base / state_id
    folder = _latest_folder(state_dir) if state_dir.is_dir() else None
    if folder is None:
        raise KeyError(state_id)
    try:
        manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
        with open(folder / "forecast.csv", newline="", encoding="utf-8-sig") as f:
            seats = [_seat(r) for r in csv.DictReader(f)]
    except (OSError, json.JSONDecodeError) as exc:
        raise ForecastError(f"{state_id}: could not read the frozen forecast ({exc})") from exc
    if len({s["id"] for s in seats}) != len(seats):
        raise ForecastError(f"{state_id}: duplicate seat numbers")
    n_seats = manifest.get("n_seats")
    if n_seats is not None and n_seats != len(seats):
        raise ForecastError(f"{state_id}: manifest says {n_seats} seats but the CSV has {len(seats)}")
    return {
        "state": state_id,
        "label": state_label(state_id),
        "frozenAtUtc": manifest.get("frozen_at_utc"),
        "electionAfter": manifest.get("forecasting_election_after"),
        "cutoff": manifest.get("cutoff"),
        "target": manifest.get("target"),
        "csvSha256": manifest.get("forecast_csv_sha256"),
        "seats": seats,
    }


def load_index(base: Path = FORECASTS_DIR) -> dict:
    items = [load_forecast(s, base) for s in available_states(base)]
    states = [
        {"id": f["state"], "label": f["label"], "seats": len(f["seats"]), "frozenAtUtc": f["frozenAtUtc"]}
        for f in items
    ]
    return {"states": sorted(states, key=lambda s: s["label"])}
