"""Tests de API para Ajustes Manuales de Inventario y Auditoría (HU13)."""

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.material import Material


async def test_create_adjustment_merma(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    resp = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "MERMA",
            "cantidad": 2.0,
            "motivo": "Merma por corte de lona en taller",
        },
        headers=operario_headers,
    )
    assert resp.status_code == 201
    assert resp.json()["tipo"] == "MERMA"
    assert resp.json()["estado"] == "PENDIENTE"


async def test_create_adjustment_sobrante(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    resp = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "SOBRANTE",
            "cantidad": 3.0,
            "motivo": "Sobrante encontrado en estantería",
        },
        headers=operario_headers,
    )
    assert resp.status_code == 201
    assert resp.json()["tipo"] == "SOBRANTE"
    assert resp.json()["estado"] == "PENDIENTE"


async def test_create_adjustment_conteo_fisico(
    client: AsyncClient,
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    db_session.expire_all()
    resp = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "CONTEO_FISICO",
            "cantidad": 12.0,
            "motivo": "Conteo físico mensual de bodega",
        },
        headers=operario_headers,
    )
    assert resp.status_code == 201
    assert resp.json()["tipo"] == "CONTEO_FISICO"


async def test_create_adjustment_dano(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    resp = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "DANO",
            "cantidad": 1.0,
            "motivo": "Material dañado por humedad",
        },
        headers=operario_headers,
    )
    assert resp.status_code == 201
    assert resp.json()["estado"] == "PENDIENTE"


async def test_create_adjustment_devolucion_proveedor(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    resp = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "DEVOLUCION_PROVEEDOR",
            "cantidad": 2.0,
            "motivo": "Devolución por defecto de fábrica",
        },
        headers=operario_headers,
    )
    assert resp.status_code == 201
    assert resp.json()["tipo"] == "DEVOLUCION_PROVEEDOR"


async def test_create_adjustment_rejects_unknown_or_inactive_material(
    client: AsyncClient,
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    missing = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 99999,
            "tipo": "MERMA",
            "cantidad": 1.0,
            "motivo": "Material que no existe en BD",
        },
        headers=operario_headers,
    )
    assert missing.status_code == 404

    inact = Material(
        nombre="Insumo Inactivo Ajuste",
        unidad_medida="m",
        stock_actual=5.0,
        stock_minimo=1.0,
        activo=False,
    )
    db_session.add(inact)
    await db_session.commit()
    await db_session.refresh(inact)

    inactive_resp = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": inact.id,
            "tipo": "MERMA",
            "cantidad": 1.0,
            "motivo": "Intento de ajuste sobre material inactivo",
        },
        headers=operario_headers,
    )
    assert inactive_resp.status_code == 422


async def test_list_adjustments_with_filters_and_pagination(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "SOBRANTE",
            "cantidad": 1.0,
            "motivo": "Sobrante para probar filtros de listado",
        },
        headers=operario_headers,
    )

    resp = await client.get(
        "/api/v1/stock-adjustments/",
        params={"estado": "PENDIENTE", "tipo": "SOBRANTE", "material_id": 1},
        headers=operario_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["total"] == 1


async def test_get_adjustment_detail_and_404(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    created = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "MERMA",
            "cantidad": 1.0,
            "motivo": "Ajuste para consultar su detalle",
        },
        headers=operario_headers,
    )
    adj_id = created.json()["id"]

    ok = await client.get(
        f"/api/v1/stock-adjustments/{adj_id}", headers=operario_headers
    )
    assert ok.status_code == 200
    assert ok.json()["id"] == adj_id

    missing = await client.get(
        "/api/v1/stock-adjustments/99999", headers=operario_headers
    )
    assert missing.status_code == 404


async def test_approve_adjustment_updates_stock_and_creates_kardex_movement(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    created = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "MERMA",
            "cantidad": 3.0,
            "motivo": "Merma real aprobada por administrador",
        },
        headers=operario_headers,
    )
    adj_id = created.json()["id"]
    db_session.expire_all()

    reviewed = await client.post(
        f"/api/v1/stock-adjustments/{adj_id}/review",
        json={"aprobado": True, "observaciones": "Verificado en bodega"},
        headers=admin_headers,
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["estado"] == "APROBADO"
    assert float(reviewed.json()["stock_despues"]) == 7.0

    mat = await client.get("/api/v1/materials/1", headers=admin_headers)
    assert float(mat.json()["stock_actual"]) == 7.0

    movements = await client.get(
        "/api/v1/dashboard/movements",
        params={"tipo_movimiento": "AJUSTE_APROBADO", "material_id": 1},
        headers=admin_headers,
    )
    assert movements.status_code == 200
    assert movements.json()["total"] == 1


async def test_reject_adjustment_does_not_change_stock(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
) -> None:
    created = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "MERMA",
            "cantidad": 2.0,
            "motivo": "Solicitud que será rechazada por admin",
        },
        headers=operario_headers,
    )
    adj_id = created.json()["id"]

    rejected = await client.post(
        f"/api/v1/stock-adjustments/{adj_id}/review",
        json={"aprobado": False, "observaciones": "Conteo incorrecto"},
        headers=admin_headers,
    )
    assert rejected.status_code == 200
    assert rejected.json()["estado"] == "RECHAZADO"

    mat = await client.get("/api/v1/materials/1", headers=admin_headers)
    assert float(mat.json()["stock_actual"]) == 10.0


async def test_double_signature_and_double_review_are_blocked(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
) -> None:
    admin_req = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "SOBRANTE",
            "cantidad": 1.0,
            "motivo": "Solicitud creada por el mismo administrador",
        },
        headers=admin_headers,
    )
    admin_adj_id = admin_req.json()["id"]

    self_review = await client.post(
        f"/api/v1/stock-adjustments/{admin_adj_id}/review",
        json={"aprobado": True},
        headers=admin_headers,
    )
    assert self_review.status_code == 403

    op_req = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "SOBRANTE",
            "cantidad": 1.0,
            "motivo": "Solicitud para probar doble revisión",
        },
        headers=operario_headers,
    )
    op_adj_id = op_req.json()["id"]

    op_review = await client.post(
        f"/api/v1/stock-adjustments/{op_adj_id}/review",
        json={"aprobado": True},
        headers=operario_headers,
    )
    assert op_review.status_code == 403

    first_review = await client.post(
        f"/api/v1/stock-adjustments/{op_adj_id}/review",
        json={"aprobado": False},
        headers=admin_headers,
    )
    assert first_review.status_code == 200

    second_review = await client.post(
        f"/api/v1/stock-adjustments/{op_adj_id}/review",
        json={"aprobado": True},
        headers=admin_headers,
    )
    assert second_review.status_code == 422


async def test_approval_is_refused_when_it_would_leave_negative_stock(
    client: AsyncClient,
    admin_headers: dict[str, str],
    operario_headers: dict[str, str],
    db_session: AsyncSession,
) -> None:
    created = await client.post(
        "/api/v1/stock-adjustments/",
        json={
            "material_id": 1,
            "tipo": "MERMA",
            "cantidad": 50.0,
            "motivo": "Merma excesiva que dejaría stock negativo",
        },
        headers=operario_headers,
    )
    adj_id = created.json()["id"]
    db_session.expire_all()

    refused = await client.post(
        f"/api/v1/stock-adjustments/{adj_id}/review",
        json={"aprobado": True},
        headers=admin_headers,
    )
    assert refused.status_code == 422
