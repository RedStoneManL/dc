"""目录模块入参（《数据中心设计-v5》§4.3.9 新建目录）。"""

from app.schemas.base import CamelModel


class DirectoryCreateReq(CamelModel):
    parent_node_id: int
    name: str
