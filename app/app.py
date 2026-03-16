import os
import csv
import json
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
import firebase_admin
from firebase_admin import credentials, db

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

load_dotenv(BASE_DIR / ".env")

app = Flask(__name__)
app.config["JSON_SORT_KEYS"] = False


def get_firebase_db():
    db_url = os.getenv("FIREBASE_DB_URL")
    credentials_path = os.getenv("FIREBASE_CREDENTIALS")
    credentials_json = os.getenv("FIREBASE_CREDENTIALS_JSON")
    
    if not db_url:
        return None
    
    if not credentials_path and not credentials_json:
        return None

    try:
        firebase_admin.get_app()
    except ValueError:
        # Intentar cargar desde JSON string (para Render/producción)
        if credentials_json:
            cred_dict = json.loads(credentials_json)
            cred = credentials.Certificate(cred_dict)
        else:
            # Cargar desde archivo (desarrollo local)
            cred = credentials.Certificate(credentials_path)
        firebase_admin.initialize_app(cred, {"databaseURL": db_url})

    return db.reference("/registros_riego")


def load_csv_options():
    bloques_path = DATA_DIR / "bloques.csv"
    zonas_path = DATA_DIR / "zonas.csv"
    cultivos_path = DATA_DIR / "cultivos.csv"
    concat_path = DATA_DIR / "concat.csv"

    bloques = []
    zonas = []
    cultivos = []
    bloque_zona = {}

    if bloques_path.exists():
        with bloques_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                bloque = str((row or {}).get("bloque", "")).strip()
                raw_parte = str((row or {}).get("requiere_parte", "")).strip().lower()
                requiere_parte = raw_parte in {"1", "true", "si", "sí", "yes", "y"}
                bloques.append(
                    {
                        "bloque": bloque,
                        "requiere_parte": requiere_parte,
                    }
                )

    if zonas_path.exists():
        with zonas_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                zona = str((row or {}).get("zona", "")).strip()
                if zona:
                    zonas.append(zona)

    if concat_path.exists():
        with concat_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                bloque = str((row or {}).get("bloque", "")).strip()
                zona = str((row or {}).get("zona", "")).strip()
                if bloque and zona:
                    bloque_zona[bloque] = zona

    if cultivos_path.exists():
        with cultivos_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                cultivo = str((row or {}).get("cultivo", "")).strip()
                if cultivo:
                    cultivos.append(cultivo)

    bloques_finales = []
    for bloque in bloques:
        bloque_nombre = bloque.get("bloque")
        if not bloque_nombre:
            continue
        bloques_finales.append(
            {
                "bloque": bloque_nombre,
                "requiere_parte": bool(bloque.get("requiere_parte")),
                "zona": bloque_zona.get(bloque_nombre),
            }
        )

    zonas_finales = list(dict.fromkeys([z for z in zonas if z] + list(bloque_zona.values())))

    return {
        "bloques": bloques_finales,
        "zonas": zonas_finales,
        "cultivos": [c for c in cultivos if c],
        "bloque_zona": bloque_zona,
    }


@app.get("/")
def index():
    options = load_csv_options()
    return render_template(
        "index.html",
        options=options,
        firebase_ready=bool(get_firebase_db()),
    )


@app.get("/api/options")
def api_options():
    return jsonify(load_csv_options())


@app.get("/api/records")
def api_records():
    ref = get_firebase_db()
    if not ref:
        return jsonify({"error": "Firebase no configurado"}), 500

    semana = request.args.get("semana")
    zona = request.args.get("zona")
    bloque = request.args.get("bloque")
    cultivo = request.args.get("cultivo")

    raw = ref.get() or {}
    records = list(raw.values())

    if semana:
        try:
            semana = int(semana)
            records = [r for r in records if r.get("semana") == semana]
        except ValueError:
            pass
    if zona:
        records = [r for r in records if r.get("zona") == zona]
    if bloque:
        records = [r for r in records if r.get("bloque") == bloque]
    if cultivo:
        records = [r for r in records if r.get("cultivo") == cultivo]

    records.sort(key=lambda r: r.get("fecha") or "")
    return jsonify({"records": records})


