"""人员配置接口（配置中心-人员管理 CRUD）。内部接口。"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.user_mgmt import UserCreateReq, UserUpdateReq
from app.services.user_mgmt import UserMgmtService

router = APIRouter(prefix="/api/v1/user-mgmt", tags=["配置中心-人员"])


@router.get("")
async def list_users(
    keyword: str | None = None,
    status: int | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100, alias="pageSize"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("user:list")),
):
    items, total = await UserMgmtService(db).list(keyword, status, page, page_size)
    return ok(page_result(items, total))


@router.get("/{user_id}")
async def get_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("user:read")),
):
    return ok(await UserMgmtService(db).get(user_id))


@router.post("")
async def create_user(
    body: UserCreateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("user:create")),
):
    return ok(await UserMgmtService(db).create(body))


@router.put("/{user_id}")
async def update_user(
    user_id: int,
    body: UserUpdateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("user:update")),
):
    return ok(await UserMgmtService(db).update(user_id, body))


@router.delete("/{user_id}")
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("user:delete")),
):
    return ok(await UserMgmtService(db).delete(user, user_id))
