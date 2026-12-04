"""Tests de API para el módulo de Proveedores."""

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.provider import Provider


async def test_list_providers_hides_inactive_and_searches_by_name_or_nit(
    client: AsyncClient,
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    p1 = Provider(
        nit="900100200-1",
        nombre_empresa="Maderas del Norte SAS",
        activo=True,
    )
    p2 = Provider(
        nit="800999888-2",
        nombre_empresa="Lonas Inactivas Ltda",
        activo=False,
    )
    db_session.add_all([p1, p2])
    await db_session.commit()

    resp_default = await client.get("/api/v1/providers/", headers=operario_headers)
    assert resp_default.status_code == 200
    assert resp_default.json()["total"] == 1
    assert resp_default.json()["items"][0]["nit"] == "900100200-1"

    resp_all = await client.get(
        "/api/v1/providers/",
        params={"include_inactive": True},
        headers=operario_headers,
    )
    assert resp_all.status_code == 200
    assert resp_all.json()["total"] == 2

    resp_nit = await client.get(
        "/api/v1/providers/", params={"search": "900100"}, headers=operario_headers
    )
    assert resp_nit.status_code == 200
    assert resp_nit.json()["total"] == 1

    resp_name = await client.get(
        "/api/v1/providers/", params={"search": "Maderas"}, headers=operario_headers
    )
    assert resp_name.status_code == 200
    assert resp_name.json()["total"] == 1


async def test_get_provider_detail_and_404(
    client: AsyncClient,
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    provider = Provider(
        nit="900555666-1", nombre_empresa="Proveedor Detalle", activo=True
    )
    db_session.add(provider)
    await db_session.commit()
    await db_session.refresh(provider)

    ok = await client.get(
        f"/api/v1/providers/{provider.id}", headers=operario_headers
    )
    assert ok.status_code == 200
    assert ok.json()["nit"] == "900555666-1"

    missing = await client.get("/api/v1/providers/99999", headers=operario_headers)
    assert missing.status_code == 404


async def test_update_provider_keeps_nit_immutable_and_forbids_operario(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    provider = Provider(
        nit="900777888-1", nombre_empresa="Original SAS", activo=True
    )
    db_session.add(provider)
    await db_session.commit()
    await db_session.refresh(provider)

    forbidden = await client.put(
        f"/api/v1/providers/{provider.id}",
        json={"nombre_empresa": "Intento Operario"},
        headers=operario_headers,
    )
    assert forbidden.status_code == 403

    updated = await client.put(
        f"/api/v1/providers/{provider.id}",
        json={
            "nombre_empresa": "Actualizada SAS",
            "contacto_nombre": "Ana Gómez",
            "nit": "111111111-9",
        },
        headers=admin_headers,
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["nombre_empresa"] == "Actualizada SAS"
    assert body["contacto_nombre"] == "Ana Gómez"
    assert body["nit"] == "900777888-1"


async def test_toggle_provider_status_and_forbids_operario(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    provider = Provider(
        nit="900888999-1", nombre_empresa="Toggle SAS", activo=True
    )
    db_session.add(provider)
    await db_session.commit()
    await db_session.refresh(provider)

    forbidden = await client.patch(
        f"/api/v1/providers/{provider.id}/status", headers=operario_headers
    )
    assert forbidden.status_code == 403

    off = await client.patch(
        f"/api/v1/providers/{provider.id}/status", headers=admin_headers
    )
    assert off.status_code == 200
    assert off.json()["activo"] is False

    on = await client.patch(
        f"/api/v1/providers/{provider.id}/status", headers=admin_headers
    )
    assert on.status_code == 200
    assert on.json()["activo"] is True


async def test_update_and_toggle_nonexistent_provider_return_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    upd = await client.put(
        "/api/v1/providers/99999",
        json={"nombre_empresa": "No Existe"},
        headers=admin_headers,
    )
    assert upd.status_code == 404

    tog = await client.patch("/api/v1/providers/99999/status", headers=admin_headers)
    assert tog.status_code == 404
