"""项目成员（人员配置）接口（《数据中心设计-v5》§4.3.14）。内部接口。"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_required
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.project import MemberAssignReq
from app.services.project import MemberService

router = APIRouter(prefix="/api/v1/projects", tags=["配置中心-人员"])


@router.get("/{project_uuid}/user-roles")
async def get_user_roles(
    project_uuid: str,
    username: str = Query(..., description="目标用户名"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await MemberService(db).user_roles(project_uuid, username, user))


@router.get("/{project_uuid}/members")
async def list_members(
    project_uuid: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    items = await MemberService(db).list(project_uuid, user)
    return ok(page_result(items, len(items)))


@router.post("/{project_uuid}/members")
async def assign_member(
    project_uuid: str,
    body: MemberAssignReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await MemberService(db).assign(project_uuid, body, user))


@router.delete("/{project_uuid}/members/{user_project_role_id}")
async def remove_member(
    project_uuid: str,
    user_project_role_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await MemberService(db).remove(project_uuid, user_project_role_id, user))
