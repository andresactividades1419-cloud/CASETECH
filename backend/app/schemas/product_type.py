"""
schemas/product_type.py — Esquemas Pydantic v2 para el catálogo de Tipos de Casetón (tipos_caseton).

Permite exponer el selector de tipos de casetón al frontend sin necesidad
de un módulo CRUD completo en esta fase.
"""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator


class ProductTypeRecipeItemCreate(BaseModel):
    """Material y cantidad por unidad para la receta inicial de un producto nuevo."""

    material_id: int = Field(..., gt=0, description="ID del material/insumo.")
    cantidad_por_unidad: Decimal = Field(
        ...,
        gt=0,
        description="Cantidad de material consumida por cada unidad fabricada.",
    )


class ProductTypeCreate(BaseModel):
    """Payload para crear un producto/tipo nuevo junto con su receta BOM completa."""

    nombre: str = Field(
        ..., min_length=1, max_length=255, description="Nombre del producto."
    )
    descripcion: str | None = Field(
        default=None, max_length=1000, description="Descripción opcional del producto."
    )
    materiales: list[ProductTypeRecipeItemCreate] = Field(
        ...,
        min_length=1,
        description="Lista de materiales y cantidades por unidad de la receta BOM.",
    )

    @field_validator("nombre")
    @classmethod
    def validate_nombre_not_blank(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("El nombre del producto no puede estar vacío.")
        return cleaned

    @field_validator("materiales")
    @classmethod
    def validate_unique_materials(
        cls, items: list[ProductTypeRecipeItemCreate]
    ) -> list[ProductTypeRecipeItemCreate]:
        seen: set[int] = set()
        for item in items:
            if item.material_id in seen:
                raise ValueError(
                    "No se puede repetir el mismo material en la receta del producto."
                )
            seen.add(item.material_id)
        return items


class ProductTypeResponse(BaseModel):
    """Respuesta pública de un tipo de casetón para selectores del frontend."""

    id: int = Field(..., description="Identificador único del tipo de casetón.")
    nombre: str = Field(..., description="Nombre descriptivo del tipo de casetón.")
    descripcion: str | None = Field(
        default=None, description="Descripción técnica del casetón."
    )
    activo: bool = Field(
        ..., description="Indica si el tipo de casetón está disponible para producción."
    )
    created_at: datetime = Field(..., description="Fecha de registro en el catálogo.")

    model_config = {"from_attributes": True}


class ProductTypeListResponse(BaseModel):
    """Respuesta paginada para el catálogo de tipos de casetón."""

    total: int = Field(..., description="Total de tipos de casetón activos.")
    items: list[ProductTypeResponse] = Field(
        ..., description="Lista de tipos de casetón disponibles."
    )
