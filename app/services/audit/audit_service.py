"""审计日志服务（《数据中心设计-v5》§5.2）。

关键写操作（建项目、审批、上传、删除、改权限、Skill 发布/融合）统一经此落库；
同时提供审计查询。
"""

from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Pagination
from app.models.audit import AuditLog
from app.repositories.audit import AuditLogRepository


class AuditService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = AuditLogRepository(db)

    async def write(
        self,
        *,
        user_id: int | None,
        action: str,
        target_type: str | None = None,
        target_id: str | int | None = None,
        project_id: int | None = None,
        detail: dict | None = None,
    ) -> None:
        self.db.add(
            AuditLog(
                user_id=user_id,
                project_id=project_id,
                action=action,
                target_type=target_type,
                target_id=str(target_id) if target_id is not None else None,
                detail=detail,
            )
        )

    @staticmethod
    def _parse_dt(s: str | None) -> datetime | None:
        if not s:
            return None
        try:
            return datetime.fromisoformat(s)
        except ValueError:
            return None

    async def query(
        self,
        *,
        user_id: int | None,
        project_id: int | None,
        action: str | None,
        start_time: str | None,
        end_time: str | None,
        pg: Pagination,
    ) -> tuple[list[dict], int]:
        logs, total = await self.repo.list_paged(
            user_id, project_id, action, self._parse_dt(start_time), self._parse_dt(end_time), pg
        )
        items = [
            {
                "id": a.id,
                "userId": a.user_id,
                "projectId": a.project_id,
                "action": a.action,
                "targetType": a.target_type,
                "targetId": a.target_id,
                "detail": a.detail,
                "createdAt": a.created_at.isoformat() if a.created_at else None,
            }
            for a in logs
        ]
        return items, total
