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

    async def get_permissions_by_roles(self, role_ids: list[int]) -> dict[int, list[dict]]:
        """批量查询多个角色的完整权限信息，返回 {role_id: [permission_dict]}。"""
        if not role_ids:
            return {}
        res = await self.db.execute(
            select(RolePermission.role_id, Permission)
            .join(Permission, Permission.id == RolePermission.permission_id)
            .where(RolePermission.role_id.in_(role_ids))
            .order_by(RolePermission.role_id, Permission.resource_domain, Permission.id)
        )
        result: dict[int, list[dict]] = {rid: [] for rid in role_ids}
        for role_id, perm in res.all():
            result[role_id].append({
                "id": perm.id,
                "permissionCode": perm.permission_code,
                "permissionName": perm.permission_name,
                "resourceDomain": perm.resource_domain,
                "actionType": perm.action_type,
            })
        return result
