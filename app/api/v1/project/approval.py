"""项目审批接口（《数据中心设计-v5》§4.3.8）。内部接口。"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_required
from app.core.db import get_db
from app.core.logging import get_logger
from app.core.pagination import Pagination
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.project import ApproveReq, ArchiveReq, RejectReq
from app.services.project import ApprovalService

logger = get_logger(__name__)

router = APIRouter(prefix="/api/v1/projects", tags=["项目审批"])


@router.get("/pending-approval")
async def pending_approval(
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    items, total = await ApprovalService(db).pending(Pagination(page, pageSize), user)
    return ok(page_result(items, total))


@router.post("/{project_uuid}/approve")
async def approve_project(
    project_uuid: str,
    body: ApproveReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await ApprovalService(db).approve(project_uuid, body, user))


@router.post("/{project_uuid}/reject")
async def reject_project(
    project_uuid: str,
    body: RejectReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await ApprovalService(db).reject(project_uuid, body, user))


@router.post("/{project_uuid}/resubmit")
async def resubmit_project(
    project_uuid: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    logger.info("POST /projects/%s/resubmit by user=%s", project_uuid, user.username)
    result = await ApprovalService(db).resubmit(project_uuid, user)
    logger.info("POST /projects/%s/resubmit success, new status=%s", project_uuid, result.get("status"))
    return ok(result, "已重新提交审批")


@router.post("/{project_uuid}/archive")
async def archive_project(
    project_uuid: str,
    body: ArchiveReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await ApprovalService(db).archive(project_uuid, body, user))
