from decimal import Decimal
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
from exceptions import (
    AthreaError,
    AthreaNotFoundError,
    MangadexError,
    MangadexNotFoundError,
)
from models import SourceType, TitleSource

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
                TitleSource(source_id=result.source_id, source_type=result.source_type)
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


class TitlePreview(BaseModel):
    name: str
    title_status: str
    cover_url: str | None
    description: str | None
    latest_free_chapter: Decimal | None


@router.get("/preview")
async def get_title_preview(
    source_id: str,
    source_type: SourceType,
    mangadex_client: Annotated[MangadexClient, Depends(get_mangadex_client)],
    athrea_client: Annotated[AthreaClient, Depends(get_athrea_client)],
) -> TitlePreview:
    try:
        (
            name,
            title_status,
            cover_url,
            description,
            latest_free_chapter,
            _,
        ) = await titles_controller.fetch_source_info(
            mangadex_client,
            athrea_client,
            TitleSource(source_id=source_id, source_type=source_type),
        )
    except (MangadexNotFoundError, AthreaNotFoundError) as e:
        raise HTTPException(status_code=404, detail=str(e))
    except (MangadexError, AthreaError) as e:
        raise HTTPException(status_code=502, detail=str(e))

    return TitlePreview(
        name=name,
        title_status=title_status,
        cover_url=cover_url,
        description=description,
        latest_free_chapter=latest_free_chapter,
    )
