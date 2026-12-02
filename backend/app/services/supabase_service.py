from typing import Optional
from supabase import create_client, Client
from app.config import settings


class SupabaseStore:
    def __init__(self):
        self._client: Optional[Client] = None

    @property
    def client(self) -> Optional[Client]:
        if self._client is None and settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
            self._client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
        return self._client

    def upload_private_audio(self, user_id: str, meeting_id: str, file_bytes: bytes, ext: str = "wav") -> str:
        if not self.client:
            return f"local://{user_id}/{meeting_id}.{ext}"
        storage_path = f"{user_id}/{meeting_id}.{ext}"
        self.client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": f"audio/{ext}", "upsert": "true"},
        )
        return storage_path

    def get_signed_audio_url(self, storage_path: str, expires_in: int = 3600) -> Optional[str]:
        if not self.client or storage_path.startswith("local://"):
            return None
        res = self.client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).create_signed_url(
            storage_path, expires_in
        )
        return res.get("signedURL")

    def delete_private_audio(self, storage_path: str) -> None:
        if not self.client or not storage_path or storage_path.startswith("local://"):
            return
        self.client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).remove([storage_path])


supabase_store = SupabaseStore()
