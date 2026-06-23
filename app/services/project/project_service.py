"""项目管理服务（《数据中心设计-v5》§4.3.4 - §4.3.7、§4.3.9 目录树）。"""

from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import project_paths
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Pagination
from app.models.auth import User
from app.models.project import Project, UserProjectRole
from app.repositories.auth import UserRepository
from app.repositories.project import ProjectRepository, UserProjectRoleRepository
from app.schemas.project import ProjectCreateReq, ProjectUpdateReq
from app.services.audit import AuditService
from app.services.file.tree_service import TreeService
from app.services.project._serializers import iso, member_dict, project_dict
from app.services.rbac import RbacService

STATUS_PENDING = "PENDING_APPROVAL"


def _build_user_map(users: list) -> dict[int, str]:
    return {u.id: u.username for u in users}


class ProjectService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = ProjectRepository(db)
        self.upr_repo = UserProjectRoleRepository(db)
        self.user_repo = UserRepository(db)
        self.rbac = RbacService(db)
        self.audit = AuditService(db)
        self.tree = TreeService(db)

    async def get_or_404(self, project_uuid: str) -> Project:
        project = await self.repo.get_by_uuid(project_uuid)
        if not project:
            raise ApiError(ErrorCode.NOT_FOUND, "项目不存在")
        return project

    async def _resolve_username(self, username: str | None) -> int | None:
        """将 username 解析为 user.id；空值返回 None，用户不存在则抛 404。"""
        if not username or not username.strip():
            return None
        u = await self.user_repo.get_by_username(username.strip())
        if not u:
            raise ApiError(ErrorCode.USER_NOT_FOUND, f"用户 '{username}' 不存在")
        return u.id

    async def create(self, body: ProjectCreateReq, creator: User) -> dict:
        # 任何登录用户均可创建项目（路由层 current_user_required 已要求登录）；
        # 新建项目为 PENDING_APPROVAL，由审批环节兜底，故不再校验 project:create。
        if await self.repo.exists_name(body.project_name):
            raise ApiError(ErrorCode.PROJECT_NAME_EXISTS, "项目名称已存在")

        td_id = await self._resolve_username(body.td_username)
        pd_id = await self._resolve_username(body.pd_username)
        pcm_id = await self._resolve_username(body.pcm_username)

        project_uuid = uuid.uuid4().hex  # UUID32
        root_path = str(project_paths.project_root(project_uuid))
        project = await self.repo.add(
            Project(
                project_id=project_uuid,
                project_name=body.project_name,
                bid_code=body.bid_code,
                customer_name=body.customer_name,
                project_code=body.project_code,
                creator_id=creator.id,
                td_user_id=td_id,
                pd_user_id=pd_id,
                pcm_user_id=pcm_id,
                status=STATUS_PENDING,
                root_path=root_path,
                contract_type=body.contract_type,
                stage=body.stage,
                progress=body.progress or 0,
                risk=body.risk or "low",
                description=body.description,
                delivery_traits=body.delivery_traits,
            )
        )

        if body.members:
            for m in body.members:
                await self.upr_repo.add(
                    UserProjectRole(user_id=m.user_id, project_id=project.id, role_id=m.role_id)
                )

        await self.tree.create_project_skeleton(project)
        await self.audit.write(
            user_id=creator.id, action="create_project", target_type="project",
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
        """列出全部项目（调用方须为管理员，权限由路由层 require_admin 把关）。"""
        projects, total = await self.repo.list_paged(status, keyword, pg)

        uid_set: set[int] = set()
        for p in projects:
            for uid in (p.creator_id, p.td_user_id, p.pd_user_id, p.pcm_user_id):
                if uid is not None:
                    uid_set.add(uid)
        user_map = _build_user_map(await self.user_repo.get_by_ids(list(uid_set)))

        items = [project_dict(p, user_map) for p in projects]
        return items, total

    async def detail(self, project_uuid: str, user: User | None) -> dict:
        project = await self.get_or_404(project_uuid)
        await self.rbac.enforce(user, "project:read", project.id)

        uid_set = {project.creator_id, project.td_user_id, project.pd_user_id, project.pcm_user_id}
        uid_set.discard(None)
        user_map = _build_user_map(await self.user_repo.get_by_ids(list(uid_set)))

        members = [member_dict(r) for r in await self.upr_repo.list_members(project.id)]
        data = project_dict(project, user_map)
        data["members"] = members
        return data

    async def update(self, project_uuid: str, body: ProjectUpdateReq, user: User | None) -> dict:
        project = await self.get_or_404(project_uuid)
        await self.rbac.enforce(user, "project:update", project.id)

        if body.project_name and body.project_name != project.project_name:
            if await self.repo.exists_name(body.project_name, exclude_id=project.id):
                raise ApiError(ErrorCode.PROJECT_NAME_EXISTS, "项目名称已存在")
            project.project_name = body.project_name

        if body.td_username is not None:
            project.td_user_id = await self._resolve_username(body.td_username)
        if body.pd_username is not None:
            project.pd_user_id = await self._resolve_username(body.pd_username)
        if body.pcm_username is not None:
            project.pcm_user_id = await self._resolve_username(body.pcm_username)

        for field in ("contract_type", "stage", "progress", "risk", "description", "delivery_traits"):
            val = getattr(body, field, None)
            if val is not None:
                setattr(project, field, val)

        await self.db.flush()

        uid_set = {project.creator_id, project.td_user_id, project.pd_user_id, project.pcm_user_id}
        uid_set.discard(None)
        user_map = _build_user_map(await self.user_repo.get_by_ids(list(uid_set)))
        return project_dict(project, user_map)

    async def list_by_username(
        self,
        caller: User,
        username: str,
        status: str | None,
        keyword: str | None,
        pg: Pagination,
    ) -> tuple[list[dict], int]:
        """按用户名查其参与的项目（GET /users/{username}/projects）。

        鉴权：仅本人或管理员可查；查他人需管理员/服务账号 token。
        """
        target = await self.user_repo.get_by_username(username)
        if not target:
            raise ApiError(ErrorCode.USER_NOT_FOUND, f"用户 '{username}' 不存在")
        if caller.id != target.id and not await self.rbac.is_admin(caller.id):
            raise ApiError(ErrorCode.FORBIDDEN, "无权查看其他用户的项目")
        return await self.list_my(target, status, keyword, pg)

    async def list_my(
        self, user: User, status: str | None, keyword: str | None, pg: Pagination
    ) -> tuple[list[dict], int]:
        """当前用户参与的项目列表（GET /projects/my）。"""
        projects, total = await self.repo.list_for_user(user.id, status, keyword, pg)

        uid_set: set[int] = set()
        for p in projects:
            for uid in (p.creator_id, p.td_user_id, p.pd_user_id, p.pcm_user_id):
                if uid is not None:
                    uid_set.add(uid)
        user_map = _build_user_map(await self.user_repo.get_by_ids(list(uid_set)))

        all_roles = await self.upr_repo.list_user_roles(user.id)
        roles_map: dict[int, list[dict]] = {}
        for upr, role, proj in all_roles:
            if upr.project_id is not None:
                roles_map.setdefault(upr.project_id, []).append(
                    {"roleCode": role.role_code, "roleName": role.role_name}
                )

        items = []
        for p in projects:
            data = project_dict(p, user_map)
            data["myRoles"] = roles_map.get(p.id, [])
            data["canEnter"] = p.status == "APPROVED"
            if not data["canEnter"]:
                data["disabledReason"] = f"project status is {p.status}"
            items.append(data)

        return items, total

    async def delete(self, project_uuid: str, user: User) -> dict:
        """删除待审批项目：仅创建人、仅 PENDING_APPROVAL 状态。"""
        project = await self.get_or_404(project_uuid)

        if project.creator_id != user.id:
            raise ApiError(ErrorCode.PROJECT_DELETE_FORBIDDEN, "仅项目创建人可删除项目")
        if project.status != STATUS_PENDING:
            raise ApiError(ErrorCode.PROJECT_STATUS_INVALID, "仅待审批项目可删除")

        await self.upr_repo.delete_by_project(project.id)
        await self.tree.delete_project_tree(project)
        await self.db.delete(project)

        await self.audit.write(
            user_id=user.id, action="delete_project", target_type="project",
            target_id=project.project_id,
        )
        return {"deleted": True}

    async def tree_view(self, project_uuid: str) -> dict:
        project = await self.get_or_404(project_uuid)
        return {"tree": await self.tree.build_tree(project.id)}
