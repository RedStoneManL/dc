"""人员配置数据访问（用户账号 CRUD，复用 User 模型）。"""

from sqlalchemy import func, or_, select

from app.models.auth import User
from app.repositories.base import BaseRepository


class UserMgmtRepository(BaseRepository[User]):
    model = User

    async def get_by_username(self, username: str) -> User | None:
        res = await self.db.execute(select(User).where(User.username == username))
        return res.scalar_one_or_none()

    async def list_users(
        self,
        keyword: str | None,
        status: int | None,
        offset: int,
        limit: int,
    ) -> tuple[list[User], int]:
        cond = []
        if keyword:
            like = f"%{keyword}%"
            cond.append(or_(User.username.ilike(like), User.email.ilike(like)))
        if status is not None:
            cond.append(User.status == status)

        base = select(User).where(*cond)

        count_res = await self.db.execute(
            select(func.count()).select_from(base.subquery())
        )
        total = count_res.scalar_one()

        rows = await self.db.execute(
            base.order_by(User.id.desc()).offset(offset).limit(limit)
        )
        return list(rows.scalars().all()), total
