"""RBAC 权限判定服务（《数据中心设计-v5》§2.7.4 / §2.7.5）。

判定流程：取用户在目标项目的角色 + 全局角色 → 求权限并集 → 比对所需权限码；
管理员（全局 ADMIN）直接放行。
"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.rbac import ROLE_CODE_ADMIN
from app.core.errors import ApiError, ErrorCode
from app.models.auth import User
from app.repositories.project import UserProjectRoleRepository
from app.repositories.rbac import RolePermissionRepository


class RbacService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.upr_repo = UserProjectRoleRepository(db)
        self.role_perm_repo = RolePermissionRepository(db)

    async def is_admin(self, user_id: int) -> bool:
        return await self.upr_repo.user_has_global_role(user_id, ROLE_CODE_ADMIN)

    async def get_permission_codes(self, user_id: int, project_pk: int | None) -> set[str]:
        role_ids = await self.upr_repo.get_role_ids(user_id, project_pk)
        if not role_ids:
            return set()
        return await self.role_perm_repo.get_permission_codes(role_ids)

    async def has_permission(self, user_id: int, code: str, project_pk: int | None = None) -> bool:
        if await self.is_admin(user_id):
            return True
        codes = await self.get_permission_codes(user_id, project_pk)
        return code in codes

    async def enforce(self, user: User | None, code: str, project_pk: int | None = None) -> None:
        """可选鉴权：user 为 None（机机调用）直接放行；否则比对权限码，不通过 403。"""
        if user is None:
            return
        if not await self.has_permission(user.id, code, project_pk):
            raise ApiError(ErrorCode.FORBIDDEN, f"无权限：{code}")

    async def require(self, user: User, code: str, project_pk: int | None = None) -> None:
        """强制鉴权：必须有权限，否则 403。"""
        if not await self.has_permission(user.id, code, project_pk):
            raise ApiError(ErrorCode.FORBIDDEN, f"无权限：{code}")

    async def get_accessible_modules(self, user_id: int) -> set[str]:
        """跨项目合并该用户所有角色授予的 module:{code} 权限，返回模块码集合。"""
        if await self.is_admin(user_id):
            from app.constants.modules import ALL_MODULE_CODES
            return set(ALL_MODULE_CODES)
        role_ids = await self.upr_repo.get_all_role_ids(user_id)
        if not role_ids:
            return set()
        codes = await self.role_perm_repo.get_permission_codes(role_ids)
        prefix = "module:"
        return {c[len(prefix):] for c in codes if c.startswith(prefix)}
