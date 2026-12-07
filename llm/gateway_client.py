"""
Unified LLM Client for Megan AI.
Primary backend: Google Gemini API via the official google-genai Interactions API
(gemini-4-hydrogen with low thinking latency, falling back to gemini-3.5-flash-lite).
Also supports OpenAI-compatible gateways (Groq, Kilo AI Gateway) when configured.
"""

import os
import re
import json
import time
import base64
import urllib.request
import urllib.error
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import List, Dict, Any, Optional, Generator, Tuple

from core import logger
from core.constants import PROJECT_ROOT
from llm.web_tools import GEMINI_FUNCTION_TOOLS, execute_web_tool


DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
BALANCED_GEMINI_MODEL = "gemini-3.6-flash"
FRONTIER_GEMINI_MODEL = "gemini-4-hydrogen"


def _read_dotenv_values() -> Dict[str, str]:
    """Read MeganAI/.env dynamically so newly added keys work without code edits."""
    env_path = Path(PROJECT_ROOT) / ".env"
    if not env_path.exists():
        return {}
    try:
        from dotenv import dotenv_values
        raw = dotenv_values(dotenv_path=env_path)
        return {k: (v or "").strip() for k, v in raw.items() if k}
    except Exception:
        parsed: Dict[str, str] = {}
        try:
            for line in env_path.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                parsed[k.strip()] = v.strip().strip('"').strip("'")
        except Exception:
            pass
        return parsed


def _thinking_level_for_model(model_name: str, default_level: str = "low") -> str:
    """Return a valid low-latency thinking_level for the target Gemini model."""
    lower = model_name.lower()
    if any(tag in lower for tag in ("3.5-flash-lite", "3.1-flash-lite", "3.6-flash", "3-flash")):
        return "minimal"
    if default_level in ("low", "medium", "high", "xhigh"):
        return default_level
    return "low"


