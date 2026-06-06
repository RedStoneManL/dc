"""项目审批服务（《数据中心设计-v5》§4.3.8）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Pagination
from app.models.auth import User
from app.models.project import Project
from app.repositories.auth import UserRepository
from app.repositories.project import ProjectRepository
from app.schemas.project import ApproveReq, ArchiveReq, RejectReq
from app.services.audit import AuditService
from app.services.project._serializers import iso
from app.services.rbac import RbacService

STATUS_PENDING = "PENDING_APPROVAL"
STATUS_APPROVED = "APPROVED"
STATUS_REJECTED = "REJECTED"
STATUS_ARCHIVED = "ARCHIVED"


class ApprovalService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = ProjectRepository(db)
        self.user_repo = UserRepository(db)
        self.rbac = RbacService(db)
        self.audit = AuditService(db)

    async def _get_or_404(self, project_uuid: str) -> Project:
        project = await self.repo.get_by_uuid(project_uuid)
        if not project:
            raise ApiError(ErrorCode.NOT_FOUND, "项目不存在")
        return project

    async def approve(self, project_uuid: str, body: ApproveReq, user: User) -> dict:
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "project:approve", project.id)
        if project.status != STATUS_PENDING:
            raise ApiError(ErrorCode.PROJECT_STATUS_INVALID, "仅待审批项目可审批")
        project.status = STATUS_APPROVED
        await self.db.flush()
        await self.audit.write(
            user_id=body.approver_id, action="approve_project", target_type="project",
            target_id=project.project_id, project_id=project.id, detail={"comment": body.comment},
        )
        return {"status": project.status}

    async def reject(self, project_uuid: str, body: RejectReq, user: User) -> dict:
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "project:approve", project.id)
        if project.status != STATUS_PENDING:
            raise ApiError(ErrorCode.PROJECT_STATUS_INVALID, "仅待审批项目可驳回")
        project.status = STATUS_REJECTED
        await self.db.flush()
        await self.audit.write(
            user_id=body.approver_id, action="reject_project", target_type="project",
            target_id=project.project_id, project_id=project.id, detail={"comment": body.comment},
        )
        return {"status": project.status}

    async def archive(self, project_uuid: str, body: ArchiveReq, user: User) -> dict:
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "project:archive", project.id)
        if project.status != STATUS_APPROVED:
            raise ApiError(ErrorCode.PROJECT_STATUS_INVALID, "仅已审批项目可归档")
        project.status = STATUS_ARCHIVED
        await self.db.flush()
        await self.audit.write(
            user_id=body.operator_id, action="archive_project", target_type="project",
            target_id=project.project_id, project_id=project.id, detail={"comment": body.comment},
        )
        return {"status": project.status}

    async def resubmit(self, project_uuid: str, user: User) -> dict:
        """驳回后重新提交审批：REJECTED → PENDING_APPROVAL。"""
        project = await self._get_or_404(project_uuid)
        if project.status != STATUS_REJECTED:
            raise ApiError(ErrorCode.PROJECT_STATUS_INVALID, "仅已驳回的项目可重新提交")
        project.status = STATUS_PENDING
        await self.db.flush()
        await self.audit.write(
            user_id=user.id, action="resubmit_project", target_type="project",
            target_id=project.project_id, project_id=project.id,
        )
        return {"status": project.status}

    async def pending(self, pg: Pagination, user: User) -> tuple[list[dict], int]:
        await self.rbac.require(user, "project:approve", None)
        projects, total = await self.repo.list_by_status(STATUS_PENDING, pg)

        user_ids = list({p.creator_id for p in projects if p.creator_id})
        user_map = {u.id: u.username for u in await self.user_repo.get_by_ids(user_ids)}

        items = [
            {
                "id": p.id,
                "projectId": p.project_id,
                "projectName": p.project_name,
                "creatorId": p.creator_id,
                "creatorName": user_map.get(p.creator_id),
                "createdAt": iso(p.created_at),
            }
            for p in projects
        ]
        return items, total
