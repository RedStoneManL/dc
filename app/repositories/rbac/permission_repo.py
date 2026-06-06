"""权限表数据访问。"""

from __future__ import annotations

from sqlalchemy import select

from app.models.rbac import Permission
from app.repositories.base import BaseRepository


class PermissionRepository(BaseRepository[Permission]):
    model = Permission

    async def get_by_code(self, permission_code: str) -> Permission | None:
        res = await self.db.execute(select(Permission).where(Permission.permission_code == permission_code))
        return res.scalar_one_or_none()

    async def list(self, resource_domain: str | None) -> list[Permission]:
        cond = []
        if resource_domain:
            cond.append(Permission.resource_domain == resource_domain)
        res = await self.db.execute(select(Permission).where(*cond).order_by(Permission.id))
        return list(res.scalars().all())

    async def list_all(self) -> list[Permission]:
        res = await self.db.execute(select(Permission).order_by(Permission.id))
        return list(res.scalars().all())
