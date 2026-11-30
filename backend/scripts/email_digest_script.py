import asyncio
import logging
from asyncpg import create_pool
from exceptions import EmailTemporaryError, EmailError
from db import notifications_db
from config import get_settings
from clients import send_email
from itertools import groupby
from html import escape
from urllib.parse import quote

logger = logging.getLogger(__name__)

APP_URL = "https://myinkdrop.com"


def build_cover_html(cover_url: str | None) -> str:
    if cover_url is None:
        return '<div style="width:48px;height:68px;border-radius:6px;background:#e7e5e4"></div>'
    src = f"{APP_URL}/api/covers?url={quote(cover_url, safe='')}"
    return f'<img src="{src}" width="48" height="68" alt="" style="display:block;width:48px;height:68px;border-radius:6px;object-fit:cover">'


def build_digest_html(first_name: str, notifications: list, unsubscribe_url: str) -> str:
    html = f"""
    <div style="background:#faf8f5;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1c1917">
      <div style="max-width:480px;margin:0 auto">
        <table role="presentation" cellpadding="0" cellspacing="0">
          <tr>
            <td><img src="{APP_URL}/favicon-96x96.png" width="20" height="20" alt="" style="display:block"></td>
            <td style="padding-left:8px;font-size:17px;font-weight:600">inkdrop</td>
          </tr>
        </table>
        <p style="margin:28px 0 16px;font-size:15px">Hi {escape(first_name)}, here are your new chapters:</p>
    """

    for notification in notifications:
        html += f"""
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid #e7e5e4">
          <tr>
            <td width="48" style="padding:12px 0">{build_cover_html(notification["cover_url"])}</td>
            <td style="padding:12px 0 12px 14px">
              <div style="font-size:15px;font-weight:600">{escape(notification["title_name"])}</div>
              <div style="margin-top:4px;font-size:14px;color:#78716c">Chapter {notification["chapter"]}</div>
            </td>
          </tr>
        </table>
        """

    html += f"""
        <div style="border-top:1px solid #e7e5e4;padding-top:24px">
          <a href="{APP_URL}/notifications" style="display:inline-block;background:#1c1917;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:10px">Open inkdrop</a>
        </div>
        <p style="margin-top:32px;padding-top:16px;border-top:1px solid #e7e5e4;font-size:12px;color:#78716c">
          Don't want these emails? <a href="{unsubscribe_url}" style="color:#78716c">Unsubscribe</a>
        </p>
      </div>
    </div>
    """
    return html


async def send_email_digest():
    settings = get_settings()
    pool = await create_pool(dsn=str(settings.database_url))
    success = 0
    failure = 0

    try:
        async with pool.acquire() as conn:
            rows = await notifications_db.list_unemailed_notifications(conn)
        for _, notifications in groupby(rows, key=lambda r: r["user_row_id"]):
            notifications = list(notifications)

            unsubscribe_token = notifications[0]["unsubscribe_token"]
            unsubscribe_url = f"{APP_URL}/unsubscribe?token={unsubscribe_token}"
            html = build_digest_html(
                notifications[0]["first_name"], notifications, unsubscribe_url
            )

            if len(notifications) == 1:
                subject = "You have 1 new chapter!"
            else:
                subject = f"You have {len(notifications)} new chapters!"

            try:
                await send_email(
                    to=notifications[0]["email"],
                    subject=subject,
                    html=html,
                    headers={
                        "List-Unsubscribe": f"<{APP_URL}/api/email/unsubscribe?token={unsubscribe_token}>",
                        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                    },
                )
                success += 1
                async with pool.acquire() as conn:
                    await notifications_db.set_notification_emailed(
                        conn,
                        [
                            notification["notification_row_id"]
                            for notification in notifications
                        ],
                    )

            except (EmailTemporaryError, EmailError) as e:
                logger.error(
                    "Failed to send email to %s: %s", notifications[0]["email"], e
                )
                failure += 1
            except Exception as e:
                logger.exception(
                    "Unexpected error emailing %s",
                    notifications[0]["email"],
                )
                failure += 1

        logger.info("emailed %s, failed %s", success, failure)

    finally:
        await pool.close()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(send_email_digest())
