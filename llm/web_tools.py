"""
Live Web Knowledge Tools for Megan AI.
Provides zero-key real-time web search (Google News RSS, Wikipedia structured search/parse,
DuckDuckGo Instant Answers), webpage text extraction, and live weather lookup (Open-Meteo).
"""

import html
import json
import re
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Optional

from core import logger

_USER_AGENT = "MeganAI/1.0 (https://localhost; desktop-assistant)"
_BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"

_WMO_WEATHER_CODES = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with hail",
    99: "Severe thunderstorm with hail",
}

GEMINI_FUNCTION_TOOLS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "name": "web_search",
        "description": (
            "Search the live internet for recent news, sports/UFC results, events, dates, facts, "
            "releases, prices, or any topic requiring up-to-date world knowledge. "
            "If an initial search returns an event or topic name without full details, call web_search "
            "again with the specific event/entity title (or fetch_webpage on a returned URL)."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Concise search query keywords (e.g. 'UFC December 5 2026 Adesanya Kopylov results').",
                }
            },
            "required": ["query"],
        },
    },
    {
        "type": "function",
        "name": "fetch_webpage",
        "description": "Fetch and extract readable text and table rows from a specific public HTTPS webpage URL.",
        "parameters": {
            "type": "object",
            "properties": {
                "url": {
                    "type": "string",
                    "description": "Full https:// URL to read.",
                }
            },
            "required": ["url"],
        },
    },
    {
        "type": "function",
        "name": "get_weather",
        "description": "Get live current weather conditions and a 3-day forecast for any city or location.",
        "parameters": {
            "type": "object",
            "properties": {
                "location": {
                    "type": "string",
                    "description": "City name or region (e.g. 'Mumbai', 'London', 'New York').",
                }
            },
            "required": ["location"],
        },
    },
]


