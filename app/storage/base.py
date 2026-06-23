"""存储抽象接口（《数据中心设计-v5》§5.3）。

本期实现 LocalStorageAdapter；MinIO 等对象存储后续按本接口扩展。
"""

from abc import ABC, abstractmethod
from collections.abc import Iterator
from pathlib import Path
from typing import BinaryIO


class StorageAdapter(ABC):
    @abstractmethod
    def ensure_dir(self, path: Path) -> None:
        """创建目录（含父目录），幂等。"""

    @abstractmethod
    async def save_stream(self, dest: Path, src: BinaryIO, max_bytes: int) -> tuple[int, str]:
        """流式写入字节流，返回 (size_bytes, sha256)；超过 max_bytes 抛异常。"""

    @abstractmethod
    def open_stream(self, path: Path, chunk_size: int = 1024 * 1024) -> Iterator[bytes]:
        """流式读取文件，供下载。"""

    @abstractmethod
    def delete_file(self, path: Path) -> None:
        """删除单个文件，幂等。"""

    @abstractmethod
    def remove_tree(self, path: Path) -> None:
        """递归删除目录，幂等。"""

    @abstractmethod
    def move(self, src: Path, dst: Path) -> None:
        """移动/重命名文件或目录（dst 不存在时等价于重命名）。"""

    @abstractmethod
    def exists(self, path: Path) -> bool:
        ...
