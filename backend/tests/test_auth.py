import re

import pytest

from controllers import auth_controller
from tests.test_routes import signup_and_login


@pytest.fixture
def sent_emails(monkeypatch):
    sent_emails = []

    async def fake_send_email(to, subject, html, headers):
        sent_emails.append({"to": to, "subject": subject, "html": html})

    monkeypatch.setattr(auth_controller, "send_email", fake_send_email)
    return sent_emails


def get_reset_token(email: dict) -> str:
    match = re.search(r"reset-password\?token=([\w-]+)", email["html"])
    assert match is not None
    return match.group(1)


async def test_login_locked_after_5_failed_attempts(client):
    await signup_and_login(client, "first@example.com")
    client.cookies.clear()

    for _ in range(5):
        response = await client.post(
            "/auth/login", json={"email": "first@example.com", "password": "wrong"}
        )
        assert response.status_code == 401

    response = await client.post(
        "/auth/login", json={"email": "first@example.com", "password": "password123"}
    )

    assert response.status_code == 429


async def test_successful_login_resets_failed_attempts(client):
    await signup_and_login(client, "first@example.com")
    client.cookies.clear()

    for _ in range(4):
        await client.post(
            "/auth/login", json={"email": "first@example.com", "password": "wrong"}
        )
    await client.post(
        "/auth/login", json={"email": "first@example.com", "password": "password123"}
    )
    for _ in range(4):
        await client.post(
            "/auth/login", json={"email": "first@example.com", "password": "wrong"}
        )

    response = await client.post(
        "/auth/login", json={"email": "first@example.com", "password": "password123"}
    )

    assert response.status_code == 204


async def test_forgot_password_unknown_email_sends_nothing(client, sent_emails):
    response = await client.post(
        "/auth/forgot-password", json={"email": "nobody@example.com"}
    )

    assert response.status_code == 204
    assert len(sent_emails) == 0


async def test_forgot_password_limited_to_3_per_hour(client, sent_emails):
    await signup_and_login(client, "first@example.com")

    for _ in range(3):
        response = await client.post(
            "/auth/forgot-password", json={"email": "first@example.com"}
        )
        assert response.status_code == 204
    response = await client.post(
        "/auth/forgot-password", json={"email": "first@example.com"}
    )

    assert response.status_code == 429
    assert len(sent_emails) == 3


async def test_reset_password(client, sent_emails):
    await signup_and_login(client, "first@example.com")
    await client.post("/auth/forgot-password", json={"email": "first@example.com"})
    token = get_reset_token(sent_emails[0])

    response = await client.post(
        "/auth/reset-password", json={"token": token, "password": "newpassword123"}
    )
    assert response.status_code == 204

    response = await client.get("/auth/me")
    assert response.status_code == 401

    response = await client.post(
        "/auth/login", json={"email": "first@example.com", "password": "password123"}
    )
    assert response.status_code == 401
    response = await client.post(
        "/auth/login", json={"email": "first@example.com", "password": "newpassword123"}
    )
    assert response.status_code == 204


async def test_reset_link_only_works_once(client, sent_emails):
    await signup_and_login(client, "first@example.com")
    await client.post("/auth/forgot-password", json={"email": "first@example.com"})
    token = get_reset_token(sent_emails[0])

    await client.post(
        "/auth/reset-password", json={"token": token, "password": "newpassword123"}
    )
    response = await client.post(
        "/auth/reset-password", json={"token": token, "password": "anotherpassword"}
    )

    assert response.status_code == 400


async def test_only_newest_reset_link_works(client, sent_emails):
    await signup_and_login(client, "first@example.com")
    await client.post("/auth/forgot-password", json={"email": "first@example.com"})
    await client.post("/auth/forgot-password", json={"email": "first@example.com"})
    old_token = get_reset_token(sent_emails[0])
    new_token = get_reset_token(sent_emails[1])

    response = await client.post(
        "/auth/reset-password", json={"token": old_token, "password": "newpassword123"}
    )
    assert response.status_code == 400

    response = await client.post(
        "/auth/reset-password", json={"token": new_token, "password": "newpassword123"}
    )
    assert response.status_code == 204
