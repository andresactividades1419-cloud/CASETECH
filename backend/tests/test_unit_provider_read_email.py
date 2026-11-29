"""
ProviderRead: un correo vacío guardado en la BD se lee como "sin correo" (semana 7).

¿Qué? Prueba el validador correo_vacio_es_none de ProviderRead.
¿Para qué? Es la regla que evita el 500 al listar proveedores guardados con correo ''.
¿Impacto? Test unitario rápido, sin BD; el de integración queda como red de seguridad.
"""

from datetime import UTC, datetime

import pytest

from app.schemas.provider import ProviderRead

BASE = {
    "id": 1,
    "nit": "900123456-7",
    "nombre_empresa": "Aceros del Valle",
    "activo": True,
    "created_at": datetime(2026, 11, 28, tzinfo=UTC),
}


@pytest.mark.parametrize("correo", ["", "   ", None])
def test_provider_read_treats_empty_email_as_none(correo: str | None):
    proveedor = ProviderRead.model_validate({**BASE, "contacto_email": correo})

    assert proveedor.contacto_email is None


def test_provider_read_keeps_a_real_email():
    proveedor = ProviderRead.model_validate(
        {**BASE, "contacto_email": "compras@aceros.com"}
    )

    assert proveedor.contacto_email == "compras@aceros.com"
