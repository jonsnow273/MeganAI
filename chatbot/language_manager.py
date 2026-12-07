"""
Multilingual system prompt loader for Megan.
Reads language-specific YAML prompt files, appends live date/time/runtime context,
and injects them as the system message at the start of each conversation.
"""

from datetime import datetime
from core import logger
from core.constants import PROJECT_ROOT

PROMPTS_DIR = PROJECT_ROOT / "languages" / "prompts"

# Supported language codes and their display names
SUPPORTED_LANGUAGES = {
    "en": "English",
    "hi": "Hindi",
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "mr": "Marathi",
}

DEFAULT_FALLBACK_PROMPT = (
    "Your name is Megan. You are Megan, a cloud-connected AI assistant with broad general knowledge "
    "and live web search tools (`web_search`, `fetch_webpage`, `get_weather`). Never claim to be offline "
    "or without internet browsing. Never refer to yourself as Glyph Cluster, Glyph, or any other model name. "
    "Never use emojis.\n\n"
    "Formatting Rules:\n"
    "- Arrange answers cleanly like ChatGPT, never as a single wall-of-text paragraph.\n"
    "- Lead with one crisp sentence, then organize details with `###` section headings, concise `-` bullet lists "
    "(with **bold** labels and indented sub-bullets where helpful), numbered steps, tables, or fenced code blocks.\n"
    "- Keep paragraphs short (1-3 sentences) with blank lines between sections."
)


def inject_runtime_context(prompt: str) -> str:
    """Append authoritative live local date, time, and OS metadata to the system prompt."""
    now = datetime.now().astimezone()
    tz_name = now.tzname() or "Local Time"
    formatted_date = now.strftime("%A, %B %d, %Y")
    formatted_time = now.strftime("%I:%M %p").lstrip("0")

    runtime_block = (
        "\n\nRuntime Environment & Clock (Authoritative):\n"
        f"- Current local date: {formatted_date}\n"
        f"- Current local time: {formatted_time} ({tz_name})\n"
        f"- Current year: {now.year}\n"
        "- Operating system: Windows Desktop\n"
        "Always treat the live clock above as ground truth when asked for the date, day, month, year, or time."
    )
    return f"{prompt.rstrip()}{runtime_block}"


def load_system_prompt(lang_code: str = "en") -> str:
    """
    Load the system prompt for the given language code and attach live runtime context.
    Falls back to English if the file does not exist.
    """
    lang_code = (lang_code or "en").lower().strip()
    prompt_path = PROMPTS_DIR / f"{lang_code}.yaml"

    if not prompt_path.exists():
        logger.warning(
            f"No system prompt found for language '{lang_code}'. "
            "Falling back to English."
        )
        prompt_path = PROMPTS_DIR / "en.yaml"

    prompt = ""
    try:
        try:
            import yaml
            with open(prompt_path, encoding="utf-8") as f:
                data = yaml.safe_load(f)
            prompt = (data.get("system_prompt") or "").strip()
        except ImportError:
            with open(prompt_path, encoding="utf-8") as f:
                lines = f.read().splitlines()
            prompt_lines = []
            in_prompt = False
            for line in lines:
                if line.strip().startswith("system_prompt:"):
                    in_prompt = True
                    value = line.split("system_prompt:", 1)[1].strip().lstrip("|>").strip()
                    if value:
                        prompt_lines.append(value)
                elif in_prompt:
                    if line == "" or line.startswith("  ") or line.startswith("\t"):
                        prompt_lines.append(line[2:] if line.startswith("  ") else line.lstrip("\t"))
                    else:
                        break
            prompt = "\n".join(prompt_lines).strip()

        if not prompt:
            raise ValueError("system_prompt field is empty")

        logger.info(f"Loaded system prompt for language: {lang_code}")
    except Exception as e:
        logger.error(f"Failed to load system prompt for '{lang_code}': {e}")
        prompt = DEFAULT_FALLBACK_PROMPT

    return inject_runtime_context(prompt)


def is_supported(lang_code: str) -> bool:
    """Return True if the language code is in the supported list."""
    return lang_code.lower() in SUPPORTED_LANGUAGES


def list_supported() -> dict[str, str]:
    """Return the dict of supported language codes and names."""
    return SUPPORTED_LANGUAGES.copy()
