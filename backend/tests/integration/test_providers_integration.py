"""
Proveedores sin correo contra PostgreSQL real (hallazgo E2E de la semana 7).

¿Qué? Crea un proveedor sin correo por el API (pasa por sp_crear_proveedor) y lista
      proveedores aunque haya filas viejas guardadas con correo vacío ('').
¿Para qué? El servicio enviaba "" al procedimiento; la fila quedaba con '' y la
      respuesta fallaba (no es un correo válido): 500 al crear y 500 al LISTAR. SQLite
      no lo veía porque no ejecuta el procedimiento.
¿Impacto? Si alguien vuelve a enviar "" o quita la protección de ProviderRead, falla.
"""

import uuid

from httpx import AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.provider import Provider


def _nit_unico() -> str:
    return f"9{uuid.uuid4().int % 10**8:08d}-{uuid.uuid4().int % 10}"


async def test_create_provider_without_email_saves_null_and_responds_201(
    pg_client: AsyncClient, pg_session: AsyncSession, pg_admin_headers: dict[str, str]
):
    # Act: solo los campos obligatorios, como cuando la persona deja el correo vacío
    nit = _nit_unico()
    response = await pg_client.post(
        "/api/v1/providers/",
        json={"nit": nit, "nombre_empresa": "Ferretería Sin Correo"},
        headers=pg_admin_headers,
    )

    # Assert: 201, y en la BD el correo quedó NULL (no '')
    assert response.status_code == 201
    assert response.json()["contacto_email"] is None
    correo = (
        await pg_session.execute(
            select(Provider.contacto_email).where(Provider.nit == nit)
        )
    ).scalar_one()
    assert correo is None


async def test_list_providers_works_even_with_an_old_row_saved_with_empty_email(
    pg_client: AsyncClient, pg_session: AsyncSession, pg_admin_headers: dict[str, str]
):
    # Arrange: una fila como las que dejaba el defecto (correo = '')
    nit = _nit_unico()
    await pg_session.execute(
        text(
            "INSERT INTO proveedores (nit, nombre_empresa, contacto_email) "
            "VALUES (:nit, 'Proveedor Viejo', '')"
        ),
        {"nit": nit},
    )
    await pg_session.flush()

    # Act
    response = await pg_client.get(
        "/api/v1/providers/", params={"search": nit}, headers=pg_admin_headers
    )

    # Assert: el listado responde y esa fila sale "sin correo"
    assert response.status_code == 200
    fila = next(p for p in response.json()["items"] if p["nit"] == nit)
    assert fila["contacto_email"] is None
