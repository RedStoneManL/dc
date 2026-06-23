"""项目表数据访问。"""

from sqlalchemy import func, or_, select

from app.core.pagination import Pagination
from app.models.project import Project, UserProjectRole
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

    async def list_for_user(
        self, user_id: int, status: str | None, keyword: str | None, pg: Pagination
    ) -> tuple[list[Project], int]:
        """当前用户参与的项目：user_project_roles 成员 ∪ creator/td/pd/pcm。"""
        member_subq = (
            select(UserProjectRole.project_id)
            .where(
                UserProjectRole.user_id == user_id,
                UserProjectRole.project_id.is_not(None),
            )
            .scalar_subquery()
        )
        cond = [
            or_(
                Project.id.in_(member_subq),
                Project.creator_id == user_id,
                Project.td_user_id == user_id,
                Project.pd_user_id == user_id,
                Project.pcm_user_id == user_id,
            )
        ]
        if status:
            cond.append(Project.status == status)
        if keyword:
            cond.append(
                or_(
                    Project.project_name.ilike(f"%{keyword}%"),
                    Project.project_code.ilike(f"%{keyword}%"),
                )
            )
        total = (
            await self.db.execute(select(func.count()).select_from(Project).where(*cond))
        ).scalar_one()
        res = await self.db.execute(
            select(Project)
            .where(*cond)
            .order_by(Project.created_at.desc())
            .offset(pg.offset)
            .limit(pg.limit)
        )
        return list(res.scalars().all()), total

    async def list_by_status(self, status: str, pg: Pagination) -> tuple[list[Project], int]:
        cond = Project.status == status
        total = (await self.db.execute(select(func.count()).select_from(Project).where(cond))).scalar_one()
        res = await self.db.execute(
            select(Project).where(cond).order_by(Project.created_at.asc()).offset(pg.offset).limit(pg.limit)
        )
        return list(res.scalars().all()), total