@app.post("/submit")
def submit():
    ref = get_firebase_db()
    if not ref:
        return jsonify({"error": "Firebase no configurado"}), 500

    payload = request.get_json(force=True)

    try:
        semana = int(payload.get("semana"))
    except (TypeError, ValueError):
        return jsonify({"error": "Semana inválida"}), 400

    fecha = payload.get("fecha")
    try:
        datetime.strptime(fecha, "%Y-%m-%d")
    except (TypeError, ValueError):
        return jsonify({"error": "Fecha inválida"}), 400

    record = {
        "semana": semana,
        "fecha": fecha,
        "bloque": payload.get("bloque"),
        "parte": payload.get("parte") or None,
        "zona": payload.get("zona"),
        "cultivo": payload.get("cultivo"),
        "tiempo_riego": int(payload.get("tiempo_riego")),
        # Mediciones INICIAL
        "ph_inicial": float(payload.get("ph_inicial")),
        "ec_inicial": float(payload.get("ec_inicial")),
        "aforo_inicial": float(payload.get("aforo_inicial")),
        "presion_inicial": float(payload.get("presion_inicial")),
        # Mediciones FINAL
        "ph_final": float(payload.get("ph_final")),
        "ec_final": float(payload.get("ec_final")),
        "aforo_final": float(payload.get("aforo_final")),
        "presion_final": float(payload.get("presion_final")),
    }

    # Promedios para compatibilidad con registros anteriores y gráficos
    record["ph"] = round((record["ph_inicial"] + record["ph_final"]) / 2, 3)
    record["ec"] = round((record["ec_inicial"] + record["ec_final"]) / 2, 3)

    try:
        new_ref = ref.push(record)
        return jsonify({"ok": True, "id": new_ref.key, "record": record})
    except ValueError:
        return jsonify({"error": "No se pudo guardar"}), 500


@app.get("/api/records-with-ids")
def api_records_with_ids():
    """Devuelve registros con sus IDs de Firebase para edición."""
    ref = get_firebase_db()
    if not ref:
        return jsonify({"error": "Firebase no configurado"}), 500

    raw = ref.get() or {}
    records = []
    for key, value in raw.items():
        value["_id"] = key
        records.append(value)

    records.sort(key=lambda r: r.get("fecha") or "", reverse=True)
    return jsonify({"records": records})


@app.put("/api/records/<record_id>")
def update_record(record_id):
    """Actualiza un registro existente."""
    ref = get_firebase_db()
    if not ref:
        return jsonify({"error": "Firebase no configurado"}), 500

    payload = request.get_json(force=True)

    try:
        semana = int(payload.get("semana"))
    except (TypeError, ValueError):
        return jsonify({"error": "Semana inválida"}), 400

    fecha = payload.get("fecha")
    try:
        datetime.strptime(fecha, "%Y-%m-%d")
    except (TypeError, ValueError):
        return jsonify({"error": "Fecha inválida"}), 400

    record = {
        "semana": semana,
        "fecha": fecha,
        "bloque": payload.get("bloque"),
        "parte": payload.get("parte") or None,
        "zona": payload.get("zona"),
        "cultivo": payload.get("cultivo"),
        "tiempo_riego": int(payload.get("tiempo_riego")),
        # Mediciones INICIAL
        "ph_inicial": float(payload.get("ph_inicial")),
        "ec_inicial": float(payload.get("ec_inicial")),
        "aforo_inicial": float(payload.get("aforo_inicial")),
        "presion_inicial": float(payload.get("presion_inicial")),
        # Mediciones FINAL
        "ph_final": float(payload.get("ph_final")),
        "ec_final": float(payload.get("ec_final")),
        "aforo_final": float(payload.get("aforo_final")),
        "presion_final": float(payload.get("presion_final")),
    }

    # Promedios para compatibilidad
    record["ph"] = round((record["ph_inicial"] + record["ph_final"]) / 2, 3)
    record["ec"] = round((record["ec_inicial"] + record["ec_final"]) / 2, 3)

    try:
        ref.child(record_id).update(record)
        return jsonify({"ok": True, "id": record_id, "record": record})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.delete("/api/records/<record_id>")
def delete_record(record_id):
    """Elimina un registro."""
    ref = get_firebase_db()
    if not ref:
        return jsonify({"error": "Firebase no configurado"}), 500

    try:
        ref.child(record_id).delete()
        return jsonify({"ok": True, "id": record_id})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)
