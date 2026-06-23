"""本地磁盘存储实现（《数据中心设计-v5》§5.3）。"""

import hashlib
import shutil
from collections.abc import Iterator
from pathlib import Path
from typing import BinaryIO

from app.core.errors import ApiError, ErrorCode
from app.storage.base import StorageAdapter

_CHUNK = 1024 * 1024


class LocalStorageAdapter(StorageAdapter):
    def ensure_dir(self, path: Path) -> None:
        path.mkdir(parents=True, exist_ok=True)

    async def save_stream(self, dest: Path, src: BinaryIO, max_bytes: int) -> tuple[int, str]:
        dest.parent.mkdir(parents=True, exist_ok=True)
        hasher = hashlib.sha256()
        size = 0
        tmp = dest.with_suffix(dest.suffix + ".part")
        try:
            with open(tmp, "wb") as f:
                while True:
                    chunk = src.read(_CHUNK)
                    if not chunk:
                        break
                    size += len(chunk)
                    if size > max_bytes:
                        raise ApiError(ErrorCode.FILE_UPLOAD_FAILED, "文件超过大小上限")
                    hasher.update(chunk)
                    f.write(chunk)
            tmp.replace(dest)
        except ApiError:
            tmp.unlink(missing_ok=True)
            raise
        except OSError as e:
            tmp.unlink(missing_ok=True)
            raise ApiError(ErrorCode.FILE_UPLOAD_FAILED, f"存储写入失败：{e}") from e
        return size, hasher.hexdigest()

    def open_stream(self, path: Path, chunk_size: int = _CHUNK) -> Iterator[bytes]:
        with open(path, "rb") as f:
            while True:
                chunk = f.read(chunk_size)
                if not chunk:
                    break
                yield chunk

    def delete_file(self, path: Path) -> None:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            pass

    def remove_tree(self, path: Path) -> None:
        if path.exists():
            shutil.rmtree(path, ignore_errors=True)

    def move(self, src: Path, dst: Path) -> None:
        if not src.exists():
            return
        dst.parent.mkdir(parents=True, exist_ok=True)
        try:
            shutil.move(str(src), str(dst))
        except OSError as e:
            raise ApiError(ErrorCode.SERVER_ERROR, f"存储移动失败：{e}") from e

    def exists(self, path: Path) -> bool:
        return path.exists()
