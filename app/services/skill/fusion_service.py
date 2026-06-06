"""Skill 融合服务（《数据中心设计-v5》§4.3.16）。

本期：记录融合操作；自动 diff（mergedDiff）留占位。
"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.skill import SkillFusionRecord
from app.repositories.skill import SkillFusionRepository
from app.schemas.skill import SkillFusionReq
from app.services.audit import AuditService


class FusionService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = SkillFusionRepository(db)
        self.audit = AuditService(db)

    async def fuse(self, body: SkillFusionReq) -> dict:
        rec = await self.repo.add(
            SkillFusionRecord(
                skill_id=body.skill_id,
                source_skill_pks=body.source_skill_pks,
                target_scope=body.target_scope,
                result_version=None,
                merged_diff=None,
                approved_by=body.approver_id,
            )
        )
        await self.audit.write(
            user_id=body.approver_id, action="fuse_skill", target_type="skill", target_id=body.skill_id
        )
        return {"fusionId": rec.id, "resultVersion": rec.result_version, "mergedDiff": rec.merged_diff}
