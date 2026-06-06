"""角色表数据访问。"""

from __future__ import annotations

from sqlalchemy import select

from app.models.rbac import Role
from app.repositories.base import BaseRepository


class RoleRepository(BaseRepository[Role]):
    model = Role

    async def get_by_code(self, role_code: str) -> Role | None:
        res = await self.db.execute(select(Role).where(Role.role_code == role_code))
        return res.scalar_one_or_none()

    async def list(self, keyword: str | None) -> list[Role]:
        cond = []
        if keyword:
            cond.append(Role.role_name.ilike(f"%{keyword}%"))
        res = await self.db.execute(select(Role).where(*cond).order_by(Role.id))
        return list(res.scalars().all())

    async def list_all(self) -> list[Role]:
        res = await self.db.execute(select(Role).order_by(Role.id))
        return list(res.scalars().all())
