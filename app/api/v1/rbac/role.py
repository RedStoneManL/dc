"""角色配置接口（《数据中心设计-v5》§4.3.14）。内部接口。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.rbac import RoleCreateReq, RolePermissionsReq, RoleUpdateReq
from app.services.rbac import RoleService

router = APIRouter(prefix="/api/v1/roles", tags=["配置中心-角色"])


@router.get("")
async def list_roles(
    keyword: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("role:list")),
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
