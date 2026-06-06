"""权限配置服务（《数据中心设计-v5》§4.3.14）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.models.rbac import Permission
from app.repositories.rbac import PermissionRepository
from app.schemas.rbac import PermissionCreateReq, PermissionUpdateReq


def _perm_dict(p: Permission) -> dict:
    return {
        "id": p.id,
        "permissionCode": p.permission_code,
        "permissionName": p.permission_name,
        "resourceDomain": p.resource_domain,
        "actionType": p.action_type,
    }


class PermissionService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = PermissionRepository(db)

    async def list(self, resource_domain: str | None) -> list[dict]:
        return [_perm_dict(p) for p in await self.repo.list(resource_domain)]

    async def create(self, body: PermissionCreateReq) -> dict:
        if await self.repo.get_by_code(body.permission_code):
            raise ApiError(ErrorCode.BAD_REQUEST, "权限编码已存在")
        perm = await self.repo.add(
            Permission(
                permission_code=body.permission_code,
                permission_name=body.permission_name,
                resource_domain=body.resource_domain,
                action_type=body.action_type,
            )
        )
        return _perm_dict(perm)

    async def update(self, permission_id: int, body: PermissionUpdateReq) -> dict:
        perm = await self.repo.get(permission_id)
        if not perm:
            raise ApiError(ErrorCode.NOT_FOUND, "权限不存在")
        if body.permission_name is not None:
            perm.permission_name = body.permission_name
        if body.resource_domain is not None:
            perm.resource_domain = body.resource_domain
        if body.action_type is not None:
            perm.action_type = body.action_type
        await self.db.flush()
        return _perm_dict(perm)
