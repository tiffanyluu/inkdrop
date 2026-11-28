from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from clients import AthreaClient, MangadexClient
from controllers import subscriptions_controller, titles_controller
from dependencies import (
    CurrentUser,
    DbPool,
    get_athrea_client,
    get_current_user,
    get_mangadex_client,
)
from exceptions import AthreaError, MangadexError
from models import TitleSource

router = APIRouter(prefix="/titles", dependencies=[Depends(get_current_user)])


class TitleSearchResult(BaseModel):
    name: str
    cover_url: str | None
    sources: list[TitleSource]
    subscribed: bool


@router.get("/search")
async def search_titles(
    query: str,
    mangadex_client: Annotated[MangadexClient, Depends(get_mangadex_client)],
    athrea_client: Annotated[AthreaClient, Depends(get_athrea_client)],
    user: CurrentUser,
    pool: DbPool,
) -> list[TitleSearchResult]:
    try:
        grouped_results = await titles_controller.search_titles(
            mangadex_client, athrea_client, query
        )
    except (MangadexError, AthreaError) as e:
        raise HTTPException(status_code=502, detail=str(e))

    source_ids = []
    for results in grouped_results:
        for result in results:
            source_ids.append(result.source_id)
    subscribed_sources = await subscriptions_controller.get_subscribed_sources(
        pool, user["row_id"], source_ids
    )

    search_results = []
    for results in grouped_results:
        sources = []
        subscribed = False
        display_result = results[0]
        for result in results:
            if result.source_type == "ATHREA":
                display_result = result
            sources.append(
                TitleSource(
                    source_id=result.source_id, source_type=result.source_type
                )
            )
            if (result.source_id, result.source_type) in subscribed_sources:
                subscribed = True
        search_results.append(
            TitleSearchResult(
                name=display_result.name,
                cover_url=display_result.cover_url,
                sources=sources,
                subscribed=subscribed,
            )
        )
    return search_results
