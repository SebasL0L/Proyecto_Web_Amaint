from __future__ import annotations

import random
from typing import Any

import simpy
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


app = FastAPI(
    title="AMaint Industrial Simulator",
    version="1.0.0",
    description="Motor de simulación industrial de demostración basado en SimPy.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://amaint.vercel.app",
        "https://amaint-sebasl0l.vercel.app",
        "https://amaint-git-main-sebasl0l.vercel.app",
        "http://localhost:5173",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class SimulationRequest(BaseModel):
    duration_hours: int = Field(default=24, ge=1, le=168)
    seed: int = Field(default=20261201, ge=0, le=2_147_483_647)


MACHINES = [
    {"code":"SIM-MAQ-001","name":"Bomba centrífuga de proceso","base_temperature":48.0,"base_vibration":2.1,"wear_rate":0.035,"temp_gain":26.0,"vibration_gain":5.0,"critical_wear":0.84,"repair_min":2.0,"repair_max":4.0},
    {"code":"SIM-MAQ-002","name":"Compresor de aire industrial","base_temperature":56.0,"base_vibration":1.7,"wear_rate":0.029,"temp_gain":24.0,"vibration_gain":4.8,"critical_wear":0.91,"repair_min":1.5,"repair_max":3.0},
    {"code":"SIM-MAQ-003","name":"Cinta transportadora","base_temperature":34.0,"base_vibration":1.4,"wear_rate":0.025,"temp_gain":18.0,"vibration_gain":5.5,"critical_wear":0.88,"repair_min":1.0,"repair_max":2.5},
    {"code":"SIM-MAQ-004","name":"Extrusora de producción","base_temperature":68.0,"base_vibration":2.5,"wear_rate":0.032,"temp_gain":28.0,"vibration_gain":6.0,"critical_wear":0.86,"repair_min":2.5,"repair_max":5.0},
]


def run_model(duration: int, seed: int) -> dict[str, Any]:
    env = simpy.Environment()
    rng = random.Random(seed)
    events: list[dict[str, Any]] = []
    results: dict[str, dict[str, Any]] = {}

    def record(machine: dict[str, Any], event_type: str, severity: str, description: str, **extra: Any) -> None:
        events.append({
            "hour": round(float(env.now), 2),
            "code": machine["code"],
            "assetName": machine["name"],
            "eventType": event_type,
            "severity": severity,
            "description": description,
            **extra,
        })

    def machine_process(config: dict[str, Any]):
        wear = 0.16
        downtime = 0.0
        failures = 0
        alert_open = False
        last_temperature = config["base_temperature"]
        last_vibration = config["base_vibration"]
        state = "OPERATIVA"

        while env.now < duration:
            yield env.timeout(1.0)
            wear = min(1.2, wear + config["wear_rate"] * rng.uniform(0.82, 1.22))
            last_temperature = round(config["base_temperature"] + wear * config["temp_gain"] + rng.uniform(-1.8, 1.8), 1)
            last_vibration = round(config["base_vibration"] + wear * config["vibration_gain"] + rng.uniform(-0.16, 0.16), 2)

            if wear >= 0.48 and not alert_open:
                alert_open = True
                record(config, "ANOMALIA", "MEDIA",
                       f"Se detecta degradación progresiva: {last_temperature} °C y {last_vibration} mm/s.")

            if wear >= config["critical_wear"]:
                failures += 1
                state = "DETENIDA"
                repair_hours = round(rng.uniform(config["repair_min"], config["repair_max"]), 1)
                record(
                    config, "FALLA", "CRITICA",
                    f"Parada simulada por condición crítica. Temperatura {last_temperature} °C; vibración {last_vibration} mm/s.",
                    workOrderCode=f"SIM-OT-{config['code'][-3:]}-{failures:02d}",
                    durationHours=repair_hours,
                )
                started = float(env.now)
                downtime += min(repair_hours, max(0.0, duration - started))
                yield env.timeout(repair_hours)
                if env.now < duration:
                    state = "OPERATIVA"
                    wear = 0.28
                    alert_open = False
                    record(
                        config, "OT_CERRADA", "INFO",
                        f"Mantenimiento correctivo simulado completado en {repair_hours} h. Equipo liberado para operar.",
                        workOrderCode=f"SIM-OT-{config['code'][-3:]}-{failures:02d}",
                        durationHours=repair_hours,
                    )

        availability = max(0.0, (duration - downtime) / duration * 100)
        results[config["code"]] = {
            "code": config["code"],
            "name": config["name"],
            "status": state,
            "temperatureC": last_temperature,
            "vibrationMms": last_vibration,
            "wearPct": round(min(100.0, wear / config["critical_wear"] * 100), 1),
            "operatingHours": round(max(0.0, duration - downtime), 1),
            "downtimeHours": round(downtime, 1),
            "availabilityPct": round(availability, 2),
            "failures": failures,
        }

    for machine in MACHINES:
        env.process(machine_process(machine))
    env.run(until=duration + 0.01)

    events.sort(key=lambda item: item["hour"])
    failure_events = [event for event in events if event["eventType"] == "FALLA"]
    total_downtime = round(sum(
        min(float(event.get("durationHours", 0)), max(0.0, duration - float(event["hour"])))
        for event in failure_events
    ), 1)
    total_operating_capacity = duration * len(MACHINES)
    availability = max(0.0, (total_operating_capacity - total_downtime) / total_operating_capacity * 100)
    mttr = total_downtime / len(failure_events) if failure_events else 0.0

    return {
        "simulation": True,
        "label": "SIMULACIÓN · DATOS GENERADOS",
        "durationHours": duration,
        "seed": seed,
        "kpis": {
            "machines": len(MACHINES),
            "failures": len(failure_events),
            "events": len(events),
            "totalDowntimeHours": total_downtime,
            "mttrHours": round(mttr, 2),
            "availabilityPct": round(availability, 2),
        },
        "assets": list(results.values()),
        "events": events,
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status":"ok","engine":"SimPy","service":"amaint-simulator"}


@app.post("/simulation/run")
def simulate(request: SimulationRequest) -> dict[str, Any]:
    return run_model(request.duration_hours, request.seed)
