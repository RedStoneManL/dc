"""Skill 包 zip 上传/下载接口。内部接口。"""

from urllib.parse import quote

from fastapi import APIRouter, Depends, File as FastFile, UploadFile
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok
from app.models.auth import User
from app.services.skill import PackageZipService

router = APIRouter(prefix="/api/v1/skills", tags=["Skill 中心"])


@router.post("/{skill_pk}/upload")
async def upload_skill_package(
    skill_pk: int,
    file: UploadFile = FastFile(...),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:update")),
):
    data = await file.read()
    return ok(await PackageZipService(db).upload_zip(skill_pk, data))


@router.get("/{skill_pk}/download")
async def download_skill_package(
    skill_pk: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:read")),
):
    filename, content = await PackageZipService(db).download_zip(skill_pk)
    encoded = quote(filename)
    return Response(
        content=content,
        media_type="application/zip",
        headers={
            "Content-Disposition": f"attachment; filename=\"{encoded}\"; filename*=UTF-8''{encoded}",
        },
    )
