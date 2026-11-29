from decimal import Decimal

from controllers import subscriptions_controller, titles_controller
from models import StandardizedSource, TitleSource

MANGADEX_SOURCE = TitleSource(source_id="mangadex-id", source_type="MANGADEX")
ATHREA_SOURCE = TitleSource(source_id="possessing-my-venus", source_type="ATHREA")


async def count_notifications(pool, user_row_id):
    async with pool.acquire() as conn:
        return await conn.fetchval(
            "SELECT COUNT(*) FROM notifications WHERE user_row_id = $1", user_row_id
        )


async def test_sync_new_chapter_creates_notification(
    pool, mangadex_client, athrea_client, user_row_id
):
    await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )

    mangadex_client.latest_free_chapter = "11"
    await titles_controller.sync_chapters(
        pool, mangadex_client, athrea_client, "mangadex-id", "MANGADEX"
    )

    assert await count_notifications(pool, user_row_id) == 1


async def test_sync_no_new_chapter_creates_no_notification(
    pool, mangadex_client, athrea_client, user_row_id
):
    await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )

    await titles_controller.sync_chapters(
        pool, mangadex_client, athrea_client, "mangadex-id", "MANGADEX"
    )

    assert await count_notifications(pool, user_row_id) == 0


async def test_sync_twice_creates_no_duplicate(
    pool, mangadex_client, athrea_client, user_row_id
):
    await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )

    mangadex_client.latest_free_chapter = "11"
    await titles_controller.sync_chapters(
        pool, mangadex_client, athrea_client, "mangadex-id", "MANGADEX"
    )
    await titles_controller.sync_chapters(
        pool, mangadex_client, athrea_client, "mangadex-id", "MANGADEX"
    )

    assert await count_notifications(pool, user_row_id) == 1


async def test_sync_site_behind_creates_no_notification(
    pool, mangadex_client, athrea_client, user_row_id
):
    await subscriptions_controller.add_subscription(
        pool,
        mangadex_client,
        athrea_client,
        user_row_id,
        [MANGADEX_SOURCE, ATHREA_SOURCE],
    )

    mangadex_client.latest_free_chapter = "11"
    await titles_controller.sync_chapters(
        pool, mangadex_client, athrea_client, "mangadex-id", "MANGADEX"
    )
    assert await count_notifications(pool, user_row_id) == 0

    athrea_client.latest_free_chapter = Decimal("32")
    await titles_controller.sync_chapters(
        pool, mangadex_client, athrea_client, "possessing-my-venus", "ATHREA"
    )
    assert await count_notifications(pool, user_row_id) == 1


async def test_add_title_two_sources_creates_one_title(
    pool, mangadex_client, athrea_client
):
    await titles_controller.add_title(
        pool, mangadex_client, athrea_client, [MANGADEX_SOURCE, ATHREA_SOURCE]
    )

    async with pool.acquire() as conn:
        assert await conn.fetchval("SELECT COUNT(*) FROM titles") == 1
        assert await conn.fetchval("SELECT COUNT(*) FROM title_sources") == 2


async def test_add_title_existing_source_reuses_title(
    pool, mangadex_client, athrea_client
):
    first_title_row_id = await titles_controller.add_title(
        pool, mangadex_client, athrea_client, [MANGADEX_SOURCE]
    )
    second_title_row_id = await titles_controller.add_title(
        pool, mangadex_client, athrea_client, [MANGADEX_SOURCE, ATHREA_SOURCE]
    )

    assert first_title_row_id == second_title_row_id
    async with pool.acquire() as conn:
        assert await conn.fetchval("SELECT COUNT(*) FROM titles") == 1
        assert await conn.fetchval("SELECT COUNT(*) FROM title_sources") == 2


async def test_add_subscription_twice_returns_same_subscription(
    pool, mangadex_client, athrea_client, user_row_id
):
    first_subscription_public_id = await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )
    second_subscription_public_id = await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )

    assert first_subscription_public_id == second_subscription_public_id


async def test_search_merges_same_name_and_author(mangadex_client, athrea_client):
    mangadex_client.search_results = [
        StandardizedSource(
            name="Possessing My Venus",
            cover_url=None,
            authors=["Venus Author (金星)"],
            source_id="mangadex-id",
            source_type="MANGADEX",
        ),
        StandardizedSource(
            name="Some Other Series",
            cover_url=None,
            authors=["Someone Else"],
            source_id="other-id",
            source_type="MANGADEX",
        ),
    ]
    athrea_client.search_results = [
        StandardizedSource(
            name="Possessing my Venus!",
            cover_url=None,
            source_id="possessing-my-venus",
            source_type="ATHREA",
        ),
    ]

    grouped_results = await titles_controller.search_titles(
        mangadex_client, athrea_client, "venus"
    )

    assert len(grouped_results) == 2
    assert len(grouped_results[0]) == 2
    assert len(grouped_results[1]) == 1


