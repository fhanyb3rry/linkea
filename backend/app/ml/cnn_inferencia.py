"""Usa la CNN 1D ya entrenada para estimar la tendencia de UNA estadía real.

El entrenamiento vive en app/ml/cnn.py; aquí solo se carga el modelo guardado
y se le pasan las bitácoras de un seguimiento. Torch se importa al momento de
usarse, así el servidor arranca aunque torch no esté instalado (en ese caso la
función avisa con `motivo: "sin_torch"` y la vista lo muestra con calma).
"""

import json
import logging

from app.ml.cnn_datos import ARCHIVO_JSON, RUTA_CNN, _secuencia_de_bitacoras

MODELO_PTH = RUTA_CNN / "linkea_cnn1d.pth"
MINIMO_BITACORAS = 3
TRAMOS = ["Inicio", "Mitad", "Final"]
CLAVES = ["descendente", "estable", "favorable"]  # mismo orden que CLASES en cnn.py

_cache: dict = {}
log = logging.getLogger(__name__)


def _cargar():
    """Carga (una sola vez) el modelo y la normalización. Devuelve (modelo, media, desv)."""
    if "modelo" in _cache:
        return _cache["modelo"], _cache["media"], _cache["desv"]

    import numpy as np
    import torch

    from app.ml.cnn import LinkeaCNN

    # weights_only=False: el .pth lo genera este mismo proyecto (app/ml/cnn.py) y guarda también
    # `torch.__version__`, un tipo que la carga "segura" rechaza. Es un archivo propio, no externo.
    punto = torch.load(MODELO_PTH, map_location="cpu", weights_only=False)
    modelo = LinkeaCNN()
    modelo.load_state_dict(punto["model_state_dict"])
    modelo.eval()

    meta = json.loads(ARCHIVO_JSON.read_text(encoding="utf-8"))["normalizacion"]
    _cache["modelo"] = modelo
    _cache["media"] = np.asarray(meta["media"], dtype=np.float32)
    _cache["desv"] = np.asarray(meta["desviacion"], dtype=np.float32)
    return _cache["modelo"], _cache["media"], _cache["desv"]


def tendencia_de_bitacoras(bitacoras: list[dict]) -> dict:
    """Clasifica la tendencia (favorable / estable / descendente) de una estadía."""
    if len(bitacoras) < MINIMO_BITACORAS:
        return {"disponible": False, "motivo": "pocas_bitacoras",
                "bitacoras": len(bitacoras), "faltan": MINIMO_BITACORAS - len(bitacoras)}

    if not MODELO_PTH.exists() or not ARCHIVO_JSON.exists():
        return {"disponible": False, "motivo": "sin_modelo"}

    try:
        modelo, media, desv = _cargar()
        import torch

        x = _secuencia_de_bitacoras(bitacoras)  # [2 canales, 3 tramos]
        normalizado = (x - media[:, None]) / desv[:, None]
        # Sin puente numpy->torch (torch.from_numpy): se pasa como lista, evita choques de versión.
        entrada = torch.tensor(normalizado.tolist(), dtype=torch.float32).unsqueeze(0)
        with torch.no_grad():
            probs = torch.softmax(modelo(entrada), dim=1)[0].tolist()
    except ImportError:
        return {"disponible": False, "motivo": "sin_torch"}
    except Exception:  # archivo dañado, DLL de torch, versión incompatible...
        log.exception("No se pudo calcular la tendencia con la CNN")
        return {"disponible": False, "motivo": "error_modelo"}

    mejor = max(range(3), key=lambda i: probs[i])
    return {
        "disponible": True,
        "tendencia": CLAVES[mejor],
        "confianza": round(probs[mejor], 3),
        "probabilidades": {c: round(p, 3) for c, p in zip(CLAVES, probs)},
        "bitacoras": len(bitacoras),
        "tramos": [
            {"nombre": TRAMOS[i], "horas_promedio": round(float(x[0, i]), 1),
             "validadas": round(float(x[1, i]), 2)}
            for i in range(3)
        ],
    }
