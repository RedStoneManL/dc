"""角色配置服务（《数据中心设计-v5》§4.3.14）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.models.rbac import Role
from app.repositories.rbac import RolePermissionRepository, RoleRepository
from app.schemas.rbac import RoleCreateReq, RolePermissionsReq, RoleUpdateReq
from app.services.audit import AuditService


def _role_dict(r: Role) -> dict:
    return {"id": r.id, "roleCode": r.role_code, "roleName": r.role_name, "description": r.description}


class RoleService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = RoleRepository(db)
        self.role_perm_repo = RolePermissionRepository(db)
        self.audit = AuditService(db)

    async def list(self, keyword: str | None) -> list[dict]:
        return [_role_dict(r) for r in await self.repo.list(keyword)]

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
        return _role_dict(role)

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
