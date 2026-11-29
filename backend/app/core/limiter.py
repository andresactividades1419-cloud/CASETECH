"""
core/limiter.py — Configuración de limitación de tasa (Rate Limiting) con slowapi.
"""

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings

# Limiter global identificado por dirección IP remota.
# ¿Qué? enabled lee RATE_LIMIT_ENABLED (True salvo en el backend de los E2E).
# ¿Para qué? Que la suite E2E pueda iniciar sesión muchas veces sin recibir 429.
# ¿Impacto? Con enabled=False, @limiter.limit(...) deja pasar todas las peticiones.
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["200/minute"],
    enabled=settings.RATE_LIMIT_ENABLED,
)
