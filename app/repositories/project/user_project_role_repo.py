"""用户-项目-角色表数据访问（兼 RBAC 读模型的一部分）。"""

from sqlalchemy import select

from app.models.project import Project, UserProjectRole
from app.models.rbac import Role
from app.repositories.base import BaseRepository


class UserProjectRoleRepository(BaseRepository[UserProjectRole]):
    model = UserProjectRole

    async def list_members(self, project_pk: int) -> list[tuple[UserProjectRole, Role]]:
        from app.models.auth import User

        res = await self.db.execute(
            select(UserProjectRole, User, Role)
            .join(User, User.id == UserProjectRole.user_id)
            .join(Role, Role.id == UserProjectRole.role_id)
            .where(UserProjectRole.project_id == project_pk)
        )
        return res.all()

    async def list_user_roles(self, user_id: int) -> list[tuple[UserProjectRole, Role, Project | None]]:
        res = await self.db.execute(
            select(UserProjectRole, Role, Project)
            .join(Role, Role.id == UserProjectRole.role_id)
            .join(Project, Project.id == UserProjectRole.project_id, isouter=True)
            .where(UserProjectRole.user_id == user_id)
        )
        return res.all()

    async def get_role_ids(self, user_id: int, project_pk: int | None) -> list[int]:
        """全局角色（project_id IS NULL）+ 目标项目内角色。"""
        stmt = select(UserProjectRole.role_id).where(UserProjectRole.user_id == user_id)
        if project_pk is None:
            stmt = stmt.where(UserProjectRole.project_id.is_(None))
        else:
            stmt = stmt.where(
                (UserProjectRole.project_id.is_(None)) | (UserProjectRole.project_id == project_pk)
            )
        rows = await self.db.execute(stmt)
        return [r[0] for r in rows.all()]

    async def user_has_global_role(self, user_id: int, role_code: str) -> bool:
        stmt = (
            select(Role.id)
            .join(UserProjectRole, UserProjectRole.role_id == Role.id)
            .where(
                UserProjectRole.user_id == user_id,
                UserProjectRole.project_id.is_(None),
                Role.role_code == role_code,
            )
            .limit(1)
        )
        return (await self.db.execute(stmt)).first() is not None

    async def get_user_roles_in_project(self, user_id: int, project_pk: int) -> list[tuple]:
        """返回用户在指定项目下的角色列表 [(role_code, role_name)]。"""
        res = await self.db.execute(
            select(Role.role_code, Role.role_name)
            .join(UserProjectRole, UserProjectRole.role_id == Role.id)
            .where(
                UserProjectRole.user_id == user_id,
                UserProjectRole.project_id == project_pk,
            )
        )
        return res.all()

    async def get_global_assignment(self, user_id: int, role_id: int) -> UserProjectRole | None:
        res = await self.db.execute(
            select(UserProjectRole).where(
                UserProjectRole.user_id == user_id,
                UserProjectRole.project_id.is_(None),
                UserProjectRole.role_id == role_id,
            )
        )
        return res.scalar_one_or_none()

    async def get_all_role_ids(self, user_id: int) -> list[int]:
        """取用户在所有项目和全局下的角色 ID（去重）。"""
        res = await self.db.execute(
            select(UserProjectRole.role_id)
            .where(UserProjectRole.user_id == user_id)
            .distinct()
        )
        return [r[0] for r in res.all()]

    async def get_user_roles_in_project_full(
        self, user_id: int, project_pk: int
    ) -> list[tuple[UserProjectRole, Role]]:
        """返回用户在指定项目下的全部角色完整对象（含全局角色）。"""
        res = await self.db.execute(
            select(UserProjectRole, Role)
            .join(Role, Role.id == UserProjectRole.role_id)
            .where(
                UserProjectRole.user_id == user_id,
                (UserProjectRole.project_id.is_(None)) | (UserProjectRole.project_id == project_pk),
            )
        )
        return res.all()

    async def exists_assignment(self, user_id: int, project_pk: int, role_id: int) -> bool:
        res = await self.db.execute(
            select(UserProjectRole.id).where(
                UserProjectRole.user_id == user_id,
                UserProjectRole.project_id == project_pk,
                UserProjectRole.role_id == role_id,
            ).limit(1)
        )
        return res.first() is not None

    async def delete_by_project(self, project_pk: int) -> None:
        """删除项目的所有成员分配。"""
        from sqlalchemy import delete as sa_delete
        await self.db.execute(
            sa_delete(UserProjectRole).where(UserProjectRole.project_id == project_pk)
        )
