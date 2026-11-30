"""Tests de API para Dashboard, Kardex, Bitácora de Auditoría y Exportación CSV."""

from datetime import date

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.provider import Provider


async def _seed_purchase_for_kardex(
    client: AsyncClient, admin_headers: dict[str, str], db_session: AsyncSession
) -> None:
    provider = Provider(
        nit="901000111-1", nombre_empresa="Proveedor Kardex", activo=True
    )
    db_session.add(provider)
    await db_session.commit()
    await db_session.refresh(provider)
    provider_id = provider.id
    db_session.expire_all()

    resp = await client.post(
        "/api/v1/purchases/",
        json={
            "proveedor_id": provider_id,
            "fecha_compra": date.today().isoformat(),
            "items": [{"material_id": 1, "cantidad": 4.0, "precio_unitario": 2500.0}],
        },
        headers=admin_headers,
    )
    assert resp.status_code == 201


async def test_dashboard_metrics_returns_kpis_for_authenticated_users(
    client: AsyncClient,
    operario_headers: dict[str, str],
) -> None:
    resp = await client.get("/api/v1/dashboard/metrics", headers=operario_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert "kpis" in body
    assert "materiales_alerta_stock" in body["kpis"]
    assert "pedidos_en_produccion" in body["kpis"]


async def test_movements_kardex_lists_and_filters_with_pagination(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    await _seed_purchase_for_kardex(client, admin_headers, db_session)

    resp = await client.get(
        "/api/v1/dashboard/movements",
        params={"tipo_movimiento": "INGRESO_COMPRA", "material_id": 1, "page": 1, "limit": 10},
        headers=operario_headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] >= 1
    assert body["items"][0]["tipo_movimiento"] == "INGRESO_COMPRA"
    assert "Lona" in body["items"][0]["material_nombre"]


async def test_movements_csv_export_is_admin_only_and_respects_filters(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    await _seed_purchase_for_kardex(client, admin_headers, db_session)

    forbidden = await client.get(
        "/api/v1/dashboard/movements/export-csv", headers=operario_headers
    )
    assert forbidden.status_code == 403

    ok = await client.get(
        "/api/v1/dashboard/movements/export-csv",
        params={"tipo_movimiento": "INGRESO_COMPRA", "material_id": 1},
        headers=admin_headers,
    )
    assert ok.status_code == 200
    assert "text/csv" in ok.headers["content-type"]
    assert "INGRESO_COMPRA" in ok.text


async def test_audit_logs_is_admin_only_and_filters(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    await _seed_purchase_for_kardex(client, admin_headers, db_session)

    forbidden = await client.get(
        "/api/v1/dashboard/audit-logs", headers=operario_headers
    )
    assert forbidden.status_code == 403

    ok = await client.get(
        "/api/v1/dashboard/audit-logs",
        params={"entidad": "compras", "usuario_id": 1},
        headers=admin_headers,
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["total"] >= 1
    assert body["items"][0]["entidad"] == "compras"


async def test_audit_logs_csv_export_is_admin_only(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    await _seed_purchase_for_kardex(client, admin_headers, db_session)

    forbidden = await client.get(
        "/api/v1/dashboard/audit-logs/export-csv", headers=operario_headers
    )
    assert forbidden.status_code == 403

    ok = await client.get(
        "/api/v1/dashboard/audit-logs/export-csv",
        params={"entidad": "compras"},
        headers=admin_headers,
    )
    assert ok.status_code == 200
    assert "text/csv" in ok.headers["content-type"]
    assert "compras" in ok.text
