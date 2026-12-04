"""Tests de API para Materiales e Insumos y Compras a Proveedores."""

from datetime import date

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.material import Material
from app.models.provider import Provider


async def test_create_material_and_reject_duplicate_or_operario(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
) -> None:
    payload = {
        "nombre": "Acero Galvanizado 1/2",
        "unidad_medida": "m",
        "stock_actual": 25.0,
        "stock_minimo": 5.0,
    }

    forbidden = await client.post(
        "/api/v1/materials/", json=payload, headers=operario_headers
    )
    assert forbidden.status_code == 403

    created = await client.post(
        "/api/v1/materials/", json=payload, headers=admin_headers
    )
    assert created.status_code == 201
    body = created.json()
    assert body["nombre"] == "Acero Galvanizado 1/2"
    assert float(body["stock_actual"]) == 25.0
    assert body["activo"] is True

    duplicate = await client.post(
        "/api/v1/materials/", json=payload, headers=admin_headers
    )
    assert duplicate.status_code == 409


async def test_list_materials_filters_by_nombre_activo_and_alerta_stock(
    client: AsyncClient,
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    inactivo = Material(
        nombre="Material Inactivo Prueba",
        unidad_medida="und",
        stock_actual=10,
        stock_minimo=1,
        activo=False,
    )
    db_session.add(inactivo)
    await db_session.commit()

    resp_all = await client.get("/api/v1/materials/", headers=operario_headers)
    assert resp_all.status_code == 200
    assert resp_all.json()["total"] == 3

    resp_active = await client.get(
        "/api/v1/materials/", params={"activo": True}, headers=operario_headers
    )
    assert resp_active.status_code == 200
    assert resp_active.json()["total"] == 2

    resp_name = await client.get(
        "/api/v1/materials/", params={"nombre": "Lona"}, headers=operario_headers
    )
    assert resp_name.status_code == 200
    assert resp_name.json()["total"] == 1
    assert "Lona" in resp_name.json()["items"][0]["nombre"]

    resp_alert = await client.get(
        "/api/v1/materials/", params={"alerta_stock": True}, headers=operario_headers
    )
    assert resp_alert.status_code == 200
    items = resp_alert.json()["items"]
    assert len(items) == 1
    assert items[0]["id"] == 2


async def test_get_material_detail_and_404(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    ok = await client.get("/api/v1/materials/1", headers=operario_headers)
    assert ok.status_code == 200
    assert ok.json()["id"] == 1

    missing = await client.get("/api/v1/materials/99999", headers=operario_headers)
    assert missing.status_code == 404


async def test_update_material_and_toggle_status(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
) -> None:
    upd_forbidden = await client.put(
        "/api/v1/materials/1",
        json={"nombre": "Lona Editada"},
        headers=operario_headers,
    )
    assert upd_forbidden.status_code == 403

    updated = await client.put(
        "/api/v1/materials/1",
        json={"nombre": "Lona Editada 600D", "stock_minimo": 8.0},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["nombre"] == "Lona Editada 600D"
    assert float(updated.json()["stock_minimo"]) == 8.0

    toggled_off = await client.patch(
        "/api/v1/materials/1/status", headers=admin_headers
    )
    assert toggled_off.status_code == 200
    assert toggled_off.json()["activo"] is False

    toggled_on = await client.patch(
        "/api/v1/materials/1/status", headers=admin_headers
    )
    assert toggled_on.status_code == 200
    assert toggled_on.json()["activo"] is True


async def test_register_purchase_raises_stock_and_can_be_listed_and_read(
    client: AsyncClient,
    admin_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    provider = Provider(
        nit="900111222-1",
        nombre_empresa="Proveedor Lonas SAS",
        activo=True,
    )
    db_session.add(provider)
    await db_session.commit()
    await db_session.refresh(provider)
    provider_id = provider.id
    db_session.expire_all()

    payload = {
        "proveedor_id": provider_id,
        "fecha_compra": date.today().isoformat(),
        "observaciones": "Factura 001",
        "items": [
            {"material_id": 1, "cantidad": 5.0, "precio_unitario": 12000.0},
        ],
    }

    resp = await client.post("/api/v1/purchases/", json=payload, headers=admin_headers)
    assert resp.status_code == 201
    body = resp.json()
    assert float(body["total"]) == 60000.0
    assert len(body["items"]) == 1

    mat = await client.get("/api/v1/materials/1", headers=admin_headers)
    assert mat.status_code == 200
    assert float(mat.json()["stock_actual"]) == 15.0

    listed = await client.get(
        "/api/v1/purchases/",
        params={"proveedor_id": provider_id, "codigo_compra": body["codigo_compra"]},
        headers=admin_headers,
    )
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    detail = await client.get(
        f"/api/v1/purchases/{body['id']}", headers=admin_headers
    )
    assert detail.status_code == 200
    assert detail.json()["codigo_compra"] == body["codigo_compra"]


async def test_purchase_is_rejected_for_unknown_or_inactive_provider_and_material(
    client: AsyncClient,
    admin_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    active_provider = Provider(
        nit="900222333-1", nombre_empresa="Activo SAS", activo=True
    )
    inactive_provider = Provider(
        nit="900333444-1", nombre_empresa="Inactivo SAS", activo=False
    )
    inactive_material = Material(
        nombre="Resina Inactiva",
        unidad_medida="kg",
        stock_actual=1.0,
        stock_minimo=1.0,
        activo=False,
    )
    db_session.add_all([active_provider, inactive_provider, inactive_material])
    await db_session.commit()
    await db_session.refresh(active_provider)
    await db_session.refresh(inactive_provider)
    await db_session.refresh(inactive_material)
    active_provider_id = active_provider.id
    inactive_provider_id = inactive_provider.id
    inactive_material_id = inactive_material.id
    db_session.expire_all()

    base_item = [{"material_id": 1, "cantidad": 2.0, "precio_unitario": 1000.0}]
    today = date.today().isoformat()

    unknown_prov = await client.post(
        "/api/v1/purchases/",
        json={"proveedor_id": 99999, "fecha_compra": today, "items": base_item},
        headers=admin_headers,
    )
    assert unknown_prov.status_code == 404

    inact_prov = await client.post(
        "/api/v1/purchases/",
        json={
            "proveedor_id": inactive_provider_id,
            "fecha_compra": today,
            "items": base_item,
        },
        headers=admin_headers,
    )
    assert inact_prov.status_code == 422

    unknown_mat = await client.post(
        "/api/v1/purchases/",
        json={
            "proveedor_id": active_provider_id,
            "fecha_compra": today,
            "items": [{"material_id": 99999, "cantidad": 2.0, "precio_unitario": 1000.0}],
        },
        headers=admin_headers,
    )
    assert unknown_mat.status_code == 404

    inact_mat = await client.post(
        "/api/v1/purchases/",
        json={
            "proveedor_id": active_provider_id,
            "fecha_compra": today,
            "items": [
                {
                    "material_id": inactive_material_id,
                    "cantidad": 2.0,
                    "precio_unitario": 1000.0,
                }
            ],
        },
        headers=admin_headers,
    )
    assert inact_mat.status_code == 422
    assert "Resina Inactiva" in inact_mat.json()["detail"]


async def test_list_purchases_filters_by_date_range_and_404_detail(
    client: AsyncClient,
    admin_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    provider = Provider(
        nit="900444555-1", nombre_empresa="Proveedor Fechas", activo=True
    )
    db_session.add(provider)
    await db_session.commit()
    await db_session.refresh(provider)
    provider_id = provider.id
    db_session.expire_all()

    today = date.today().isoformat()
    created = await client.post(
        "/api/v1/purchases/",
        json={
            "proveedor_id": provider_id,
            "fecha_compra": today,
            "items": [{"material_id": 1, "cantidad": 1.0, "precio_unitario": 500.0}],
        },
        headers=admin_headers,
    )
    assert created.status_code == 201

    filtered = await client.get(
        "/api/v1/purchases/",
        params={"fecha_desde": today, "fecha_hasta": today},
        headers=admin_headers,
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1

    missing = await client.get("/api/v1/purchases/99999", headers=admin_headers)
    assert missing.status_code == 404