def _clean_html_to_text(raw_html: str, max_chars: int = 4500) -> str:
    """Convert HTML into clean line-oriented text while preserving table columns."""
    if not raw_html:
        return ""
    text = re.sub(r"(?is)<(script|style|noscript|svg|nav|footer)[^>]*>.*?</\1>", " ", raw_html)
    text = re.sub(r"(?i)<t[dh][^>]*>", " | ", text)
    text = re.sub(r"(?i)</tr>", "\n", text)
    text = re.sub(r"(?i)<(br|p|div|li|h[1-6]|tr)[^>]*>", "\n", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    lines = [re.sub(r"[ \t]+", " ", ln).strip(" |") for ln in text.splitlines()]
    compact = "\n".join(ln for ln in lines if ln)
    return compact[:max_chars]


def _http_get(url: str, timeout: float = 5.0, ua: str = _USER_AGENT) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": ua})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def _search_google_news(query: str, limit: int = 8) -> List[Dict[str, str]]:
    """Fetch fresh news headlines and summaries from Google News RSS."""
    url = "https://news.google.com/rss/search?" + urllib.parse.urlencode(
        {"q": query, "hl": "en-US", "gl": "US", "ceid": "US:en"}
    )
    try:
        xml_bytes = _http_get(url, timeout=5.0, ua=_BROWSER_UA)
        root = ET.fromstring(xml_bytes)
        items: List[Dict[str, str]] = []
        for item in root.findall("./channel/item")[:limit]:
            title = html.unescape(item.findtext("title") or "").strip()
            pub_date = (item.findtext("pubDate") or "").strip()
            link = (item.findtext("link") or "").strip()
            raw_desc = html.unescape(item.findtext("description") or "")
            summary = _clean_html_to_text(raw_desc, max_chars=400).replace("\n", " | ")
            if title:
                items.append({
                    "title": title,
                    "published": pub_date,
                    "summary": summary,
                    "url": link,
                })
        return items
    except Exception as e:
        logger.debug(f"Google News RSS lookup failed: {e}")
        return []


def _fetch_wikipedia_page(title: str, max_chars: int = 3600) -> str:
    """Fetch Wikipedia page content preserving fight/sports/stats tables via action=parse."""
    url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(
        {"action": "parse", "page": title, "prop": "text", "format": "json", "redirects": "1"}
    )
    try:
        data = json.loads(_http_get(url, timeout=5.0).decode("utf-8"))
        raw_html = (data.get("parse") or {}).get("text", {}).get("*") or ""
        if not raw_html:
            return ""
        cleaned = _clean_html_to_text(raw_html, max_chars=max_chars + 1500)
        # Drop citation CSS / edit link noise lines
        kept_lines: List[str] = []
        for ln in cleaned.splitlines():
            if ln.startswith(("@media", ".mw-parser-output", "^ ", "Jump up")):
                continue
            ln = re.sub(r"\[\s*edit\s*\|\s*edit source\s*\]", "", ln, flags=re.I).strip()
            ln = re.sub(r"\[\s*\d+\s*\]", "", ln)
            if ln:
                kept_lines.append(ln)
        return "\n".join(kept_lines)[:max_chars]
    except Exception as e:
        logger.debug(f"Wikipedia parse failed for '{title}': {e}")
        return ""


def _search_wikipedia(query: str, limit: int = 3) -> Dict[str, Any]:
    """Search Wikipedia and retrieve structured content from the top matching article."""
    url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(
        {"action": "query", "list": "search", "srsearch": query, "format": "json", "srlimit": limit}
    )
    try:
        data = json.loads(_http_get(url, timeout=5.0).decode("utf-8"))
        hits = (data.get("query") or {}).get("search") or []
        results: List[Dict[str, str]] = []
        top_content = ""
        for idx, hit in enumerate(hits):
            title = hit.get("title") or ""
            snippet = _clean_html_to_text(hit.get("snippet") or "", max_chars=300)
            page_url = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"))
            results.append({"title": title, "snippet": snippet, "url": page_url})
            if idx == 0 and title:
                top_content = _fetch_wikipedia_page(title)
        return {"hits": results, "top_article_content": top_content}
    except Exception as e:
        logger.debug(f"Wikipedia search failed: {e}")
        return {"hits": [], "top_article_content": ""}


def _search_ddg_instant(query: str) -> Dict[str, str]:
    """Fetch quick entity abstract from DuckDuckGo Instant Answer JSON API."""
    url = "https://api.duckduckgo.com/?" + urllib.parse.urlencode(
        {"q": query, "format": "json", "no_html": "1", "skip_disambig": "1"}
    )
    try:
        data = json.loads(_http_get(url, timeout=4.0).decode("utf-8"))
        abstract = (data.get("AbstractText") or data.get("Answer") or "").strip()
        abs_url = (data.get("AbstractURL") or "").strip()
        heading = (data.get("Heading") or "").strip()
        if abstract:
            return {"heading": heading, "summary": abstract[:800], "url": abs_url}
        return {}
    except Exception:
        return {}


def web_search(query: str) -> Dict[str, Any]:
    """Run live web search across News RSS, Wikipedia (including tables), and DuckDuckGo IA."""
    clean_query = (query or "").strip()
    if not clean_query:
        return {"error": "Empty search query."}

    with ThreadPoolExecutor(max_workers=3) as pool:
        fut_news = pool.submit(_search_google_news, clean_query)
        fut_wiki = pool.submit(_search_wikipedia, clean_query)
        fut_ddg = pool.submit(_search_ddg_instant, clean_query)

        news_items = fut_news.result()
        wiki_data = fut_wiki.result()
        ddg_data = fut_ddg.result()

    # If Wikipedia had no match on a date-heavy query, try refining using the top news headline
    if not wiki_data.get("hits") and news_items:
        top_title = news_items[0]["title"].rsplit(" - ", 1)[0]
        refined_terms = re.sub(r"[^A-Za-z0-9\s:-]", " ", top_title)
        refined_query = " ".join(refined_terms.split()[:6])
        if refined_query and refined_query.lower() != clean_query.lower():
            wiki_data = _search_wikipedia(refined_query, limit=2)

    return {
        "query": clean_query,
        "news_results": news_items,
        "wikipedia_hits": wiki_data.get("hits", []),
        "wikipedia_top_page_extract": wiki_data.get("top_article_content", ""),
        "instant_answer": ddg_data,
    }


def fetch_webpage(url: str) -> Dict[str, Any]:
    """Fetch readable content from a public HTTPS webpage."""
    target = (url or "").strip()
    if not target.startswith(("http://", "https://")):
        return {"error": "URL must start with http:// or https://"}

    # Route Wikipedia article URLs through MediaWiki parse API for ultra-clean table/text output
    wiki_match = re.match(r"https?://en\.wikipedia\.org/wiki/([^#?]+)", target)
    if wiki_match:
        title = urllib.parse.unquote(wiki_match.group(1)).replace("_", " ")
        extract = _fetch_wikipedia_page(title, max_chars=5000)
        if extract:
            return {"url": target, "title": title, "content": extract}

    try:
        raw_bytes = _http_get(target, timeout=7.0, ua=_BROWSER_UA)
        raw_html = raw_bytes.decode("utf-8", errors="replace")
        if any(gate in raw_html.lower() for gate in ("cf-turnstile", "verify you are human", "g-recaptcha")):
            return {"url": target, "error": "Page is gated by anti-bot verification and cannot be read automatically."}
        title_match = re.search(r"(?is)<title[^>]*>(.*?)</title>", raw_html)
        title = html.unescape(title_match.group(1)).strip() if title_match else ""
        text = _clean_html_to_text(raw_html, max_chars=5000)
        return {"url": target, "title": title, "content": text}
    except urllib.error.HTTPError as e:
        return {"url": target, "error": f"HTTP {e.code}: {e.reason}"}
    except Exception as e:
        return {"url": target, "error": str(e)}


def get_weather(location: str) -> Dict[str, Any]:
    """Look up current weather and 3-day forecast using Open-Meteo."""
    loc = (location or "").strip()
    if not loc:
        return {"error": "Location cannot be empty."}
    try:
        geo_url = "https://geocoding-api.open-meteo.com/v1/search?" + urllib.parse.urlencode(
            {"name": loc, "count": 1, "language": "en", "format": "json"}
        )
        geo = json.loads(_http_get(geo_url, timeout=5.0).decode("utf-8"))
        places = geo.get("results") or []
        if not places:
            return {"error": f"Location '{loc}' not found."}

        place = places[0]
        fc_url = "https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode({
            "latitude": place["latitude"],
            "longitude": place["longitude"],
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
            "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
            "forecast_days": 3,
            "timezone": "auto",
        })
        fc = json.loads(_http_get(fc_url, timeout=5.0).decode("utf-8"))
        cur = fc.get("current", {})
        daily = fc.get("daily", {})

        forecast_days = []
        dates = daily.get("time") or []
        for i, d in enumerate(dates):
            code = (daily.get("weather_code") or [None])[i]
            forecast_days.append({
                "date": d,
                "condition": _WMO_WEATHER_CODES.get(code, f"Code {code}"),
                "temp_max_c": (daily.get("temperature_2m_max") or [None])[i],
                "temp_min_c": (daily.get("temperature_2m_min") or [None])[i],
                "precip_prob_pct": (daily.get("precipitation_probability_max") or [None])[i],
            })

        return {
            "location": f"{place.get('name')}, {place.get('country')}",
            "timezone": fc.get("timezone"),
            "current": {
                "temperature_c": cur.get("temperature_2m"),
                "feels_like_c": cur.get("apparent_temperature"),
                "humidity_pct": cur.get("relative_humidity_2m"),
                "wind_kmh": cur.get("wind_speed_10m"),
                "condition": _WMO_WEATHER_CODES.get(cur.get("weather_code"), "Unknown"),
            },
            "forecast": forecast_days,
        }
    except Exception as e:
        return {"error": str(e)}


def execute_web_tool(name: str, arguments: Dict[str, Any]) -> str:
    """Dispatch a Gemini function tool call and return serialized JSON."""
    try:
        if name == "web_search":
            res = web_search(arguments.get("query", ""))
        elif name == "fetch_webpage":
            res = fetch_webpage(arguments.get("url", ""))
        elif name == "get_weather":
            res = get_weather(arguments.get("location", ""))
        else:
            res = {"error": f"Unknown tool: {name}"}
    except Exception as e:
        res = {"error": str(e)}
    return json.dumps(res, ensure_ascii=False)