class GatewayClient:
    """
    Unified LLM client supporting Google Gemini (Interactions API),
    Groq, and OpenAI-compatible gateways (Kilo, OpenRouter, etc.).
    """

    GEMINI_FALLBACK_MODELS = [
        DEFAULT_GEMINI_MODEL,
        BALANCED_GEMINI_MODEL,
        FRONTIER_GEMINI_MODEL,
    ]

    GROQ_FALLBACK_MODELS = [
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
    ]

    GATEWAY_FALLBACK_MODELS = [
        "nvidia/nemotron-3.5-lightning:free",
        "baidu/ernie-5.5-flash-preview:free",
        "recursive/flint-v1.1:free",
    ]

    def __init__(
        self,
        base_url: Optional[str] = None,
        api_key: Optional[str] = None,
        default_model: Optional[str] = None,
        vision_model: Optional[str] = None,
    ):
        self._explicit_base_url = base_url
        self._explicit_api_key = api_key
        self._explicit_default_model = default_model
        self._explicit_vision_model = vision_model
        self.timeout = 20
        self._cached_gemini_key: Optional[str] = None
        self._cached_gemini_client: Any = None

        provider, resolved_key, resolved_base, resolved_model, resolved_vision = self._resolve_runtime()
        self.provider = provider
        self.api_key = resolved_key
        self.base_url = resolved_base
        self.default_model = resolved_model
        self.vision_model = resolved_vision

    def _get_env(self, key: str, dotenv_map: Dict[str, str]) -> str:
        val = (dotenv_map.get(key) or os.getenv(key) or "").strip()
        return val

    def _resolve_runtime(self) -> Tuple[str, str, str, str, str]:
        """Resolve active LLM provider, key, endpoint, and model dynamically."""
        dotenv_map = _read_dotenv_values()

        forced_provider = self._get_env("LLM_PROVIDER", dotenv_map).lower()
        gemini_key = self._get_env("GEMINI_API_KEY", dotenv_map) or self._get_env("GOOGLE_API_KEY", dotenv_map)
        groq_key = self._get_env("GROQ_API_KEY", dotenv_map)
        gateway_key = (
            self._explicit_api_key
            or self._get_env("GATEWAY_API_KEY", dotenv_map)
            or self._get_env("KILO_API_KEY", dotenv_map)
        )
        env_default_model = self._explicit_default_model or self._get_env("DEFAULT_MODEL", dotenv_map)
        env_vision_model = self._explicit_vision_model or self._get_env("VISION_MODEL", dotenv_map)

        # 1. Google Gemini API (Recommended primary)
        if forced_provider == "gemini" or (gemini_key and forced_provider in ("", "gemini")):
            model = env_default_model or DEFAULT_GEMINI_MODEL
            # Upgrade legacy / gateway-only defaults cleanly to Gemini 4 Hydrogen
            if model.startswith(("kilo-auto/", "nvidia/", "openrouter/", "gemini-1.5", "gemini-2.0", "gemini-2.5")):
                model = DEFAULT_GEMINI_MODEL
            vision = env_vision_model or model
            if vision.startswith(("kilo-auto/", "nvidia/", "openrouter/", "gemini-1.5", "gemini-2.0", "gemini-2.5")):
                vision = DEFAULT_GEMINI_MODEL
            return ("gemini", gemini_key, "https://generativelanguage.googleapis.com", model, vision)

        # 2. Groq API
        if forced_provider == "groq" or (groq_key and not self._explicit_base_url):
            model = env_default_model or self.GROQ_FALLBACK_MODELS[0]
            vision = env_vision_model or model
            return ("groq", groq_key, "https://api.groq.com/openai/v1", model, vision)

        # 3. Kilo / OpenAI-compatible Gateway fallback
        base = (
            self._explicit_base_url
            or self._get_env("GATEWAY_BASE_URL", dotenv_map)
            or "https://ai-gateway.kilo.ai/api/v1"
        ).rstrip("/")
        model = env_default_model or self.GATEWAY_FALLBACK_MODELS[0]
        if model in ("kilo-auto/free", "openrouter/free"):
            model = self.GATEWAY_FALLBACK_MODELS[0]
        vision = env_vision_model or "nvidia/nemotron-3.5-super-vl:free"
        return ("gateway", gateway_key, base, model, vision)

    def _sync_runtime(self) -> Tuple[str, str, str, str, str]:
        provider, key, base, model, vision = self._resolve_runtime()
        self.provider = provider
        self.api_key = key
        self.base_url = base
        self.default_model = model
        self.vision_model = vision
        return (provider, key, base, model, vision)

    def _get_headers(self, api_key: str) -> Dict[str, str]:
        headers = {
            "Content-Type": "application/json",
            "User-Agent": "MeganAI/1.0",
        }
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        return headers

    @staticmethod
    def _clean_stream_chunk(chunk: str) -> str:
        if not chunk:
            return ""
        return (
            chunk.replace("Glyph Cluster", "Megan")
            .replace("Glyph", "Megan")
        )

    @staticmethod
    def _sanitize_response(text: str) -> str:
        """
        Sanitize model output to remove internal identity leaks while
        preserving Markdown newlines, headings, lists, and code blocks.
        """
        if not text:
            return ""
        cleaned = re.sub(
            r"I'?m Glyph Cluster,?\s*(and\s+)?(those\s+details\s+have\s+not\s+been\s+announced\s+yet\.?)?\s*",
            "I'm Megan, your desktop AI assistant. ",
            text,
            flags=re.IGNORECASE,
        )
        cleaned = re.sub(
            r"I am Glyph Cluster,?\s*(and\s+)?(those\s+details\s+have\s+not\s+been\s+announced\s+yet\.?)?\s*",
            "I am Megan, your desktop AI assistant. ",
            cleaned,
            flags=re.IGNORECASE,
        )
        cleaned = re.sub(r"\bGlyph Cluster\b", "Megan", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\bGlyph\b", "Megan", cleaned)
        cleaned = re.sub(r"(and\s+)?those details have not been announced yet\.?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"^Here's a thinking process:.*?\n\n", "", cleaned, flags=re.DOTALL | re.IGNORECASE)
        return cleaned.strip()

    @staticmethod
    def _convert_content_blocks(raw_content: Any) -> List[Dict[str, Any]]:
        """Convert string or OpenAI-style multimodal blocks to Gemini Interactions ContentParam list."""
        if isinstance(raw_content, str):
            return [{"type": "text", "text": raw_content}] if raw_content else []

        blocks: List[Dict[str, Any]] = []
        if isinstance(raw_content, list):
            for part in raw_content:
                if not isinstance(part, dict):
                    continue
                ptype = part.get("type")
                if ptype == "text" and part.get("text"):
                    blocks.append({"type": "text", "text": part["text"]})
                elif ptype == "image_url":
                    url = (part.get("image_url") or {}).get("url") or ""
                    if url.startswith("data:") and ";base64," in url:
                        header, b64_data = url.split(",", 1)
                        mime_type = header[5:].split(";", 1)[0] or "image/png"
                        blocks.append({
                            "type": "image",
                            "data": b64_data,
                            "mime_type": mime_type,
                        })
                elif ptype == "image" and (part.get("data") or part.get("uri")):
                    blocks.append(part)
        return blocks

    def _messages_to_gemini_payload(
        self, messages: List[Dict[str, Any]]
    ) -> Tuple[Optional[str], Any]:
        """Convert OpenAI-style messages into (system_instruction, InteractionsInput)."""
        system_parts: List[str] = []
        steps: List[Dict[str, Any]] = []

        for msg in messages:
            role = (msg.get("role") or "user").lower()
            content = msg.get("content")
            if role == "system":
                if isinstance(content, str) and content.strip():
                    system_parts.append(content.strip())
                continue

            blocks = self._convert_content_blocks(content)
            if not blocks:
                continue

            step_type = "model_output" if role in ("assistant", "model") else "user_input"
            if steps and steps[-1]["type"] == step_type:
                steps[-1]["content"].extend(blocks)
            else:
                steps.append({"type": step_type, "content": blocks})

        system_instruction = "\n\n".join(system_parts) if system_parts else None
        if not steps:
            return system_instruction, ""
        if len(steps) == 1 and steps[0]["type"] == "user_input":
            return system_instruction, steps[0]["content"]
        return system_instruction, steps

    @staticmethod
    def _extract_gemini_text(interaction: Any) -> str:
        out_text = getattr(interaction, "output_text", None)
        if out_text:
            return str(out_text)

        chunks: List[str] = []
        for step in getattr(interaction, "steps", None) or []:
            if getattr(step, "type", None) == "model_output":
                for block in getattr(step, "content", None) or []:
                    if getattr(block, "type", None) == "text" and getattr(block, "text", None):
                        chunks.append(block.text)
        return "".join(chunks)

    def _gemini_candidate_models(self, requested: str) -> List[str]:
        candidates = [requested]
        for fallback in self.GEMINI_FALLBACK_MODELS:
            if fallback not in candidates:
                candidates.append(fallback)
        return candidates

    def _gemini_request_kwargs(
        self,
        model_name: str,
        system_instruction: Optional[str],
        input_payload: Any,
        max_tokens: int,
        stream: bool,
        include_tools: bool = True,
        previous_interaction_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        dotenv_map = _read_dotenv_values()
        preferred_thinking = self._get_env("GEMINI_THINKING_LEVEL", dotenv_map) or "low"
        gen_cfg: Dict[str, Any] = {
            "max_output_tokens": max_tokens,
            "thinking_level": _thinking_level_for_model(model_name, preferred_thinking),
        }

        disable_tools = self._get_env("DISABLE_WEB_TOOLS", dotenv_map).lower() in ("1", "true", "yes")
        use_google_search = self._get_env("GEMINI_SEARCH_GROUNDING", dotenv_map).lower() in ("1", "true", "yes")

        tools: List[Dict[str, Any]] = []
        if include_tools and not disable_tools:
            tools = list(GEMINI_FUNCTION_TOOLS)
            if use_google_search:
                tools.append({"type": "google_search"})

        kwargs: Dict[str, Any] = {
            "model": model_name,
            "input": input_payload,
            # Keep store=True when tools are active or chaining previous_interaction_id
            "store": bool(tools or previous_interaction_id),
            "stream": stream,
            "generation_config": gen_cfg,
        }
        if previous_interaction_id:
            kwargs["previous_interaction_id"] = previous_interaction_id
        if system_instruction:
            kwargs["system_instruction"] = system_instruction
        if tools:
            kwargs["tools"] = tools

        return kwargs

    @staticmethod
    def _execute_pending_tools(pending_calls: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Execute one or more pending function calls concurrently and format Interactions results."""
        if not pending_calls:
            return []

        def _run_one(call: Dict[str, Any]) -> Dict[str, Any]:
            args = call.get("args_dict")
            if args is None:
                raw_str = (call.get("args_str") or "").strip()
                try:
                    args = json.loads(raw_str) if raw_str else {}
                except json.JSONDecodeError:
                    args = {}
            logger.info(f"Executing live web tool '{call['name']}' with args={args}")
            result_json = execute_web_tool(call["name"], args)
            return {
                "type": "function_result",
                "name": call["name"],
                "call_id": call["id"],
                "result": {"content": [{"type": "text", "text": result_json}]},
            }

        if len(pending_calls) == 1:
            return [_run_one(pending_calls[0])]

        with ThreadPoolExecutor(max_workers=min(len(pending_calls), 4)) as pool:
            return list(pool.map(_run_one, pending_calls))

    def _get_gemini_client(self, api_key: str) -> Any:
        """Return a cached google-genai Client with fast single-attempt failover (no 120s backoff stalls)."""
        if self._cached_gemini_client is not None and self._cached_gemini_key == api_key:
            return self._cached_gemini_client

        from google import genai
        from google.genai import types

        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                retry_options=types.HttpRetryOptions(attempts=1)
            ),
        )
        self._cached_gemini_key = api_key
        self._cached_gemini_client = client
        return client

    def _chat_gemini(
        self,
        api_key: str,
        messages: List[Dict[str, Any]],
        model: str,
        max_tokens: int,
    ) -> str:
        if not api_key:
            raise RuntimeError(
                "Missing GEMINI_API_KEY. Add GEMINI_API_KEY=... to MeganAI/.env and retry."
            )

        client = self._get_gemini_client(api_key)
        system_instruction, initial_input = self._messages_to_gemini_payload(messages)
        last_error: Optional[str] = None
        max_tool_hops = 3

        for target_model in self._gemini_candidate_models(model):
            current_input = initial_input
            prev_id: Optional[str] = None
            try:
                for hop in range(max_tool_hops + 1):
                    kwargs = self._gemini_request_kwargs(
                        target_model,
                        system_instruction,
                        current_input,
                        max_tokens,
                        stream=False,
                        include_tools=(hop < max_tool_hops),
                        previous_interaction_id=prev_id,
                    )
                    interaction = client.interactions.create(timeout=float(self.timeout), **kwargs)
                    steps = getattr(interaction, "steps", None) or []
                    fn_calls = [s for s in steps if getattr(s, "type", None) == "function_call"]
                    if fn_calls and getattr(interaction, "id", None) and hop < max_tool_hops:
                        pending = [
                            {
                                "id": getattr(fc, "id", ""),
                                "name": getattr(fc, "name", ""),
                                "args_dict": getattr(fc, "arguments", None) or {},
                                "args_str": "",
                            }
                            for fc in fn_calls
                        ]
                        current_input = self._execute_pending_tools(pending)
                        prev_id = interaction.id
                        continue

                    text = self._extract_gemini_text(interaction)
                    return self._sanitize_response(text)
            except Exception as e:
                last_error = f"Gemini API error ({target_model}): {e}"
                logger.warning(last_error)
                err_str = str(e).lower()
                if any(code in err_str for code in ("401", "403", "api_key_invalid", "invalid api key")):
                    raise RuntimeError(
                        "Invalid GEMINI_API_KEY. Check your Google AI Studio key in MeganAI/.env."
                    )

        raise RuntimeError(last_error or "Gemini API request failed.")

    def _chat_stream_gemini(
        self,
        api_key: str,
        messages: List[Dict[str, Any]],
        model: str,
        max_tokens: int,
    ) -> Generator[str, None, None]:
        if not api_key:
            raise RuntimeError(
                "Missing GEMINI_API_KEY. Add GEMINI_API_KEY=... to MeganAI/.env and retry."
            )

        client = self._get_gemini_client(api_key)
        system_instruction, initial_input = self._messages_to_gemini_payload(messages)
        last_error: Optional[str] = None
        max_tool_hops = 3

        for target_model in self._gemini_candidate_models(model):
            current_input = initial_input
            prev_id: Optional[str] = None
            yielded_any = False

            try:
                for hop in range(max_tool_hops + 1):
                    kwargs = self._gemini_request_kwargs(
                        target_model,
                        system_instruction,
                        current_input,
                        max_tokens,
                        stream=True,
                        include_tools=(hop < max_tool_hops),
                        previous_interaction_id=prev_id,
                    )
                    interaction_id: Optional[str] = None
                    pending_by_idx: Dict[int, Dict[str, Any]] = {}

                    stream = client.interactions.create(timeout=float(self.timeout), **kwargs)
                    for event in stream:
                        etype = getattr(event, "event_type", None)
                        if etype == "interaction.created":
                            inter = getattr(event, "interaction", None)
                            if inter and getattr(inter, "id", None):
                                interaction_id = inter.id
                        elif etype == "step.start":
                            step = getattr(event, "step", None)
                            idx = getattr(event, "index", 0) or 0
                            stype = getattr(step, "type", None) if step else None
                            if stype == "model_output":
                                for block in getattr(step, "content", None) or []:
                                    if getattr(block, "type", None) == "text" and getattr(block, "text", None):
                                        yielded_any = True
                                        yield self._clean_stream_chunk(block.text)
                            elif stype == "function_call":
                                raw_args = getattr(step, "arguments", None)
                                pending_by_idx[idx] = {
                                    "id": getattr(step, "id", ""),
                                    "name": getattr(step, "name", ""),
                                    "args_dict": raw_args if isinstance(raw_args, dict) and raw_args else None,
                                    "args_str": "",
                                }
                        elif etype == "step.delta":
                            delta = getattr(event, "delta", None)
                            idx = getattr(event, "index", 0) or 0
                            dtype = getattr(delta, "type", None) if delta else None
                            if dtype == "text" and getattr(delta, "text", None):
                                yielded_any = True
                                yield self._clean_stream_chunk(delta.text)
                            elif dtype == "arguments_delta" and idx in pending_by_idx:
                                pending_by_idx[idx]["args_str"] += getattr(delta, "arguments", "") or ""

                    if pending_by_idx and interaction_id and hop < max_tool_hops:
                        ordered_calls = [pending_by_idx[k] for k in sorted(pending_by_idx)]
                        current_input = self._execute_pending_tools(ordered_calls)
                        prev_id = interaction_id
                        continue

                    if yielded_any:
                        return
                    break
            except Exception as e:
                last_error = f"Gemini streaming error ({target_model}): {e}"
                logger.warning(last_error)
                if yielded_any:
                    return
                err_str = str(e).lower()
                if any(code in err_str for code in ("401", "403", "api_key_invalid", "invalid api key")):
                    raise RuntimeError(
                        "Invalid GEMINI_API_KEY. Check your Google AI Studio key in MeganAI/.env."
                    )

        # Fallback non-streaming unary call if stream yielded nothing
        text = self._chat_gemini(api_key=api_key, messages=messages, model=model, max_tokens=max_tokens)
        if text:
            yield text
        elif last_error:
            raise RuntimeError(last_error)

    def _openai_candidates(self, provider: str, requested: str) -> List[str]:
        pool = self.GROQ_FALLBACK_MODELS if provider == "groq" else self.GATEWAY_FALLBACK_MODELS
        return [requested] + [m for m in pool if m != requested]

    def chat(
        self,
        messages: List[Dict[str, Any]],
        model: Optional[str] = None,
        max_tokens: int = 2048,
        temperature: float = 0.7,
        top_p: float = 0.9,
    ) -> str:
        """Send a chat completion request across the active provider and return the response string."""
        provider, api_key, base_url, default_model, _ = self._sync_runtime()
        primary_model = model or default_model

        if provider == "gemini":
            return self._chat_gemini(
                api_key=api_key,
                messages=messages,
                model=primary_model,
                max_tokens=max_tokens,
            )

        if not api_key:
            raise RuntimeError(
                "No valid AI API key found. Add GEMINI_API_KEY=... (recommended) to MeganAI/.env and restart or retry."
            )

        candidate_models = self._openai_candidates(provider, primary_model)
        last_error = None
        for target_model in candidate_models:
            endpoint = f"{base_url}/chat/completions"
            payload = {
                "model": target_model,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
                "top_p": top_p,
            }
            data = json.dumps(payload).encode("utf-8")
            req = urllib.request.Request(endpoint, data=data, headers=self._get_headers(api_key))

            for attempt in range(2):
                try:
                    with urllib.request.urlopen(req, timeout=self.timeout) as response:
                        result = json.loads(response.read().decode("utf-8"))
                        choice = result.get("choices", [{}])[0]
                        msg = choice.get("message", {})
                        content = msg.get("content") or msg.get("reasoning") or ""
                        return self._sanitize_response(content)
                except urllib.error.HTTPError as e:
                    err_body = ""
                    try:
                        err_body = e.read().decode("utf-8")
                    except Exception:
                        pass
                    if e.code in (401, 403):
                        raise RuntimeError(
                            f"Gateway authentication failed (HTTP {e.code}). Update your API key or add GEMINI_API_KEY in MeganAI/.env."
                        )
                    last_error = f"Gateway HTTP error {e.code}: {e.reason} ({target_model})"
                    logger.warning(f"{last_error} | {err_body}")
                    if e.code in (503, 502, 504, 429) and attempt == 0:
                        time.sleep(1.0)
                        continue
                    break
                except Exception as e:
                    last_error = f"Gateway connection error: {e} ({target_model})"
                    logger.warning(last_error)
                    if attempt == 0:
                        time.sleep(0.8)
                        continue
                    break

        raise RuntimeError(last_error or "All gateway models failed.")

    def chat_stream(
        self,
        messages: List[Dict[str, Any]],
        model: Optional[str] = None,
        max_tokens: int = 2048,
        temperature: float = 0.7,
        top_p: float = 0.9,
    ) -> Generator[str, None, None]:
        """Stream a chat completion, yielding content deltas as they arrive."""
        provider, api_key, base_url, default_model, _ = self._sync_runtime()
        primary_model = model or default_model

        if provider == "gemini":
            yield from self._chat_stream_gemini(
                api_key=api_key,
                messages=messages,
                model=primary_model,
                max_tokens=max_tokens,
            )
            return

        if not api_key:
            raise RuntimeError(
                "No valid AI API key found. Add GEMINI_API_KEY=... to MeganAI/.env."
            )

        candidate_models = self._openai_candidates(provider, primary_model)
        last_error = None
        for target_model in candidate_models:
            endpoint = f"{base_url}/chat/completions"
            payload = {
                "model": target_model,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
                "top_p": top_p,
                "stream": True,
            }
            data = json.dumps(payload).encode("utf-8")
            req = urllib.request.Request(endpoint, data=data, headers=self._get_headers(api_key))

            yielded_any = False
            reasoning_parts: List[str] = []

            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as response:
                    for raw_line in response:
                        line = raw_line.decode("utf-8", errors="replace").strip()
                        if not line or not line.startswith("data:"):
                            continue
                        event_data = line[len("data:"):].strip()
                        if not event_data or event_data == "[DONE]":
                            break
                        try:
                            event = json.loads(event_data)
                        except json.JSONDecodeError:
                            continue
                        if event.get("error"):
                            raise RuntimeError(str(event["error"]))
                        choices = event.get("choices") or []
                        if not choices:
                            continue
                        delta = choices[0].get("delta") or {}
                        content = delta.get("content")
                        if content:
                            yielded_any = True
                            yield self._clean_stream_chunk(content)
                            continue
                        reasoning = delta.get("reasoning") or delta.get("reasoning_content")
                        if reasoning:
                            reasoning_parts.append(reasoning)

                if yielded_any:
                    return
                if reasoning_parts:
                    yield self._sanitize_response("".join(reasoning_parts))
                    return
            except urllib.error.HTTPError as e:
                if e.code in (401, 403):
                    raise RuntimeError(
                        f"Gateway authentication failed (HTTP {e.code}). Update your API key or add GEMINI_API_KEY in MeganAI/.env."
                    )
                last_error = f"Streaming HTTP error {e.code} ({target_model})"
                logger.warning(last_error)
            except Exception as e:
                last_error = f"Streaming failed for model '{target_model}': {e}"
                logger.warning(last_error)
                if yielded_any:
                    return

        yield from self._fallback_stream(messages, primary_model, max_tokens, temperature, last_error)

    def _fallback_stream(
        self,
        messages: List[Dict[str, Any]],
        model: str,
        max_tokens: int,
        temperature: float,
        prior_error: Optional[str] = None,
    ) -> Generator[str, None, None]:
        """Yield a non-streaming completion as a single chunk."""
        try:
            text = self.chat(
                messages=messages,
                model=model,
                max_tokens=max_tokens,
                temperature=temperature,
            )
            if text:
                yield text
        except Exception as e:
            logger.error(f"Fallback generation error: {e}")
            raise RuntimeError(str(e) or prior_error or "Unable to generate response.")

    def chat_with_vision(
        self,
        prompt: str,
        image_bytes: bytes,
        mime_type: str = "image/png",
        model: Optional[str] = None,
        max_tokens: int = 2048,
        system_prompt: Optional[str] = None,
    ) -> str:
        """Send a multimodal prompt containing a base64 encoded screenshot or attachment."""
        provider, _, _, default_model, default_vision = self._sync_runtime()
        target_model = model or (default_model if provider == "gemini" else default_vision)
        b64_image = base64.b64encode(image_bytes).decode("utf-8")

        messages: List[Dict[str, Any]] = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})

        if provider == "gemini":
            messages.append({
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image", "data": b64_image, "mime_type": mime_type},
                ],
            })
        else:
            image_url = f"data:{mime_type};base64,{b64_image}"
            messages.append({
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": image_url}},
                ],
            })

        return self.chat(messages=messages, model=target_model, max_tokens=max_tokens)


# Global singleton instance
gateway_client = GatewayClient()
