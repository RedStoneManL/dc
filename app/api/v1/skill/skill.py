"""Skill 列表/详情/创建/发布/废弃/删除接口（《数据中心设计-v5》§4.3.16）。内部接口。"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.pagination import Pagination
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.skill import SkillCreateReq, SkillPublishReq
from app.services.skill import SkillService

router = APIRouter(prefix="/api/v1/skills", tags=["Skill 中心"])


@router.get("")
async def list_skills(
    scope: str | None = None,
    projectId: int | None = None,
    moduleCode: str | None = None,
    status: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:list")),
):
    items, total = await SkillService(db).list(
        scope, projectId, moduleCode, status, Pagination(page, pageSize)
    )
    return ok(page_result(items, total))


@router.get("/{skill_pk}")
async def skill_detail(
    skill_pk: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:read")),
):
    return ok(await SkillService(db).detail(skill_pk))


@router.post("")
async def create_skill(
    body: SkillCreateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:create")),
):
    return ok(await SkillService(db).create(body, user.id))


@router.post("/{skill_pk}/publish")
async def publish_skill(
    skill_pk: int,
    body: SkillPublishReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:publish")),
):
    return ok(await SkillService(db).publish(skill_pk, body, user.id))


@router.post("/{skill_pk}/deprecate")
async def deprecate_skill(
    skill_pk: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:update")),
):
    return ok(await SkillService(db).deprecate(skill_pk))


@router.delete("/{skill_pk}")
async def delete_skill(
    skill_pk: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:delete")),
):
    return ok(await SkillService(db).delete(skill_pk))
