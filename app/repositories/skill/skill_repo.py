"""Skill 注册表数据访问。"""

from sqlalchemy import func, select

from app.core.pagination import Pagination
from app.models.skill import Skill
from app.repositories.base import BaseRepository


class SkillRepository(BaseRepository[Skill]):
    model = Skill

    async def list_paged(
        self,
        scope: str | None,
        project_id: int | None,
        module_code: str | None,
        status: str | None,
        pg: Pagination,
    ) -> tuple[list[Skill], int]:
        cond = []
        if scope:
            cond.append(Skill.skill_scope == scope)
        if project_id is not None:
            cond.append(Skill.project_id == project_id)
        if module_code:
            cond.append(Skill.binds_module_code == module_code)
        if status:
            cond.append(Skill.status == status)
        total = (await self.db.execute(select(func.count()).select_from(Skill).where(*cond))).scalar_one()
        res = await self.db.execute(
            select(Skill).where(*cond).order_by(Skill.id).offset(pg.offset).limit(pg.limit)
        )
        return list(res.scalars().all()), total

    async def list_org_by_modules(self, module_codes: set[str]) -> list[Skill]:
        """查询绑定到指定模块的组织级 skill。"""
        if not module_codes:
            return []
        cond = [Skill.skill_scope == "org", Skill.binds_module_code.in_(list(module_codes))]
        res = await self.db.execute(select(Skill).where(*cond).order_by(Skill.id))
        return list(res.scalars().all())
