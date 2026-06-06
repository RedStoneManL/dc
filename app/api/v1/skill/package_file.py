"""Skill 包文件 CRUD 接口（《数据中心设计-v5》§4.3.16）。内部接口。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.skill import SkillFileWriteReq
from app.services.skill import PackageService

router = APIRouter(prefix="/api/v1/skills", tags=["Skill 中心"])


@router.get("/{skill_pk}/files")
async def list_package_files(
    skill_pk: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:read")),
):
    items = await PackageService(db).list_files(skill_pk)
    return ok(page_result(items, len(items)))


@router.put("/{skill_pk}/files")
async def write_package_file(
    skill_pk: int,
    body: SkillFileWriteReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:update")),
):
    return ok(await PackageService(db).write_file(skill_pk, body))


@router.get("/{skill_pk}/files/content")
async def read_package_file(
    skill_pk: int,
    relPath: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:read")),
):
    return ok(await PackageService(db).read_file(skill_pk, relPath))


@router.delete("/{skill_pk}/files")
async def delete_package_file(
    skill_pk: int,
    relPath: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:update")),
):
    return ok(await PackageService(db).delete_file(skill_pk, relPath))
