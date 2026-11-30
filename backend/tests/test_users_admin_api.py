"""Tests de API para gestión administrativa de Usuarios (solo ADMINISTRADOR)."""

from httpx import AsyncClient


async def test_users_endpoints_forbid_operario(
    client: AsyncClient, operario_headers: dict[str, str]
) -> None:
    assert (await client.get("/api/v1/users/", headers=operario_headers)).status_code == 403
    assert (
        await client.post(
            "/api/v1/users/",
            json={
                "email": "nuevo@casetech.com",
                "nombre_completo": "Nuevo",
                "password": "Password1",
                "rol_id": 2,
            },
            headers=operario_headers,
        )
    ).status_code == 403
    assert (
        await client.get("/api/v1/users/1", headers=operario_headers)
    ).status_code == 403
    assert (
        await client.put(
            "/api/v1/users/2",
            json={"nombre_completo": "Cambio"},
            headers=operario_headers,
        )
    ).status_code == 403
    assert (
        await client.patch("/api/v1/users/2/status", headers=operario_headers)
    ).status_code == 403


async def test_list_users_supports_search_and_role_filter(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    resp = await client.get("/api/v1/users/", headers=admin_headers)
    assert resp.status_code == 200
    assert resp.json()["total"] == 2

    by_search = await client.get(
        "/api/v1/users/", params={"search": "operario"}, headers=admin_headers
    )
    assert by_search.status_code == 200
    assert by_search.json()["total"] == 1
    assert by_search.json()["items"][0]["email"] == "operario@casetech.com"

    by_role = await client.get(
        "/api/v1/users/", params={"rol_id": 1}, headers=admin_headers
    )
    assert by_role.status_code == 200
    assert by_role.json()["total"] == 1
    assert by_role.json()["items"][0]["email"] == "admin@casetech.com"


async def test_create_user_and_reject_duplicate_email_or_unknown_role(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    payload = {
        "email": "planta2@casetech.com",
        "nombre_completo": "Operario Planta 2",
        "password": "Password1",
        "rol_id": 2,
    }
    created = await client.post("/api/v1/users/", json=payload, headers=admin_headers)
    assert created.status_code == 201
    assert created.json()["email"] == "planta2@casetech.com"
    assert created.json()["rol_nombre"] == "OPERARIO"

    dup = await client.post("/api/v1/users/", json=payload, headers=admin_headers)
    assert dup.status_code == 409

    bad_role = await client.post(
        "/api/v1/users/",
        json={**payload, "email": "otro@casetech.com", "rol_id": 999},
        headers=admin_headers,
    )
    assert bad_role.status_code == 422


async def test_get_user_detail_and_404(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    ok = await client.get("/api/v1/users/2", headers=admin_headers)
    assert ok.status_code == 200
    assert ok.json()["email"] == "operario@casetech.com"

    missing = await client.get("/api/v1/users/99999", headers=admin_headers)
    assert missing.status_code == 404


async def test_update_user_success_and_password_change(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    resp = await client.put(
        "/api/v1/users/2",
        json={"nombre_completo": "Operario Actualizado", "password": "NewPassword1"},
        headers=admin_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["nombre_completo"] == "Operario Actualizado"


async def test_update_user_rejects_taken_email_unknown_role_and_self_deactivation(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    taken = await client.put(
        "/api/v1/users/2",
        json={"email": "admin@casetech.com"},
        headers=admin_headers,
    )
    assert taken.status_code == 409

    bad_role = await client.put(
        "/api/v1/users/2",
        json={"rol_id": 999},
        headers=admin_headers,
    )
    assert bad_role.status_code == 422

    self_off = await client.put(
        "/api/v1/users/1",
        json={"activo": False},
        headers=admin_headers,
    )
    assert self_off.status_code == 422


async def test_toggle_user_status_blocks_self_deactivation_and_toggles_other(
    client: AsyncClient, admin_headers: dict[str, str]
) -> None:
    self_toggle = await client.patch(
        "/api/v1/users/1/status", headers=admin_headers
    )
    assert self_toggle.status_code == 422

    off = await client.patch("/api/v1/users/2/status", headers=admin_headers)
    assert off.status_code == 200
    assert off.json()["activo"] is False

    on = await client.patch("/api/v1/users/2/status", headers=admin_headers)
    assert on.status_code == 200
    assert on.json()["activo"] is True
