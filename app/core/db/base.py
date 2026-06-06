"""ORM 声明基类。独立成文件，断开 models 与 session 的循环依赖。"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass
