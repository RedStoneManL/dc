"""模型配置服务（《数据中心设计-v5》§4.3.15）。列表对 apiKey 脱敏。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.models.model_config import ModelConfig
from app.repositories.model_config import ModelConfigRepository
from app.schemas.model_config import ModelConfigCreateReq, ModelConfigUpdateReq


def _mask(key: str | None) -> str | None:
    if not key:
        return None
    return key[:3] + "****" if len(key) > 3 else "****"


def _detail_dict(m: ModelConfig, mask: bool = True) -> dict:
    return {
        "id": m.id,
        "modelCode": m.model_code,
        "modelName": m.model_name,
        "provider": m.provider,
        "modelId": m.model_id,
        "baseUrl": m.base_url,
        "apiKey": _mask(m.api_key) if mask else m.api_key,
        "params": m.params,
        "enabled": m.enabled,
    }


class ModelConfigService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = ModelConfigRepository(db)

    async def list(self, enabled: bool | None, keyword: str | None) -> list[dict]:
        return [
            {"id": m.id, "modelCode": m.model_code, "modelName": m.model_name, "provider": m.provider, "enabled": m.enabled}
            for m in await self.repo.list(enabled, keyword)
        ]

    async def create(self, body: ModelConfigCreateReq) -> dict:
        if await self.repo.get_by_code(body.model_code):
            raise ApiError(ErrorCode.BAD_REQUEST, "模型编码已存在")
        m = await self.repo.add(
            ModelConfig(
                model_code=body.model_code,
                model_name=body.model_name,
                provider=body.provider,
                model_id=body.model_id,
                base_url=body.base_url,
                api_key=body.api_key,
                params=body.params,
                enabled=body.enabled if body.enabled is not None else True,
            )
        )
        return _detail_dict(m)

    async def update(self, model_config_id: int, body: ModelConfigUpdateReq) -> dict:
        m = await self.repo.get(model_config_id)
        if not m:
            raise ApiError(ErrorCode.NOT_FOUND, "模型配置不存在")
        for field in ("model_name", "provider", "model_id", "base_url", "api_key", "params", "enabled"):
            val = getattr(body, field)
            if val is not None:
                setattr(m, field, val)
        await self.db.flush()
        return _detail_dict(m)

    async def delete(self, model_config_id: int) -> dict:
        m = await self.repo.get(model_config_id)
        if m:
            await self.db.delete(m)
        return {"deleted": True}
