"""权限配置接口（《数据中心设计-v5》§4.3.14）。内部接口。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.rbac import PermissionCreateReq, PermissionUpdateReq
from app.services.rbac import PermissionService

router = APIRouter(prefix="/api/v1/permissions", tags=["配置中心-权限"])


@router.get("")
async def list_permissions(
    resourceDomain: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("permission:list")),
):
    items = await PermissionService(db).list(resourceDomain)
    return ok(page_result(items, len(items)))


@router.post("")
async def create_permission(
    body: PermissionCreateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("permission:create")),
):
    return ok(await PermissionService(db).create(body))


@router.put("/{permission_id}")
async def update_permission(
    permission_id: int,
    body: PermissionUpdateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("permission:update")),
):
    return ok(await PermissionService(db).update(permission_id, body))
