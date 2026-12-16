import hashlib
import hmac
import json
import logging
import os
import sys
from datetime import datetime, timezone
from functools import lru_cache
from http.server import BaseHTTPRequestHandler
from io import BytesIO, StringIO
from pathlib import Path
from secrets import token_hex

import joblib
import psycopg
from psycopg.types.json import Jsonb

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from hfma_predictor import entrenar, predecir


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=10)


@lru_cache(maxsize=1)
def base_model():
    return joblib.load(ROOT / "data" / "hfma_model.joblib")


def predict(inputs):
    with connect() as conn:
        row = conn.execute(
            "SELECT version, model FROM hfma_models ORDER BY created_at DESC, version DESC LIMIT 1"
        ).fetchone()
    if row is None:
        return predecir(inputs, modelo=base_model())

    version, serialized = row
    return predecir(inputs, model_version=version, modelo=joblib.load(BytesIO(serialized)))


def train(csv_data, actor, address, session_hash):
    version = f"v{datetime.now(timezone.utc):%Y%m%d}-{token_hex(5)}"
    model, version, metadata = entrenar(
        version=version, dataset=StringIO(csv_data), persist=False, n_jobs=1,
    )
    serialized = BytesIO()
    joblib.dump(model, serialized, compress=3)
    batch_id = f"B-{version}"
    samples_count = metadata["dataset_samples"]
    details = {"batchId": batch_id, "samplesCount": samples_count, "newModelVersion": version}

    with connect() as conn:
        authorization = conn.execute(
            """SELECT 1 FROM users u JOIN user_sessions s ON s.user_id = u.id
               WHERE s.token_hash = %s AND s.expires_at > clock_timestamp()
                 AND u.status = 'active' AND u.role = 'admin' FOR SHARE OF u, s""",
            (session_hash,),
        )
        if authorization.fetchone() is None:
            raise PermissionError("La sesión administradora ya no está activa.")
        conn.execute(
            "INSERT INTO hfma_models (version, model, dataset, metadata) VALUES (%s, %s, %s, %s)",
            (version, serialized.getvalue(), csv_data, Jsonb(metadata)),
        )
        conn.execute("INSERT INTO batches (batch_id, samples_count) VALUES (%s, %s)", (batch_id, samples_count))
        conn.execute(
            """INSERT INTO audit_logs (action, actor_email, details, ip_address)
               VALUES ('dataset_upload_retrain', %s, %s, %s)""",
            (actor, Jsonb(details), address),
        )

    return {
        "success": True,
        "message": "Dataset actualizado y modelo reentrenado con éxito",
        **details,
        "metrics": json.dumps(metadata, ensure_ascii=False, indent=2),
    }


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        secret = os.environ.get("JWT_SECRET")
        token = self.headers.get("x-hfma-token", "").encode()
        if not secret or not hmac.compare_digest(
            token, hmac.new(secret.encode(), b"micorrizas:vercel:hfma", hashlib.sha256).hexdigest().encode()
        ):
            self.respond(403, {"error": "Acceso interno requerido"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4_500_000:
                self.respond(413, {"error": "Tamaño de solicitud inválido"})
                return
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict):
                raise ValueError("Se esperaba un objeto JSON")
            if payload.get("operation") == "predict" and isinstance(payload.get("inputs"), dict):
                result = predict(payload["inputs"])
            elif payload.get("operation") == "train" and isinstance(payload.get("csvData"), str):
                result = train(payload["csvData"], payload.get("actorEmail"), payload.get("ipAddress"),
                               payload.get("sessionHash"))
            else:
                raise ValueError("Solicitud HFMA inválida")
        except PermissionError:
            self.respond(403, {"error": "La sesión administradora ya no está activa."})
        except (ValueError, TypeError) as error:
            self.respond(400, {"error": str(error)})
        except Exception:
            logging.exception("Error durante la ejecución de HFMA")
            self.respond(500, {"error": "No se pudo ejecutar el modelo HFMA"})
        else:
            self.respond(200, result)

    def respond(self, status, value):
        body = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
