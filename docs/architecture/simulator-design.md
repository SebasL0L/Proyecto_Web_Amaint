# Simulador industrial AMaint (SimPy)

## Propósito

El servicio independiente `simulator/` permite ejecutar escenarios reproducibles de operación y mantenimiento industrial. Está separado de la persistencia de activos, órdenes e inventario de la empresa.

## Modelo inicial

Cuatro activos de ejemplo representan una bomba centrífuga, un compresor, una cinta transportadora y una extrusora. En cada hora virtual el modelo actualiza una variable de desgaste y genera temperatura/vibración estimadas. Cuando se supera un umbral se registra una anomalía; en el umbral crítico se genera una falla, una OT simulada y un tiempo de reparación. Al finalizar la reparación el equipo vuelve a operar con desgaste parcialmente restablecido.

## API

- `GET /health`: salud del motor.
- `POST /simulation/run`: recibe `duration_hours` (1–168) y `seed`, y devuelve estados finales, eventos y KPIs agregados.

Los resultados incluyen `simulation: true` y el texto `SIMULACIÓN · DATOS GENERADOS`. No se guardan en Supabase, no alteran OT ni inventario, y no deben presentarse como telemetría de planta.

## Métricas

Disponibilidad agregada de los activos, número de fallas, horas de detención y MTTR estimado. Los valores son didácticos y dependen de la duración y semilla de la corrida; no equivalen a resultados medidos de ANDINA.

## Ejecución local

```bash
pip install -r simulator/requirements.txt
uvicorn simulator.main:app --reload --port 8000
```

Configurar en el frontend `VITE_SIMULATOR_API_URL=http://localhost:8000`.
