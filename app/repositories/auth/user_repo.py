"""用户表数据访问。"""

from sqlalchemy import func, or_, select

from app.core.pagination import Pagination
from app.models.auth import User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    model = User

    async def get_by_username(self, username: str) -> User | None:
        res = await self.db.execute(select(User).where(User.username == username))
        return res.scalar_one_or_none()

    async def get_by_ids(self, ids: list[int]) -> list[User]:
        """批量按主键查用户（用于拼装用户名）。"""
        if not ids:
            return []
        res = await self.db.execute(select(User).where(User.id.in_(ids)))
        return list(res.scalars().all())

    async def list_paged(
        self, keyword: str | None, pg: Pagination
    ) -> tuple[list[User], int]:
        cond = []
        if keyword:
            cond.append(
                or_(User.username.ilike(f"%{keyword}%"), User.email.ilike(f"%{keyword}%"))
            )
        total = (
            await self.db.execute(select(func.count()).select_from(User).where(*cond))
        ).scalar_one()
        res = await self.db.execute(
            select(User).where(*cond).order_by(User.id).offset(pg.offset).limit(pg.limit)
        )
        return list(res.scalars().all()), total
