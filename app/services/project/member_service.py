"""项目成员（人员配置）服务（《数据中心设计-v5》§4.3.14）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.modules import module_name
from app.core.errors import ApiError, ErrorCode
from app.models.auth import User
from app.models.project import Project, UserProjectRole
from app.repositories.auth import UserRepository
from app.repositories.project import ProjectRepository, UserProjectRoleRepository
from app.repositories.rbac import RolePermissionRepository, RoleRepository
from app.schemas.project import MemberAssignReq
from app.services.project._serializers import member_dict
from app.services.rbac import RbacService


class MemberService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.project_repo = ProjectRepository(db)
        self.upr_repo = UserProjectRoleRepository(db)
        self.user_repo = UserRepository(db)
        self.role_repo = RoleRepository(db)
        self.role_perm_repo = RolePermissionRepository(db)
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

        target_user = await self.user_repo.get(body.user_id)
        if not target_user:
            raise ApiError(ErrorCode.USER_NOT_FOUND, f"用户不存在：user_id={body.user_id}")

        role = await self.role_repo.get(body.role_id)
        if not role:
            raise ApiError(ErrorCode.ROLE_NOT_FOUND, f"角色不存在：role_id={body.role_id}")

        if await self.upr_repo.exists_assignment(body.user_id, project.id, body.role_id):
            raise ApiError(ErrorCode.MEMBER_ALREADY_ASSIGNED, "该成员已分配此角色")

        upr = await self.upr_repo.add(
            UserProjectRole(user_id=body.user_id, project_id=project.id, role_id=body.role_id)
        )
        return {
            "userProjectRoleId": upr.id,
            "userId": target_user.id,
            "username": target_user.username,
            "roleId": role.id,
            "roleCode": role.role_code,
            "roleName": role.role_name,
        }

    async def remove(self, project_uuid: str, user_project_role_id: int, user: User) -> dict:
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "member:delete", project.id)
        upr = await self.upr_repo.get(user_project_role_id)
        if upr:
            await self.db.delete(upr)
        return {"deleted": True}

    async def user_roles(self, project_uuid: str, username: str, user: User) -> dict:
        """获取指定用户在指定项目中的角色（含全局角色），附权限列表与可见模块。"""
        project = await self._get_or_404(project_uuid)
        await self.rbac.require(user, "member:list", project.id)

        target = await self.user_repo.get_by_username(username)
        if not target:
            raise ApiError(ErrorCode.USER_NOT_FOUND, f"用户不存在：{username}")

        rows = await self.upr_repo.get_user_roles_in_project_full(target.id, project.id)
        role_ids = list({role.id for _, role in rows})
        perms_map = await self.role_perm_repo.get_permissions_by_roles(role_ids) if role_ids else {}

        roles = []
        for upr, role in rows:
            scope = "global" if upr.project_id is None else "project"
            perms = perms_map.get(role.id, [])
            modules = [
                {"moduleCode": p["actionType"], "moduleName": module_name(p["actionType"]) or p["actionType"]}
                for p in perms
                if p["resourceDomain"] == "module"
            ]
            roles.append({
                "roleId": role.id,
                "roleCode": role.role_code,
                "roleName": role.role_name,
                "description": role.description,
                "scope": scope,
                "permissions": perms,
                "modules": modules,
            })

        return {
            "userId": target.id,
            "username": target.username,
            "projectId": project.project_id,
            "projectName": project.project_name,
            "roles": roles,
            "total": len(roles),
        }
