"""审计日志查询接口（《数据中心设计-v5》§4.3.17）。内部接口。"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.pagination import Pagination
from app.core.response import ok, page_result
from app.models.auth import User
from app.services.audit import AuditService

router = APIRouter(prefix="/api/v1/audit-logs", tags=["运维中心-审计"])


@router.get("")
async def list_audit_logs(
    userId: int | None = None,
    projectId: int | None = None,
    action: str | None = None,
    startTime: str | None = None,
    endTime: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("audit:read")),
):
    items, total = await AuditService(db).query(
        user_id=userId, project_id=projectId, action=action,
        start_time=startTime, end_time=endTime, pg=Pagination(page, pageSize),
    )
    return ok(page_result(items, total))
