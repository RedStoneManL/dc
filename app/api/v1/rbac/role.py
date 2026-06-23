"""角色配置接口（《数据中心设计-v5》§4.3.14）。内部接口。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_required, require_permission
from app.core.db import get_db
from app.core.errors import ApiError, ErrorCode
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.rbac import RoleCreateReq, RolePermissionsReq, RoleUpdateReq
from app.services.rbac import RbacService, RoleService

router = APIRouter(prefix="/api/v1/roles", tags=["配置中心-角色"])


async def _require_role_read(
    user: User = Depends(current_user_required),
    db: AsyncSession = Depends(get_db),
) -> User:
    """管理员 或 拥有 member:create 的角色（PD/TD）可读角色列表。"""
    rbac = RbacService(db)
    if await rbac.is_admin(user.id):
        return user
    codes = await rbac.get_permission_codes(user.id, None)
    if "role:list" in codes or "member:create" in codes:
        return user
    raise ApiError(ErrorCode.FORBIDDEN, "无权限：role:list")


@router.get("")
async def list_roles(
    keyword: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_require_role_read),
):
    items = await RoleService(db).list(keyword)
    return ok(page_result(items, len(items)))


@router.post("")
async def create_role(
    body: RoleCreateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("role:create")),
):
    return ok(await RoleService(db).create(body))


@router.put("/{role_id}")
async def update_role(
    role_id: int,
    body: RoleUpdateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("role:update")),
):
    return ok(await RoleService(db).update(role_id, body))


@router.put("/{role_id}/permissions")
async def set_role_permissions(
    role_id: int,
    body: RolePermissionsReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("role:update")),
):
    return ok(await RoleService(db).set_permissions(role_id, body, user.id))


@router.delete("/{role_id}")
async def delete_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("role:delete")),
):
    return ok(await RoleService(db).delete(role_id, user.id))
