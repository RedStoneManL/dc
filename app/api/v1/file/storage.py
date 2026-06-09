"""存储统计接口（总量 / 文件数 / 目录数 / 按项目拆分）。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_optional
from app.core.db import get_db
from app.core.response import ok
from app.models.auth import User
from app.services.file import StorageService

router = APIRouter(prefix="/api/v1", tags=["存储统计"])


@router.get("/storage")
async def storage_stats(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok(await StorageService(db).stats())
