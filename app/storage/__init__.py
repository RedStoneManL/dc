from app.storage.base import StorageAdapter
from app.storage.local import LocalStorageAdapter

storage: StorageAdapter = LocalStorageAdapter()

__all__ = ["StorageAdapter", "LocalStorageAdapter", "storage"]
