"""模型配置入参（《数据中心设计-v5》§4.3.15）。"""

from typing import Any

from app.schemas.base import CamelModel


class ModelConfigCreateReq(CamelModel):
    model_code: str
    model_name: str
    provider: str | None = None
    model_id: str | None = None
    base_url: str | None = None
    api_key: str | None = None
    params: dict[str, Any] | None = None
    enabled: bool | None = True


class ModelConfigUpdateReq(CamelModel):
    model_name: str | None = None
    provider: str | None = None
    model_id: str | None = None
    base_url: str | None = None
    api_key: str | None = None
    params: dict[str, Any] | None = None
    enabled: bool | None = None
