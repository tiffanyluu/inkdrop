from httpx import AsyncClient

from models import StandardizedSource


async def signup_and_login(client: AsyncClient, email: str):
    await client.post(
        "/auth/signup",
        json={
            "first_name": "Test",
            "last_name": "User",
            "email": email,
            "password": "password123",
        },
    )
    await client.post("/auth/login", json={"email": email, "password": "password123"})


async def test_subscriptions_requires_login(client):
    response = await client.get("/subscriptions")

    assert response.status_code == 401


async def test_subscribe_with_no_sources(client):
    await signup_and_login(client, "first@example.com")

    response = await client.post("/subscriptions", json={"sources": []})

    assert response.status_code == 422


async def test_cannot_delete_other_users_subscription(client):
    await signup_and_login(client, "first@example.com")
    response = await client.post(
        "/subscriptions",
        json={"sources": [{"source_id": "mangadex-id", "source_type": "MANGADEX"}]},
    )
    subscription_public_id = response.json()["subscription_public_id"]

    client.cookies.clear()
    await signup_and_login(client, "second@example.com")
    response = await client.delete(f"/subscriptions/{subscription_public_id}")

    assert response.status_code == 404


async def test_get_subscription(client):
    await signup_and_login(client, "first@example.com")
    response = await client.post(
        "/subscriptions",
        json={"sources": [{"source_id": "mangadex-id", "source_type": "MANGADEX"}]},
    )
    subscription_public_id = response.json()["subscription_public_id"]

    response = await client.get(f"/subscriptions/{subscription_public_id}")

    assert response.status_code == 200
    assert response.json()["subscription_public_id"] == subscription_public_id
    assert "description" in response.json()


async def test_reset_chapter_to_not_started(client):
    await signup_and_login(client, "first@example.com")
    response = await client.post(
        "/subscriptions",
        json={"sources": [{"source_id": "mangadex-id", "source_type": "MANGADEX"}]},
    )
    subscription_public_id = response.json()["subscription_public_id"]
    url = f"/subscriptions/{subscription_public_id}"

    await client.patch(url, json={"latest_read_chapter": 1})
    await client.patch(url, json={"read_url": "https://example.com"})
    response = await client.get(url)
    assert response.json()["latest_read_chapter"] == "1"

    await client.patch(url, json={"latest_read_chapter": None})
    response = await client.get(url)
    assert response.json()["latest_read_chapter"] is None


async def test_cannot_get_other_users_subscription(client):
    await signup_and_login(client, "first@example.com")
    response = await client.post(
        "/subscriptions",
        json={"sources": [{"source_id": "mangadex-id", "source_type": "MANGADEX"}]},
    )
    subscription_public_id = response.json()["subscription_public_id"]

    client.cookies.clear()
    await signup_and_login(client, "second@example.com")
    response = await client.get(f"/subscriptions/{subscription_public_id}")

    assert response.status_code == 404


async def test_search_marks_subscribed_results(client, mangadex_client):
    await signup_and_login(client, "first@example.com")
    await client.post(
        "/subscriptions",
        json={"sources": [{"source_id": "mangadex-id", "source_type": "MANGADEX"}]},
    )
    mangadex_client.search_results = [
        StandardizedSource(
            name="Possessing My Venus",
            cover_url=None,
            authors=["Venus Author"],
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

    response = await client.get("/titles/search", params={"query": "venus"})

    subscribed_by_name = {}
    for result in response.json():
        subscribed_by_name[result["name"]] = result["subscribed"]
    assert subscribed_by_name == {
        "Possessing My Venus": True,
        "Some Other Series": False,
    }


async def test_search_shows_athrea_name_and_cover_when_merged(
    client, mangadex_client, athrea_client
):
    await signup_and_login(client, "first@example.com")
    mangadex_client.search_results = [
        StandardizedSource(
            name="Possessing My Venus",
            cover_url="https://uploads.mangadex.org/covers/mangadex-cover.jpg",
            authors=["Venus Author"],
            source_id="mangadex-id",
            source_type="MANGADEX",
        ),
    ]
    athrea_client.search_results = [
        StandardizedSource(
            name="Possessing my Venus!",
            cover_url="https://athreascans.com/athrea-cover.png",
            source_id="possessing-my-venus",
            source_type="ATHREA",
        ),
    ]

    response = await client.get("/titles/search", params={"query": "venus"})

    results = response.json()
    assert len(results) == 1
    assert results[0]["name"] == "Possessing my Venus!"
    assert results[0]["cover_url"] == "https://athreascans.com/athrea-cover.png"


async def create_notification(client: AsyncClient, pool, email: str):
    response = await client.post(
        "/subscriptions",
        json={"sources": [{"source_id": "mangadex-id", "source_type": "MANGADEX"}]},
    )
    async with pool.acquire() as conn:
        return await conn.fetchval(
            """
            INSERT INTO notifications (user_row_id, title_row_id, chapter)
            SELECT u.row_id, s.title_row_id, 11
            FROM users u
            JOIN subscriptions s ON s.user_row_id = u.row_id
            WHERE u.email = $1 AND s.subscription_public_id = $2
            RETURNING notification_public_id
            """,
            email,
            response.json()["subscription_public_id"],
        )


async def test_delete_notification(client, pool):
    await signup_and_login(client, "first@example.com")
    notification_public_id = await create_notification(
        client, pool, "first@example.com"
    )

    response = await client.delete(f"/notifications/{notification_public_id}")
    assert response.status_code == 204

    response = await client.get("/notifications")
    assert response.json() == []


async def test_cannot_delete_other_users_notification(client, pool):
    await signup_and_login(client, "first@example.com")
    notification_public_id = await create_notification(
        client, pool, "first@example.com"
    )

    client.cookies.clear()
    await signup_and_login(client, "second@example.com")
    response = await client.delete(f"/notifications/{notification_public_id}")

    assert response.status_code == 404
