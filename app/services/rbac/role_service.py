"""角色配置服务（《数据中心设计-v5》§4.3.14）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.modules import module_name
from app.constants.rbac import BUILTIN_ROLE_CODES
from app.core.errors import ApiError, ErrorCode
from app.models.rbac import Role
from app.repositories.rbac import RolePermissionRepository, RoleRepository
from app.schemas.rbac import RoleCreateReq, RolePermissionsReq, RoleUpdateReq
from app.services.audit import AuditService


def _role_dict(
    r: Role,
    user_count: int = 0,
    permissions: list[dict] | None = None,
) -> dict:
    perms = permissions or []
    modules = [
        {"moduleCode": p["actionType"], "moduleName": module_name(p["actionType"]) or p["actionType"]}
        for p in perms
        if p.get("resourceDomain") == "module"
    ]
    return {
        "id": r.id,
        "roleCode": r.role_code,
        "roleName": r.role_name,
        "description": r.description,
        "userCount": user_count,
        "permissions": perms,
        "modules": modules,
    }


class RoleService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = RoleRepository(db)
        self.role_perm_repo = RolePermissionRepository(db)
        self.audit = AuditService(db)

    async def list(self, keyword: str | None) -> list[dict]:
        roles = await self.repo.list(keyword)
        if not roles:
            return []
        role_ids = [r.id for r in roles]
        user_counts = await self.repo.count_users_by_role()
        perms_map = await self.role_perm_repo.get_permissions_by_roles(role_ids)
        return [
            _role_dict(r, user_counts.get(r.id, 0), perms_map.get(r.id, []))
            for r in roles
        ]

    async def create(self, body: RoleCreateReq) -> dict:
        if await self.repo.get_by_code(body.role_code):
            raise ApiError(ErrorCode.BAD_REQUEST, "角色编码已存在")
        role = await self.repo.add(
            Role(role_code=body.role_code, role_name=body.role_name, description=body.description)
        )
        return _role_dict(role)

    async def update(self, role_id: int, body: RoleUpdateReq) -> dict:
        role = await self.repo.get(role_id)
        if not role:
            raise ApiError(ErrorCode.NOT_FOUND, "角色不存在")
        if body.role_name is not None:
            role.role_name = body.role_name
        if body.description is not None:
            role.description = body.description
        await self.db.flush()
        user_counts = await self.repo.count_users_by_role()
        perms = await self.role_perm_repo.get_permissions_by_roles([role_id])
        return _role_dict(role, user_counts.get(role_id, 0), perms.get(role_id, []))

    async def delete(self, role_id: int, operator_id: int) -> dict:
        role = await self.repo.get(role_id)
        if not role:
            raise ApiError(ErrorCode.NOT_FOUND, "角色不存在")
        if role.role_code in BUILTIN_ROLE_CODES:
            raise ApiError(ErrorCode.FORBIDDEN, "内置角色禁止删除")
        user_counts = await self.repo.count_users_by_role()
        if user_counts.get(role_id, 0) > 0:
            raise ApiError(ErrorCode.BAD_REQUEST, "该角色仍有用户绑定，无法删除")

        await self.role_perm_repo.replace_for_role(role_id, [])  # 先清空角色-权限映射
        await self.repo.delete(role)
        await self.audit.write(
            user_id=operator_id, action="delete_role", target_type="role",
            target_id=role_id,
        )
        return {"deleted": True}

    async def set_permissions(self, role_id: int, body: RolePermissionsReq, operator_id: int) -> dict:
        role = await self.repo.get(role_id)
        if not role:
            raise ApiError(ErrorCode.NOT_FOUND, "角色不存在")
        await self.role_perm_repo.replace_for_role(role_id, body.permission_ids)
        await self.audit.write(
            user_id=operator_id, action="set_role_permissions", target_type="role",
            target_id=role_id, detail={"permissionIds": body.permission_ids},
        )
        return {"roleId": role_id, "permissionIds": body.permission_ids}
