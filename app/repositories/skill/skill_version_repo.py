"""Skill 版本表数据访问。"""

from sqlalchemy import select

from app.models.skill import SkillVersion
from app.repositories.base import BaseRepository


class SkillVersionRepository(BaseRepository[SkillVersion]):
    model = SkillVersion

    async def list_by_skill(self, skill_pk: int) -> list[SkillVersion]:
        res = await self.db.execute(
            select(SkillVersion).where(SkillVersion.skill_pk == skill_pk).order_by(SkillVersion.id.desc())
        )
        return list(res.scalars().all())

    async def delete_by_skill(self, skill_pk: int) -> None:
        await self.db.execute(SkillVersion.__table__.delete().where(SkillVersion.skill_pk == skill_pk))
