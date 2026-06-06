"""目录新建 / 删除接口（《数据中心设计-v5》§4.3.9）。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_optional
from app.core.db import get_db
from app.core.response import ok
from app.models.auth import User
from app.schemas.file import DirectoryCreateReq
from app.services.file import DirectoryService

router = APIRouter(prefix="/api/v1/directories", tags=["目录"])


@router.post("")
async def create_directory(
    body: DirectoryCreateReq,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok(await DirectoryService(db).create(body, user))


@router.delete("/{node_id}")
async def delete_directory(
    node_id: int,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok(await DirectoryService(db).delete(node_id, user))
