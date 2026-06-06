"""分页通用工具，消除各接口重复的 page/pageSize/offset 计算。"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Pagination:
    page: int = 1
    page_size: int = 20

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        return self.page_size
