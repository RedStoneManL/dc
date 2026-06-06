"""组织资产接口（《数据中心设计-v5》§4.3.13）。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_optional
from app.core.db import get_db
from app.core.response import ok, page_result
from app.models.auth import User
from app.services.file import OrgAssetService

router = APIRouter(prefix="/api/v1/org-assets", tags=["组织资产"])


@router.get("/tree")
async def org_assets_tree(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok({"tree": await OrgAssetService(db).tree_view()})


@router.get("")
async def list_org_assets(
    keyword: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    items = await OrgAssetService(db).list(keyword)
    return ok(page_result(items, len(items)))
