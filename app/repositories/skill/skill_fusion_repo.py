"""Skill 融合记录表数据访问。"""

from app.models.skill import SkillFusionRecord
from app.repositories.base import BaseRepository


class SkillFusionRepository(BaseRepository[SkillFusionRecord]):
    model = SkillFusionRecord
