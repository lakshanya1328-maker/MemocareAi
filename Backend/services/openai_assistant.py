import json
import logging
import os
import urllib.error
import urllib.request


logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are MemoCare's supportive assistant. Be warm, clear, concise, and "
    "patient. Use plain language suitable for older adults and caregivers. "
    "You are not a doctor: do not diagnose, interpret MRI results, prescribe "
    "or change medication, or present uncertain information as fact. For "
    "urgent or emergency symptoms, advise contacting local emergency services "
    "or a qualified clinician. You do not have access to the user's MemoCare "
    "records; never imply that you do."
)


class OpenAIServiceError(Exception):
    def __init__(self, public_message, status_code):
        super().__init__(public_message)
        self.public_message = public_message
        self.status_code = status_code


def generate_openai_answer(question, conversation_history=None):
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        raise OpenAIServiceError(
            "The AI assistant is not configured. Add OPENAI_API_KEY to the backend environment.",
            503,
        )

    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
    if not model:
        raise OpenAIServiceError(
            "The AI assistant model is not configured.",
            503,
        )

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    for item in (conversation_history or [])[-6:]:
        if not isinstance(item, dict):
            continue
        role = item.get("role")
        content = item.get("content")
        if role in ("user", "assistant") and isinstance(content, str) and content.strip():
            messages.append({
                "role": role,
                "content": content.strip()[:1500],
            })
    messages.append({
        "role": "user",
        "content": question.strip()[:2000],
    })

    payload = json.dumps({
        "model": model,
        "messages": messages,
        "max_tokens": 450,
        "temperature": 0.4,
    }).encode("utf-8")
    request = urllib.request.Request(
        "https://api.openai.com/v1/chat/completions",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        logger.warning("OpenAI returned HTTP %s", error.code)
        if error.code in (401, 403):
            raise OpenAIServiceError(
                "The AI provider rejected its API key. Check OPENAI_API_KEY in the backend environment.",
                503,
            ) from error
        raise OpenAIServiceError(
            "The AI provider is temporarily unavailable. Please try again.",
            502,
        ) from error
    except (urllib.error.URLError, TimeoutError) as error:
        logger.warning("Could not reach OpenAI: %s", error)
        raise OpenAIServiceError(
            "Could not reach the AI provider. Please try again.",
            502,
        ) from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        logger.warning("OpenAI returned an invalid response")
        raise OpenAIServiceError(
            "The AI provider returned an invalid response. Please try again.",
            502,
        ) from error

    try:
        answer = data["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, AttributeError, TypeError) as error:
        logger.warning("OpenAI response did not contain an assistant answer")
        raise OpenAIServiceError(
            "The AI provider returned an incomplete response. Please try again.",
            502,
        ) from error

    if not answer:
        raise OpenAIServiceError(
            "The AI provider returned an empty response. Please try again.",
            502,
        )

    return answer
