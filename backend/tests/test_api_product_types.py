"""Tests de API para creación de productos con receta BOM (Issue #99)."""

from httpx import AsyncClient


async def test_create_product_type_with_recipe_responds_201(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    payload = {
        "nombre": "Panel Térmico",
        "descripcion": "Panel aislante industrial",
        "materiales": [
            {"material_id": 1, "cantidad_por_unidad": 2.5},
        ],
    }

    response = await client.post(
        "/api/v1/product-types/", json=payload, headers=admin_headers
    )

    assert response.status_code == 201
    body = response.json()
    assert body["nombre"] == "Panel Térmico"
    assert body["activo"] is True

    # Verifica que las líneas de receta se crearon en la misma transacción
    recipes_resp = await client.get(
        "/api/v1/recipes/",
        params={"tipo_caseton_id": body["id"]},
        headers=admin_headers,
    )
    assert recipes_resp.status_code == 200
    recipes_body = recipes_resp.json()
    assert recipes_body["total"] == 1
    assert recipes_body["items"][0]["material_id"] == 1
    assert float(recipes_body["items"][0]["cantidad_por_unidad"]) == 2.5


async def test_create_product_type_requires_admin(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    payload = {
        "nombre": "Producto Operario",
        "materiales": [{"material_id": 1, "cantidad_por_unidad": 1}],
    }
    response = await client.post(
        "/api/v1/product-types/", json=payload, headers=operario_headers
    )
    assert response.status_code == 403


async def test_create_product_type_duplicate_name_returns_409(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    payload = {
        "nombre": "Producto Unico",
        "materiales": [{"material_id": 1, "cantidad_por_unidad": 1}],
    }
    first = await client.post(
        "/api/v1/product-types/", json=payload, headers=admin_headers
    )
    assert first.status_code == 201

    duplicate = await client.post(
        "/api/v1/product-types/",
        json={**payload, "nombre": "producto unico"},
        headers=admin_headers,
    )
    assert duplicate.status_code == 409
