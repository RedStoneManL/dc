"""Skill 绑定表数据访问（项目流水线/覆盖声明；本期表结构占位）。"""

from sqlalchemy import select

from app.models.skill import SkillBinding
from app.repositories.base import BaseRepository


class SkillBindingRepository(BaseRepository[SkillBinding]):
    model = SkillBinding

    async def list_by_project(self, project_id: int) -> list[SkillBinding]:
        res = await self.db.execute(select(SkillBinding).where(SkillBinding.project_id == project_id))
        return list(res.scalars().all())
