"""角色-权限关联表数据访问（含 RBAC 权限码读模型）。"""

from sqlalchemy import delete, select

from app.models.rbac import Permission, RolePermission
from app.repositories.base import BaseRepository


class RolePermissionRepository(BaseRepository[RolePermission]):
    model = RolePermission

    async def get_permission_ids(self, role_id: int) -> set[int]:
        res = await self.db.execute(
            select(RolePermission.permission_id).where(RolePermission.role_id == role_id)
        )
        return {r[0] for r in res.all()}

    async def replace_for_role(self, role_id: int, permission_ids: list[int]) -> None:
        await self.db.execute(delete(RolePermission).where(RolePermission.role_id == role_id))
        for pid in permission_ids:
            self.db.add(RolePermission(role_id=role_id, permission_id=pid))
        await self.db.flush()

    async def get_permission_codes(self, role_ids: set[int] | list[int]) -> set[str]:
        if not role_ids:
            return set()
        res = await self.db.execute(
            select(Permission.permission_code)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .where(RolePermission.role_id.in_(list(role_ids)))
        )
        return {r[0] for r in res.all()}
