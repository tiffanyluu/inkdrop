import resend
from resend.exceptions import ResendError

from config import get_settings
from exceptions import EmailError, EmailTemporaryError

settings = get_settings()
resend.api_key = settings.resend_api_key


async def send_email(to: str, subject: str, html: str, headers: dict[str, str]) -> None:
    try:
        params: resend.Emails.SendParams = {
            "from": "Inkdrop <notifications@myinkdrop.com>",
            "to": [to],
            "subject": subject,
            "html": html,
            "headers": headers,
        }
        await resend.Emails.send_async(params)
    except ResendError as e:
        status_code = int(e.code)
        if status_code == 429 or status_code >= 500:
            raise EmailTemporaryError(f"Resend error {status_code}: {e}")
        raise EmailError(f"Resend error {status_code}: {e}")