async def test_search_does_not_merge_same_name_different_author(
    mangadex_client, athrea_client
):
    mangadex_client.search_results = [
        StandardizedSource(
            name="Possessing My Venus",
            cover_url=None,
            authors=["Different Author"],
            source_id="mangadex-id",
            source_type="MANGADEX",
        ),
    ]
    athrea_client.search_results = [
        StandardizedSource(
            name="Possessing My Venus",
            cover_url=None,
            source_id="possessing-my-venus",
            source_type="ATHREA",
        ),
    ]

    grouped_results = await titles_controller.search_titles(
        mangadex_client, athrea_client, "venus"
    )

    assert len(grouped_results) == 2
    assert len(grouped_results[0]) == 1
    assert len(grouped_results[1]) == 1


async def test_search_does_not_merge_two_mangadex_results_with_same_name(
    mangadex_client, athrea_client
):
    mangadex_client.search_results = [
        StandardizedSource(
            name="Possessing My Venus",
            cover_url=None,
            authors=["Venus Author"],
            source_id="mangadex-id",
            source_type="MANGADEX",
        ),
        StandardizedSource(
            name="Possessing My Venus",
            cover_url=None,
            authors=["Venus Author"],
            source_id="other-mangadex-id",
            source_type="MANGADEX",
        ),
    ]

    grouped_results = await titles_controller.search_titles(
        mangadex_client, athrea_client, "venus"
    )

    assert len(grouped_results) == 2


async def test_search_puts_best_title_match_first(mangadex_client, athrea_client):
    mangadex_client.search_results = [
        StandardizedSource(
            name="Kuu Neru Futari Sumu Futari",
            cover_url=None,
            authors=["Someone"],
            source_id="alt-title-match",
            source_type="MANGADEX",
        ),
        StandardizedSource(
            name="Sleeping Together Again",
            cover_url=None,
            authors=["Someone Else"],
            source_id="starts-with-match",
            source_type="MANGADEX",
        ),
    ]
    athrea_client.search_results = [
        StandardizedSource(
            name="Sleeping Together",
            cover_url=None,
            source_id="exact-match",
            source_type="ATHREA",
        ),
    ]

    grouped_results = await titles_controller.search_titles(
        mangadex_client, athrea_client, "sleeping together"
    )

    source_ids = [group[0].source_id for group in grouped_results]
    assert source_ids == ["exact-match", "starts-with-match", "alt-title-match"]


async def test_new_subscription_starts_caught_up(
    pool, mangadex_client, athrea_client, user_row_id
):
    subscription_public_id = await subscriptions_controller.add_subscription(
        pool, mangadex_client, athrea_client, user_row_id, [MANGADEX_SOURCE]
    )

    subscription = await subscriptions_controller.get_subscription(
        pool, user_row_id, subscription_public_id
    )

    assert subscription["latest_read_chapter"] == subscription["latest_free_chapter"]
    assert subscription["has_new_chapter"] is False


async def test_search_merges_same_name_and_alt_title(mangadex_client, athrea_client):
    mangadex_client.search_results = [
        StandardizedSource(
            name="Sleeping Through the Rain",
            cover_url=None,
            authors=["Ice Free Herbal Jelly (去冰仙草冻)"],
            alt_titles=["Yǔ mián", "雨眠"],
            source_id="mangadex-id",
            source_type="MANGADEX",
        ),
    ]
    athrea_client.search_results = [
        StandardizedSource(
            name="Sleeping Through the Rain",
            cover_url=None,
            source_id="sleeping-through-the-rain",
            source_type="ATHREA",
        ),
    ]
    athrea_client.authors = ["Paozi Wo Gongzuoshi", "Yuwang"]
    athrea_client.alt_titles = ["Yu Mian", "The Rainy Sleep", "雨眠"]

    grouped_results = await titles_controller.search_titles(
        mangadex_client, athrea_client, "sleeping through the rain"
    )

    assert len(grouped_results) == 1
    assert len(grouped_results[0]) == 2


async def get_title(pool):
    async with pool.acquire() as conn:
        return await conn.fetchrow("SELECT title_name, title_status, cover_url FROM titles")


async def test_add_title_uses_athrea_metadata(pool, mangadex_client, athrea_client):
    athrea_client.name = "Possessing my Venus (Athrea)"

    await titles_controller.add_title(
        pool, mangadex_client, athrea_client, [MANGADEX_SOURCE, ATHREA_SOURCE]
    )

    title = await get_title(pool)
    assert title["title_name"] == "Possessing my Venus (Athrea)"
    assert title["cover_url"] == "https://athreascans.com/cover.png"


async def test_athrea_sync_refreshes_metadata(pool, mangadex_client, athrea_client):
    await titles_controller.add_title(
        pool, mangadex_client, athrea_client, [ATHREA_SOURCE]
    )
    athrea_client.status = "Completed"

    await titles_controller.sync_chapters(
        pool, mangadex_client, athrea_client, "possessing-my-venus", "ATHREA"
    )

    title = await get_title(pool)
    assert title["title_status"] == "COMPLETED"
