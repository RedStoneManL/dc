"""项目 CRUD 与目录树接口（《数据中心设计-v5》§4.3.4 - §4.3.7、§4.3.9）。"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_optional, current_user_required, require_admin
from app.core.db import get_db
from app.core.logging import get_logger
from app.core.pagination import Pagination
from app.core.response import ok, page_result
from app.models.auth import User
from app.schemas.project import ProjectCreateReq, ProjectUpdateReq
from app.services.project import ProjectService

logger = get_logger(__name__)

router = APIRouter(prefix="/api/v1/projects", tags=["项目"])


@router.post("")
async def create_project(
    body: ProjectCreateReq,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    logger.info("POST /projects by user=%s body=%s", user.username, body.model_dump())
    result = await ProjectService(db).create(body, user)
    logger.info("POST /projects success: projectId=%s", result.get("projectId"))
    return ok(result, "创建成功，状态待审批")


@router.get("")
async def list_projects(
    status: str | None = None,
    keyword: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_admin),
):
    """列出全部项目（仅管理员）。普通用户请用 GET /projects/my。"""
    items, total = await ProjectService(db).list(status, keyword, Pagination(page, pageSize), user)
    return ok(page_result(items, total))


@router.get("/{project_uuid}")
async def project_detail(
    project_uuid: str,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    return ok(await ProjectService(db).detail(project_uuid, user))


@router.put("/{project_uuid}")
async def update_project(
    project_uuid: str,
    body: ProjectUpdateReq,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(current_user_optional),
):
    logger.info("PUT /projects/%s body=%s", project_uuid, body.model_dump())
    result = await ProjectService(db).update(project_uuid, body, user)
    return ok(result)


@router.delete("/{project_uuid}")
async def delete_project(
    project_uuid: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await ProjectService(db).delete(project_uuid, user))


@router.get("/{project_uuid}/tree")
async def project_tree(
    project_uuid: str,
    includeFileCount: bool = False,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(current_user_required),
):
    return ok(await ProjectService(db).tree_view(project_uuid))
