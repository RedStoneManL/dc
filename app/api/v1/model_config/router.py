"""模型配置接口（《数据中心设计-v5》§4.3.15）。内部接口。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_permission
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.model_config import ModelConfigCreateReq, ModelConfigUpdateReq
from app.services.model_config import ModelConfigService

router = APIRouter(prefix="/api/v1/model-configs", tags=["配置中心-模型"])


@router.get("")
async def list_models(
    enabled: bool | None = None,
    keyword: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("model:list")),
):
    items = await ModelConfigService(db).list(enabled, keyword)
    return ok(page_result(items, len(items)))


@router.post("")
async def create_model(
    body: ModelConfigCreateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("model:create")),
):
    return ok(await ModelConfigService(db).create(body))


@router.put("/{model_config_id}")
async def update_model(
    model_config_id: int,
    body: ModelConfigUpdateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("model:update")),
):
    return ok(await ModelConfigService(db).update(model_config_id, body))


@router.delete("/{model_config_id}")
async def delete_model(
    model_config_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("model:delete")),
):
    return ok(await ModelConfigService(db).delete(model_config_id))
