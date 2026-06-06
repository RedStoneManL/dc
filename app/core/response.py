"""统一响应封套（《数据中心设计-v5》§4.1）。"""

from typing import Any


def ok(data: Any = None, message: str = "success") -> dict:
    return {"code": 0, "message": message, "data": data}


def page_result(items: list, total: int) -> dict:
    return {"list": items, "total": total}
