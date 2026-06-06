"""泛型仓储基类，提供各模块共用的主键 CRUD 原语（合成复用）。"""

from typing import Generic, TypeVar

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db.base import Base

ModelT = TypeVar("ModelT", bound=Base)


class BaseRepository(Generic[ModelT]):
    model: type[ModelT]

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get(self, pk: int) -> ModelT | None:
        return await self.db.get(self.model, pk)

    async def add(self, entity: ModelT) -> ModelT:
        self.db.add(entity)
        await self.db.flush()
        return entity

    async def delete(self, entity: ModelT) -> None:
        await self.db.delete(entity)
