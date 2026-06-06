"""项目管理服务（《数据中心设计-v5》§4.3.4 - §4.3.7、§4.3.9 目录树）。"""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import project_paths
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Pagination
from app.models.auth import User
from app.models.project import Project
from app.repositories.project import ProjectRepository, UserProjectRoleRepository
from app.schemas.project import ProjectCreateReq, ProjectUpdateReq
from app.services.audit import AuditService
from app.services.file.tree_service import TreeService
from app.services.project._serializers import iso, member_dict, project_dict
from app.services.rbac import RbacService

STATUS_PENDING = "PENDING_APPROVAL"


class ProjectService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = ProjectRepository(db)
        self.upr_repo = UserProjectRoleRepository(db)
        self.rbac = RbacService(db)
        self.audit = AuditService(db)
        self.tree = TreeService(db)

    async def get_or_404(self, project_uuid: str) -> Project:
        project = await self.repo.get_by_uuid(project_uuid)
        if not project:
            raise ApiError(ErrorCode.NOT_FOUND, "项目不存在")
        return project

    async def create(self, body: ProjectCreateReq, user: User | None) -> dict:
        await self.rbac.enforce(user, "project:create", None)
        if await self.repo.exists_name(body.project_name):
            raise ApiError(ErrorCode.PROJECT_NAME_EXISTS, "项目名称已存在")

        project_uuid = uuid.uuid4().hex  # UUID32
        root_path = str(project_paths.project_root(project_uuid))
        project = await self.repo.add(
            Project(
                project_id=project_uuid,
                project_name=body.project_name,
                bid_code=body.bid_code,
                customer_name=body.customer_name,
                project_code=body.project_code,
                creator_id=body.creator_id,
                td_user_id=body.td_user_id,
                pd_user_id=body.pd_user_id,
                pcm_user_id=body.pcm_user_id,
                status=STATUS_PENDING,
                root_path=root_path,
            )
        )

        await self.tree.create_project_skeleton(project)
        await self.audit.write(
            user_id=body.creator_id, action="create_project", target_type="project",
            target_id=project.project_id, project_id=project.id,
        )
        return {
            "id": project.id,
            "projectId": project.project_id,
            "status": project.status,
            "rootPath": root_path,
        }

    async def list(
        self, status: str | None, keyword: str | None, pg: Pagination, user: User | None
    ) -> tuple[list[dict], int]:
        await self.rbac.enforce(user, "project:list", None)
        projects, total = await self.repo.list_paged(status, keyword, pg)
        items = [
            {
                "id": p.id,
                "projectId": p.project_id,
                "projectName": p.project_name,
                "status": p.status,
                "creatorId": p.creator_id,
                "createdAt": iso(p.created_at),
            }
            for p in projects
        ]
        return items, total

    async def detail(self, project_uuid: str, user: User | None) -> dict:
        project = await self.get_or_404(project_uuid)
        await self.rbac.enforce(user, "project:read", project.id)
        members = [member_dict(r) for r in await self.upr_repo.list_members(project.id)]
        data = project_dict(project)
        data["members"] = members
        return data

    async def update(self, project_uuid: str, body: ProjectUpdateReq, user: User | None) -> dict:
        project = await self.get_or_404(project_uuid)
        await self.rbac.enforce(user, "project:update", project.id)

        if body.project_name and body.project_name != project.project_name:
            if await self.repo.exists_name(body.project_name, exclude_id=project.id):
                raise ApiError(ErrorCode.PROJECT_NAME_EXISTS, "项目名称已存在")
            project.project_name = body.project_name
        if body.td_user_id is not None:
            project.td_user_id = body.td_user_id
        if body.pd_user_id is not None:
            project.pd_user_id = body.pd_user_id
        if body.pcm_user_id is not None:
            project.pcm_user_id = body.pcm_user_id
        await self.db.flush()
        return project_dict(project)

    async def tree_view(self, project_uuid: str) -> dict:
        project = await self.get_or_404(project_uuid)
        return {"tree": await self.tree.build_tree(project.id)}
