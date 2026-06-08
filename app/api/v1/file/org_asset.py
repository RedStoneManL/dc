"""组织资产接口（《数据中心设计-v5》§4.3.13）。"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_optional
from app.constants import project_paths
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.services.file import OrgAssetService

router = APIRouter(prefix="/api/v1/org-assets", tags=["组织资产"])


class OrgAssetUpdateReq(BaseModel):
    maintainer_id: int | None = None
    description: str | None = None


@router.get("/tree")
async def org_assets_tree(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok({
        "tree": await OrgAssetService(db).tree_view(),
        "rootPath": str(project_paths.org_assets_root()),
    })


@router.get("")
async def list_org_assets(
    keyword: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    items = await OrgAssetService(db).list(keyword)
    return ok(page_result(items, len(items)))


@router.put("/{file_id}")
async def update_org_asset(
    file_id: int,
    body: OrgAssetUpdateReq,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    svc = OrgAssetService(db)
    result = await svc.update_metadata(file_id, body.model_dump(exclude_none=True))
    if result is None:
        raise HTTPException(status_code=404, detail="文件不存在或不属于组织资产")
    await db.commit()
    return ok(result)
