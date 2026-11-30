"""The /forecasts API serves the frozen forecasts, and gives the same numbers as web/public/data/*.json."""
import sys
import json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.core import forecast_payload as fp

client = TestClient(app)
WEB_DATA = Path(__file__).resolve().parents[1] / "web" / "public" / "data"

HEADER = ("seat_no,seat_name,predicted_opposition,prediction,probability,rf_prob,xgb_prob,calibrated_prob,"
          "confidence,is_ood,ood_score,model_used,base_rate,baseline_never_opposition,baseline_same_as_last\n")


def write_forecast(base, state, date, rows, n_seats=None, **manifest):
    folder = base / state / date
    folder.mkdir(parents=True)
    (folder / "forecast.csv").write_text(HEADER + "".join(rows), encoding="utf-8")
    m = {"frozen_at_utc": f"{date}T00:00:00Z", "forecasting_election_after": 2021, "cutoff": 0.5,
         "target": "t", "forecast_csv_sha256": "abc", "n_seats": len(rows) if n_seats is None else n_seats}
    m.update(manifest)
    (folder / "manifest.json").write_text(json.dumps(m), encoding="utf-8")


ROW_A = "N.01,N.01 Alpha,1,non-BN,0.8123456,0,0,0,LOW,False,1.0,calibrated_rf,0,0,1\n"
ROW_B = "N.02,N.02 Beta,0,BN,0.1,0,0,0,LOW,True,9.0,fallback,0,0,0\n"


# ── Loader, on small temporary forecasts ──────────────────────────

def test_loader_converts_a_seat(tmp_path):
    write_forecast(tmp_path, "demo", "2026-10-30", [ROW_A, ROW_B])
    f = fp.load_forecast("demo", tmp_path)
    assert f["label"] == "Demo" and len(f["seats"]) == 2
    assert f["seats"][0] == {"id": "N.01", "name": "Alpha", "probability": 0.8123,
                             "harapan": True, "fallback": False, "model": "calibrated_rf", "sameAsLast": True}
    assert f["seats"][1]["fallback"] is True and f["seats"][1]["harapan"] is False


def test_loader_uses_the_newest_folder(tmp_path):
    write_forecast(tmp_path, "demo", "2026-01-01", [ROW_A])
    write_forecast(tmp_path, "demo", "2026-10-30", [ROW_A, ROW_B])
    assert len(fp.load_forecast("demo", tmp_path)["seats"]) == 2


def test_loader_rejects_bad_data(tmp_path):
    write_forecast(tmp_path, "badprob", "2026-10-30", ["N.01,N.01 A,1,x,1.5,0,0,0,LOW,False,1,m,0,0,1\n"])
    write_forecast(tmp_path, "badflag", "2026-10-30", ["N.01,N.01 A,2,x,0.5,0,0,0,LOW,False,1,m,0,0,1\n"])
    write_forecast(tmp_path, "dup", "2026-10-30", [ROW_A, ROW_A])
    write_forecast(tmp_path, "count", "2026-10-30", [ROW_A], n_seats=5)
    for state in ("badprob", "badflag", "dup", "count"):
        with pytest.raises(fp.ForecastError):
            fp.load_forecast(state, tmp_path)


def test_loader_unknown_or_unsafe_state(tmp_path):
    for bad in ("nowhere", "../etc", "a/b", ""):
        with pytest.raises(KeyError):
            fp.load_forecast(bad, tmp_path)


# ── Endpoints, on the real frozen forecasts ───────────────────────

def test_list_forecasts():
    r = client.get("/forecasts")
    assert r.status_code == 200
    ids = [s["id"] for s in r.json()["states"]]
    assert {"melaka", "perak", "selangor"} <= set(ids)


def test_get_forecast_has_the_web_app_shape():
    r = client.get("/forecasts/melaka")
    assert r.status_code == 200
    d = r.json()
    assert d["state"] == "melaka" and len(d["seats"]) == 28
    assert set(d["seats"][0]) == {"id", "name", "probability", "harapan", "fallback", "model", "sameAsLast"}


def test_unknown_state_is_404():
    assert client.get("/forecasts/atlantis").status_code == 404


def test_path_tricks_are_not_served():
    assert client.get("/forecasts/..%2Fbackend").status_code in (404, 422)


@pytest.mark.parametrize("state", ["melaka", "perak", "selangor"])
def test_api_matches_the_static_json(state):
    """The API and the committed web/public/data/*.json must never disagree."""
    static = json.loads((WEB_DATA / f"{state}.json").read_text(encoding="utf-8"))
    assert client.get(f"/forecasts/{state}").json() == static


def test_index_matches_the_static_json():
    static = json.loads((WEB_DATA / "index.json").read_text(encoding="utf-8"))
    assert client.get("/forecasts").json() == static


# ── CORS ──────────────────────────────────────────────────────────

def test_cors_allows_the_github_pages_site():
    r = client.get("/forecasts", headers={"Origin": "https://hazimxm04.github.io"})
    assert r.headers.get("access-control-allow-origin") == "https://hazimxm04.github.io"


def test_cors_blocks_other_sites():
    r = client.get("/forecasts", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in r.headers
