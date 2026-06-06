"""数据血缘接口（《数据中心设计-v5》§4.3.17）。内部接口。"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok
from app.models.auth import User
from app.services.lineage import LineageService

router = APIRouter(prefix="/api/v1/file-lineage", tags=["数据血缘"])


@router.get("")
async def query_lineage(
    fileId: int = Query(...),
    direction: str = Query("both"),
    depth: int = Query(1, ge=1, le=10),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("lineage:read")),
):
    return ok(await LineageService(db).query(fileId, direction, depth))
