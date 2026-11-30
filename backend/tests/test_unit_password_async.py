"""
bcrypt fuera del bucle de eventos (hallazgo E2E de la semana 7).

¿Qué? Prueba que verify_password_async y get_password_hash_async dan el mismo resultado
      que las funciones originales, que corren en OTRO hilo y que, mientras bcrypt
      calcula, el servidor sigue atendiendo otras tareas.
¿Para qué? bcrypt llamado directo en un endpoint async bloqueaba TODAS las peticiones
      (con 10 logins a la vez, /health tardaba 46 veces más).
¿Impacto? Si alguien vuelve a llamar bcrypt directo desde el hilo del servidor, el test
      del "latido" y el del hilo fallan.
"""

import asyncio
import threading
import time
from unittest.mock import patch

from app.core import security
from app.core.security import (
    get_password_hash,
    get_password_hash_async,
    verify_password,
    verify_password_async,
)


async def test_async_versions_give_the_same_result_as_the_originals():
    # Arrange
    hashed = await get_password_hash_async("Clave-Segura-123")

    # Act + Assert: el hash async lo verifica la función original, y al revés
    assert verify_password("Clave-Segura-123", hashed)
    assert await verify_password_async(
        "Clave-Segura-123", get_password_hash("Clave-Segura-123")
    )
    assert not await verify_password_async("Otra-Clave-999", hashed)


async def test_bcrypt_runs_in_another_thread_not_in_the_server_thread():
    # Arrange: dobles (spies) que anotan en qué hilo se ejecutan
    hilos: dict[str, int] = {}

    def verificar_falso(plain: str, hashed: str) -> bool:
        hilos["verify"] = threading.get_ident()
        return True

    def hashear_falso(password: str) -> str:
        hilos["hash"] = threading.get_ident()
        return "hash"

    hilo_del_servidor = threading.get_ident()

    # Act
    with (
        patch.object(security, "verify_password", verificar_falso),
        patch.object(security, "get_password_hash", hashear_falso),
    ):
        await verify_password_async("a", "b")
        await get_password_hash_async("a")

    # Assert
    assert hilos["verify"] != hilo_del_servidor
    assert hilos["hash"] != hilo_del_servidor


async def test_server_keeps_working_while_bcrypt_is_calculating():
    # Arrange: un bcrypt "lento" de 0,3 s y un latido que cuenta cuántas veces el
    # bucle de eventos logra correr otra tarea mientras tanto
    def bcrypt_lento(plain: str, hashed: str) -> bool:
        time.sleep(0.3)  # simula el costo de bcrypt (bloquea su propio hilo)
        return True

    latidos = 0

    async def latido() -> None:
        nonlocal latidos
        while True:
            latidos += 1
            await asyncio.sleep(0.01)

    # Act
    with patch.object(security, "verify_password", bcrypt_lento):
        tarea = asyncio.create_task(latido())
        await verify_password_async("a", "b")
        tarea.cancel()

    # Assert: en 0,3 s el latido corrió muchas veces. Si bcrypt bloqueara el bucle,
    # el latido no habría podido correr ni una vez durante el cálculo.
    assert latidos >= 10
