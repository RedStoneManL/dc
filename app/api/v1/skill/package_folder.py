"""Skill 包文件夹上传接口。内部接口。"""

from fastapi import APIRouter, Depends, File as FastFile, Form, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok
from app.models.auth import User
from app.services.skill import PackageFolderService

router = APIRouter(prefix="/api/v1/skills", tags=["Skill 中心"])


@router.post("/{skill_pk}/upload-folder")
async def upload_skill_folder(
    skill_pk: int,
    files: list[UploadFile] = FastFile(...),
    paths: list[str] = Form(...),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:update")),
):
    return ok(await PackageFolderService(db).upload_folder(skill_pk, files, paths))
