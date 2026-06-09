"""统一日志配置（核心基础设施层）。

为各模块提供 get_logger 工厂方法，确保日志格式、级别统一管理。
使用方式：from app.core.logging import get_logger; logger = get_logger(__name__)
"""

import logging
import sys


def setup_logging(level: str = "INFO") -> None:
    """应用启动时调用，配置根 logger 格式与级别。"""
    fmt = "%(asctime)s %(levelname)-5s [%(name)s] %(message)s"
    datefmt = "%Y-%m-%d %H:%M:%S"
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format=fmt,
        datefmt=datefmt,
        stream=sys.stdout,
        force=True,
    )


def get_logger(name: str) -> logging.Logger:
    """获取指定模块的 logger 实例。"""
    return logging.getLogger(name)
