"""种子数据（《数据中心设计-v5》§2.7.3 / §2.7.4），按职责拆分子模块。"""

from app.seed.runner import seed

__all__ = ["seed"]
