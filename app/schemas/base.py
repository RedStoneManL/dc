"""DTO 基类：统一 camelCase 别名（客户端传 camelCase，服务端内部用 snake_case）。"""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
