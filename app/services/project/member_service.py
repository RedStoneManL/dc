"""项目成员（人员配置）服务（《数据中心设计-v5》§4.3.14）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.models.auth import User
from app.models.project import Project, UserProjectRole
from app.repositories.project import ProjectRepository, UserProjectRoleRepository
from app.schemas.project import MemberAssignReq
from app.services.project._serializers import member_dict
from app.services.rbac import RbacService


class MemberService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.project_repo = ProjectRepository(db)
        self.upr_repo = UserProjectRoleRepository(db)
        self.rbac = RbacService(db)

    async def _get_or_404(self, project_uuid: str) -> Project:
        project = await self.project_repo.get_by_uuid(project_uuid)
        if not project:
            raise ApiError(ErrorCode.NOT_FOUND, "项目不存在")
        return project

    async def list(self, project_uuid: str, user: User) -> list[dict]:
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "member:list", project.id)
        return [member_dict(r) for r in await self.upr_repo.list_members(project.id)]

    async def assign(self, project_uuid: str, body: MemberAssignReq, user: User) -> dict:
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "member:create", project.id)
        upr = await self.upr_repo.add(
            UserProjectRole(user_id=body.user_id, project_id=project.id, role_id=body.role_id)
        )
        return {"userProjectRoleId": upr.id}

    async def remove(self, project_uuid: str, user_project_role_id: int, user: User) -> dict:
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "member:delete", project.id)
        upr = await self.upr_repo.get(user_project_role_id)
        if upr:
            await self.db.delete(upr)
        return {"deleted": True}
