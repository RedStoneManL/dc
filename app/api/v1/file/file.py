"""文件管理接口（《数据中心设计-v5》§4.3.10 - §4.3.12）。"""

from pathlib import Path

from urllib.parse import quote

from fastapi import APIRouter, Depends, File as FastFile, Form, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_optional
from app.core.db import get_db
from app.core.pagination import Pagination
from app.core.response import ok, page_result
from app.models.auth import User
from app.services.file import FileService
from app.storage import storage

router = APIRouter(prefix="/api/v1", tags=["文件"])


@router.get("/files")
async def list_files(
    projectId: str | None = None,
    moduleCode: str | None = None,
    fileStage: str | None = None,
    keyword: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    items, total = await FileService(db).list_files(
        projectId, moduleCode, fileStage, keyword, Pagination(page, pageSize), user
    )
    return ok(page_result(items, total))


@router.post("/files/upload")
async def upload_file(
    file: UploadFile = FastFile(...),
    targetNodeId: int = Form(...),
    fileLogicalName: str | None = Form(None),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok(await FileService(db).upload(file, targetNodeId, fileLogicalName, user))


@router.get("/files/{file_id}/download")
async def download_file(
    file_id: int,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    f = await FileService(db).get_for_download(file_id, user)
    encoded = quote(f.file_name)
    headers = {"Content-Disposition": f"attachment; filename=\"{encoded}\"; filename*=UTF-8''{encoded}"}
    return StreamingResponse(
        storage.open_stream(Path(f.storage_path)),
        media_type=f.mime_type or "application/octet-stream",
        headers=headers,
    )


@router.delete("/files/{file_id}")
async def delete_file(
    file_id: int,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok(await FileService(db).delete(file_id, user))
