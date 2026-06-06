"""审计日志表数据访问。"""

from datetime import datetime

from sqlalchemy import func, select

from app.core.pagination import Pagination
from app.models.audit import AuditLog
from app.repositories.base import BaseRepository


class AuditLogRepository(BaseRepository[AuditLog]):
    model = AuditLog

    async def list_paged(
        self,
        user_id: int | None,
        project_id: int | None,
        action: str | None,
        start: datetime | None,
        end: datetime | None,
        pg: Pagination,
    ) -> tuple[list[AuditLog], int]:
        cond = []
        if user_id is not None:
            cond.append(AuditLog.user_id == user_id)
        if project_id is not None:
            cond.append(AuditLog.project_id == project_id)
        if action:
            cond.append(AuditLog.action == action)
        if start:
            cond.append(AuditLog.created_at >= start)
        if end:
            cond.append(AuditLog.created_at <= end)
        total = (await self.db.execute(select(func.count()).select_from(AuditLog).where(*cond))).scalar_one()
        res = await self.db.execute(
            select(AuditLog).where(*cond).order_by(AuditLog.created_at.desc()).offset(pg.offset).limit(pg.limit)
        )
        return list(res.scalars().all()), total
