"""模型配置表数据访问。"""

from sqlalchemy import select

from app.models.model_config import ModelConfig
from app.repositories.base import BaseRepository


class ModelConfigRepository(BaseRepository[ModelConfig]):
    model = ModelConfig

    async def get_by_code(self, model_code: str) -> ModelConfig | None:
        res = await self.db.execute(select(ModelConfig).where(ModelConfig.model_code == model_code))
        return res.scalar_one_or_none()

    async def list(self, enabled: bool | None, keyword: str | None) -> list[ModelConfig]:
        cond = []
        if enabled is not None:
            cond.append(ModelConfig.enabled == enabled)
        if keyword:
            cond.append(ModelConfig.model_name.ilike(f"%{keyword}%"))
        res = await self.db.execute(select(ModelConfig).where(*cond).order_by(ModelConfig.id))
        return list(res.scalars().all())
