"""
core/config.py — Configuración global de CASETECH ERP (Pydantic Settings v2).

Principios de seguridad aplicados:
- SecretStr / validación de JWT_SECRET (mínimo 32 bytes y rechazo de claves inseguras).
- Rechazo de credenciales de ejemplo (.env.example) fuera de development (fail-fast).
- Derivación automática de DEBUG según ENVIRONMENT.
- Parsing estricto de CORS_ORIGINS.
- Soporte para variables PostgreSQL y SQLite en pruebas.
"""

import sys
from typing import Any

from pydantic import (
    SecretStr,
    ValidationError,
    computed_field,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict

INSECURE_SECRET_KEYS = {
    "super-secret-change-in-production",
    "SUPER_SECRET_KEY_CHANGE_IN_PRODUCTION_MIN_32_BYTES_12345",
    "changeme",
    "secret",
    "password",
    "12345678901234567890123456789012",
}

# Valores literales de .env.example: sirven para que cualquiera pueda probar
# el proyecto en development sin fricción, pero NUNCA deben llegar a un
# entorno real (staging/production) — ver validate_no_placeholder_credentials.
PLACEHOLDER_CREDENTIALS = {
    "CAMBIA_ESTA_CONTRASENA",
    "CAMBIA_ESTA_CONTRASENA_ADMIN",
    "CAMBIA_ESTA_CONTRASENA_OPERARIO",
    # ¿Qué? El texto de ejemplo de JWT_SECRET en .env.example.
    # ¿Para qué? Es público (está en el repositorio) y supera el mínimo de 32 bytes, así que
    # el validador de longitud lo dejaba pasar: con él, cualquiera podría falsificar un token.
    # ¿Impacto? Fuera de development el backend se niega a arrancar con este valor.
    "GENERA_UNA_CLAVE_ALEATORIA_DE_256_BITS_MINIMO",
}


class Settings(BaseSettings):
    """
    Configuración global de la aplicación CASETECH ERP usando Pydantic Settings v2.
    Lee automáticamente las variables de entorno o el archivo .env.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # --------------------------------------------------------------------------
    # Identificación y Entorno
    # --------------------------------------------------------------------------
    PROJECT_NAME: str = "CASETECH ERP"
    # Debe coincidir con la versión de backend/pyproject.toml y con la etiqueta
    # de release de GitHub (se muestra en /health y en la documentación OpenAPI).
    VERSION: str = "1.6.3"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"
    # ¿Qué? Imprime en el log cada sentencia SQL que ejecuta SQLAlchemy.
    # ¿Para qué? Depurar consultas puntuales. Está APAGADO por defecto porque
    # llena el log de miles de líneas y entierra los errores reales.
    # ¿Impacto? Actívalo solo un rato con SQL_ECHO=true en .env.
    SQL_ECHO: bool = False

    # --------------------------------------------------------------------------
    # Seguridad y JWT
    # --------------------------------------------------------------------------
    # SEGURIDAD: JWT_SECRET no tiene valor por defecto.
    # Si la variable no está definida en el entorno / .env, Pydantic lanzará
    # ValidationError en el arranque (fail-fast). Generar con:
    #   python -c "import secrets; print(secrets.token_hex(32))"
    JWT_SECRET: SecretStr
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    @field_validator("JWT_SECRET")
    @classmethod
    def validate_jwt_secret(cls, v: SecretStr | str) -> SecretStr:
        """Valida que JWT_SECRET tenga mínimo 32 bytes y no sea una clave insegura conocida."""
        val = v.get_secret_value() if isinstance(v, SecretStr) else v
        if not val or len(val.encode("utf-8")) < 32:
            raise ValueError(
                "JWT_SECRET debe tener una longitud mínima de 32 bytes (256 bits). "
                'Genera una clave segura con: python -c "import secrets; print(secrets.token_hex(32))"'
            )
        if val.strip() in INSECURE_SECRET_KEYS:
            raise ValueError(
                "JWT_SECRET no puede ser una clave predeterminada o insegura conocida. "
                "Usa una clave aleatoria generada para cada entorno."
            )
        return SecretStr(val) if isinstance(v, str) else v

    # --------------------------------------------------------------------------
    # Base de Datos PostgreSQL
    # --------------------------------------------------------------------------
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "casetech"
    # SEGURIDAD: POSTGRES_PASSWORD sin valor por defecto → fail-fast si falta en .env
    POSTGRES_PASSWORD: SecretStr
    POSTGRES_DB: str = "casetech_db"

    DATABASE_URL: str | None = None
    ASYNC_DATABASE_URL: str | None = None

    # --------------------------------------------------------------------------
    # Siembra inicial (seeding)
    # --------------------------------------------------------------------------
    # String vacío = omitir siembra. Configurar en .env solo en dev/staging.
    ADMIN_INITIAL_PASSWORD: SecretStr = SecretStr("")
    OPERARIO_INITIAL_PASSWORD: SecretStr = SecretStr("")

    # --------------------------------------------------------------------------
    # Rate limiting
    # --------------------------------------------------------------------------
    # ¿Qué? Interruptor del límite de peticiones (slowapi), encendido por defecto.
    # ¿Para qué? Apagarlo SOLO en el backend de los E2E (docker-compose, servicio
    #   backend-e2e): la suite inicia sesión muchas veces por minuto y el límite
    #   de /auth/login (10/minuto) respondería 429 en vez de lo que se prueba.
    # ¿Impacto? En desarrollo y producción no cambia nada: sigue en True.
    RATE_LIMIT_ENABLED: bool = True

    # --------------------------------------------------------------------------
    # CORS
    # --------------------------------------------------------------------------
    CORS_ORIGINS: list[str] | str = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Any) -> list[str]:
        """
        Permite recibir CORS_ORIGINS como:
        - Lista JSON: '["http://localhost:3000", "http://localhost:5173"]'
        - String separado por comas: 'http://localhost:3000,http://localhost:5173'
        - Lista nativa de Python: ["http://localhost:3000", ...]
        """
        if isinstance(v, str):
            v_str = v.strip()
            if not v_str:
                return []
            if v_str.startswith("[") and v_str.endswith("]"):
                try:
                    import json

                    parsed = json.loads(v_str)
                    if isinstance(parsed, list):
                        return [
                            str(item).strip() for item in parsed if str(item).strip()
                        ]
                except Exception:
                    pass
            return [origin.strip() for origin in v_str.split(",") if origin.strip()]
        if isinstance(v, list):
            return [str(item).strip() for item in v if str(item).strip()]
        return [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]

    @model_validator(mode="after")
    def validate_no_placeholder_credentials(self) -> "Settings":
        """
        Fail-fast: fuera de "development", ninguna contraseña puede ser el
        texto literal de .env.example (CAMBIA_ESTA_CONTRASENA...).

        Por qué: docker-compose solo exige que estas variables no estén
        vacías, no que tengan un valor real — así que si alguien copia
        .env.example a .env sin editarlo y despliega con ENVIRONMENT
        distinto de "development", el sistema arrancaría con credenciales
        de administrador públicas y conocidas (visibles en el propio
        repositorio). En development se permiten a propósito: son las
        que la documentación (README) usa para que cualquiera pruebe el
        proyecto sin fricción.
        """
        if self.ENVIRONMENT == "development":
            return self

        campos_con_placeholder = []
        for nombre_campo, valor in (
            ("JWT_SECRET", self.JWT_SECRET),
            ("POSTGRES_PASSWORD", self.POSTGRES_PASSWORD),
            ("ADMIN_INITIAL_PASSWORD", self.ADMIN_INITIAL_PASSWORD),
            ("OPERARIO_INITIAL_PASSWORD", self.OPERARIO_INITIAL_PASSWORD),
        ):
            if valor.get_secret_value().strip() in PLACEHOLDER_CREDENTIALS:
                campos_con_placeholder.append(nombre_campo)

        if campos_con_placeholder:
            raise ValueError(
                f"ENVIRONMENT='{self.ENVIRONMENT}' pero {', '.join(campos_con_placeholder)} "
                "todavía tiene el valor de ejemplo de .env.example. Configura un "
                "valor real en .env antes de desplegar fuera de development."
            )
        return self

    @computed_field  # type: ignore[misc]
    @property
    def DEBUG(self) -> bool:
        """DEBUG es True en desarrollo/test, False en producción."""
        return self.ENVIRONMENT != "production"

    @computed_field  # type: ignore[misc]
    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        """Retorna la URL asíncrona para SQLAlchemy (asyncpg)."""
        if self.ASYNC_DATABASE_URL:
            return self.ASYNC_DATABASE_URL
        if self.DATABASE_URL:
            if self.DATABASE_URL.startswith("postgresql://"):
                return self.DATABASE_URL.replace(
                    "postgresql://", "postgresql+asyncpg://", 1
                )
            return self.DATABASE_URL
        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:"
            f"{self.POSTGRES_PASSWORD.get_secret_value()}"
            f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    @computed_field  # type: ignore[misc]
    @property
    def SQLALCHEMY_SYNC_DATABASE_URI(self) -> str:
        """Retorna la URL síncrona con psycopg2 para Alembic."""
        if self.DATABASE_URL and not self.DATABASE_URL.startswith(
            "postgresql+asyncpg://"
        ):
            return self.DATABASE_URL
        return (
            f"postgresql+psycopg2://{self.POSTGRES_USER}:"
            f"{self.POSTGRES_PASSWORD.get_secret_value()}"
            f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )


def load_settings() -> Settings:
    """
    ¿Qué? Carga la configuración y, si falta o es inválida alguna variable de
    entorno, termina el arranque con un mensaje claro en español.
    ¿Para qué? Sin esto, una variable faltante muestra un traceback largo de
    Pydantic que un principiante no sabe interpretar.
    ¿Impacto? El backend no arranca con configuración insegura o incompleta
    (fail-fast), y dice exactamente qué variable corregir y dónde.
    """
    try:
        return Settings()  # type: ignore[call-arg]  # Los campos obligatorios se leen desde .env
    except ValidationError as exc:
        lineas = []
        for error in exc.errors():
            variable = ".".join(str(parte) for parte in error["loc"])
            if error["type"] == "missing":
                detalle = "falta definirla (agrégala en el archivo .env)."
            else:
                detalle = str(error["msg"]).removeprefix("Value error, ")
            lineas.append(
                f"  • {variable}: {detalle}" if variable else f"  • {detalle}"
            )

        print(
            "\n❌ CASETECH no pudo arrancar: la configuración de entorno es inválida.\n"
            + "\n".join(lineas)
            + "\n\nQué hacer: copia .env.example a .env, reemplaza los valores de "
            "ejemplo (CAMBIA_ESTA_...) y vuelve a iniciar.\n",
            file=sys.stderr,
        )
        raise SystemExit(1) from None


settings = load_settings()
