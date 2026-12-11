"""
Base de las correcciones de la revisión (issue #206) — backend.

¿Qué? Prueba los 2 cambios del backend de la base:
      1. La previsualización de la receta devuelve el stock mínimo de cada material.
      2. La cantidad por unidad de una receta respeta el tamaño de su columna NUMERIC(10,4).
¿Para qué? (1) La pantalla de Pedidos sugiere cuánto comprar cuando falta material.
      (2) Un número que no cabe en la columna daba 500 en PostgreSQL; ahora es 422.
¿Impacto? Si alguien quita el campo o el límite, estos tests fallan.
"""

from httpx import AsyncClient


async def test_recipe_preview_includes_each_material_minimum_stock(
    client: AsyncClient, admin_headers: dict[str, str]
):
    # Arrange: un pedido del tipo 1, que tiene receta en los datos semilla
    created = await client.post(
        "/api/v1/orders/",
        json={
            "cliente": "Constructora Prueba",
            "tipo_caseton_id": 1,
            "cantidad": 10,
            "fecha_entrega_estimada": "2099-12-31",
        },
        headers=admin_headers,
    )
    assert created.status_code == 201
    materiales = (
        await client.get("/api/v1/materials/?limit=100", headers=admin_headers)
    ).json()["items"]
    minimo_por_id = {m["id"]: float(m["stock_minimo"]) for m in materiales}

    # Act
    preview = await client.get(
        f"/api/v1/orders/{created.json()['id']}/recipe-preview", headers=admin_headers
    )

    # Assert: cada material trae su stock mínimo, igual al del inventario
    assert preview.status_code == 200
    items = preview.json()["materiales"]
    assert items, "la receta del tipo 1 debe tener materiales"
    for item in items:
        assert item["stock_minimo"] == minimo_por_id[item["material_id"]]


async def test_recipe_quantity_too_large_for_its_column_is_rejected_with_422(
    client: AsyncClient, admin_headers: dict[str, str]
):
    # 1000000 tiene 7 dígitos enteros; NUMERIC(10,4) admite 6
    response = await client.post(
        "/api/v1/recipes/",
        json={"tipo_caseton_id": 1, "material_id": 1, "cantidad_por_unidad": 1000000},
        headers=admin_headers,
    )

    assert response.status_code == 422


async def test_recipe_quantity_with_more_than_four_decimals_is_rejected_with_422(
    client: AsyncClient, admin_headers: dict[str, str]
):
    response = await client.post(
        "/api/v1/recipes/",
        json={"tipo_caseton_id": 1, "material_id": 1, "cantidad_por_unidad": 2.12345},
        headers=admin_headers,
    )

    assert response.status_code == 422


async def test_recipe_quantity_at_the_column_limit_is_accepted_on_update(
    client: AsyncClient, admin_headers: dict[str, str]
):
    # Arrange: una línea de receta que ya existe en los datos semilla
    recetas = (
        await client.get(
            "/api/v1/recipes/", params={"tipo_caseton_id": 1}, headers=admin_headers
        )
    ).json()["items"]
    receta_id = recetas[0]["id"]

    # Act: el valor más grande que cabe en NUMERIC(10,4)
    response = await client.put(
        f"/api/v1/recipes/{receta_id}",
        json={"cantidad_por_unidad": 999999.9999},
        headers=admin_headers,
    )

    # Assert
    assert response.status_code == 200
    assert float(response.json()["cantidad_por_unidad"]) == 999999.9999
