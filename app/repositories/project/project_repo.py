"""项目表数据访问。"""

from sqlalchemy import func, select

from app.core.pagination import Pagination
from app.models.project import Project
from app.repositories.base import BaseRepository


class ProjectRepository(BaseRepository[Project]):
    model = Project

    async def get_by_uuid(self, project_uuid: str) -> Project | None:
        res = await self.db.execute(select(Project).where(Project.project_id == project_uuid))
        return res.scalar_one_or_none()

    async def exists_name(self, name: str, exclude_id: int | None = None) -> bool:
        cond = [Project.project_name == name]
        if exclude_id is not None:
            cond.append(Project.id != exclude_id)
        res = await self.db.execute(select(Project.id).where(*cond))
        return res.first() is not None

    async def list_paged(
        self, status: str | None, keyword: str | None, pg: Pagination
    ) -> tuple[list[Project], int]:
        cond = []
        if status:
            cond.append(Project.status == status)
        if keyword:
            cond.append(Project.project_name.ilike(f"%{keyword}%"))
        total = (await self.db.execute(select(func.count()).select_from(Project).where(*cond))).scalar_one()
        res = await self.db.execute(
            select(Project).where(*cond).order_by(Project.created_at.desc()).offset(pg.offset).limit(pg.limit)
        )
        return list(res.scalars().all()), total

    async def list_by_status(self, status: str, pg: Pagination) -> tuple[list[Project], int]:
        cond = Project.status == status
        total = (await self.db.execute(select(func.count()).select_from(Project).where(cond))).scalar_one()
        res = await self.db.execute(
            select(Project).where(cond).order_by(Project.created_at.asc()).offset(pg.offset).limit(pg.limit)
        )
        return list(res.scalars().all()), total
