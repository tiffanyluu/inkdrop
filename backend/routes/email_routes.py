from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from controllers import users_controller
from dependencies import CurrentUser, DbPool
from exceptions import UnsubscribeTokenNotFoundError

router = APIRouter(prefix="/email")


class EmailDigestRequest(BaseModel):
    email_digest_enabled: bool


@router.put("/digest", status_code=status.HTTP_204_NO_CONTENT)
async def update_email_digest(
    digest: EmailDigestRequest, user: CurrentUser, pool: DbPool
) -> None:
    await users_controller.update_email_digest(
        pool, user["row_id"], digest.email_digest_enabled
    )


@router.post("/unsubscribe", status_code=status.HTTP_204_NO_CONTENT)
async def unsubscribe_email_digest(token: UUID, pool: DbPool) -> None:
    try:
        await users_controller.unsubscribe_email_digest(pool, token)
    except UnsubscribeTokenNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
