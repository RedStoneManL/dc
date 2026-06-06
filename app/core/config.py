"""应用配置（.env）。核心基础设施层。"""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # 数据库
    database_url: str = "postgresql+asyncpg://postgres@10.143.2.231:5432/aida_database_dev"

    # JWT
    jwt_secret: str = "change-me-in-production"
    jwt_alg: str = "HS256"
    jwt_expire_hours: int = 8

    # 数据根目录
    business_root: str = "../aida-data/business"
    skill_root: str = "../aida-data/skill"

    # 上传限制
    max_upload_mb: int = 512

    # 预置管理员
    admin_username: str = "admin"
    admin_password: str = "admin@123"

    @property
    def business_root_path(self) -> Path:
        return Path(self.business_root).resolve()

    @property
    def skill_root_path(self) -> Path:
        return Path(self.skill_root).resolve()

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
