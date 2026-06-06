"""Skill 融合接口（《数据中心设计-v5》§4.3.16）。内部接口。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok
from app.models.auth import User
from app.schemas.skill import SkillFusionReq
from app.services.skill import FusionService

router = APIRouter(prefix="/api/v1/skills", tags=["Skill 中心"])


@router.post("/fusion")
async def fusion(
    body: SkillFusionReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("skill:publish")),
):
    return ok(await FusionService(db).fuse(body))
