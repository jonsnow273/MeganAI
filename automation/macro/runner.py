"""
Replay engine for Megan Autonomous Workflow Macros.
Executes multi-category sequence steps (apps, web, files, keyboard/mouse input,
clipboard, safe shell commands, AI prompts, and delays) with output chaining.
"""

import json
import sys
import time
import subprocess
from datetime import datetime
from typing import Dict, Any, List, Optional, Callable

from core import logger
from automation.action_handler import ActionHandler
from automation.macro.models import Macro, MacroStep
from automation.macro.input_simulator import InputSimulator

# Safe read/dev shell command prefixes allowed in workflow automation
SAFE_COMMAND_PREFIXES = [
    "python",
    "git",
    "npm",
    "pytest",
    "node",
    "dir",
    "echo",
    "curl",
    "pip",
    "uv",
    "ls",
    "where",
    "findstr",
]


class MacroRunner:
    """Executes a workflow macro step-by-step with safety enforcement and {prev_output} chaining."""

    def __init__(self, action_handler: Optional[ActionHandler] = None):
        # Never block FastAPI API threads on CLI stdin prompts
        self.action_handler = action_handler or ActionHandler(require_confirmation=False)
        self.input_sim = InputSimulator()

    def run(
        self,
        macro: Macro,
        dry_run: bool = False,
        on_step_callback: Optional[Callable[[int, MacroStep, Dict[str, Any]], None]] = None,
    ) -> Dict[str, Any]:
        """Execute a macro sequence step by step."""
        start_time = time.time()
        step_results: List[Dict[str, Any]] = []
        overall_success = True
        last_output = ""

        logger.info(
            f"Starting execution of macro '{macro.name}' ({len(macro.steps)} steps, dry_run={dry_run})"
        )

        for idx, step in enumerate(macro.steps):
            if not dry_run and step.delay_before > 0:
                time.sleep(step.delay_before)

            step_res = self._execute_step(step, dry_run=dry_run, prev_output=last_output)
            step_results.append(step_res)

            out_val = step_res.get("output")
            if isinstance(out_val, str) and out_val.strip():
                last_output = out_val.strip()
            elif step_res.get("message"):
                last_output = str(step_res["message"])

            if on_step_callback:
                try:
                    on_step_callback(idx, step, step_res)
                except Exception:
                    pass

            if not step_res.get("success", False):
                overall_success = False
                logger.warning(
                    f"Step {idx + 1} failed: {step_res.get('message')}. Aborting macro."
                )
                break

        duration = round(time.time() - start_time, 2)

        if not dry_run and overall_success:
            macro.last_run = datetime.now().isoformat()
            macro.run_count += 1

        return {
            "success": overall_success,
            "macro_id": macro.id,
            "macro_name": macro.name,
            "steps_total": len(macro.steps),
            "steps_executed": len(step_results),
            "duration_seconds": duration,
            "dry_run": dry_run,
            "step_results": step_results,
        }

    @staticmethod
    def _interpolate_params(params: Dict[str, Any], prev_output: str) -> Dict[str, Any]:
        if not prev_output:
            return params
        resolved: Dict[str, Any] = {}
        for k, v in params.items():
            resolved[k] = v.replace("{prev_output}", prev_output) if isinstance(v, str) else v
        return resolved

    def _execute_step(
        self,
        step: MacroStep,
        dry_run: bool = False,
        prev_output: str = "",
    ) -> Dict[str, Any]:
        """Route and execute a single macro step."""
        action_type = step.action_type.lower().strip()
        params = self._interpolate_params(step.params or {}, prev_output)

        if dry_run:
            return {
                "step_id": step.step_id,
                "action_type": action_type,
                "success": True,
                "message": f"Simulated {action_type} ({step.description or 'No desc'})",
                "simulated": True,
            }

        try:
            if action_type == "app_launch":
                app_name = params.get("app_name") or params.get("app")
                if not app_name:
                    return {"step_id": step.step_id, "action_type": action_type, "success": False, "message": "Missing 'app_name' parameter"}
                res = self.action_handler.execute("application_control", "open_app", app_name=app_name)
                return {"step_id": step.step_id, "action_type": action_type, **res}

            elif action_type == "close_app":
                app_name = params.get("app_name") or params.get("app")
                if not app_name:
                    return {"step_id": step.step_id, "action_type": action_type, "success": False, "message": "Missing 'app_name' parameter"}
                res = self.action_handler.execute("application_control", "close_app", app_name=app_name)
                return {"step_id": step.step_id, "action_type": action_type, **res}

            elif action_type == "open_url":
                url = params.get("url")
                if not url:
                    return {"step_id": step.step_id, "action_type": action_type, "success": False, "message": "Missing 'url' parameter"}
                res = self.action_handler.execute("web_actions", "open_url", url=url)
                return {"step_id": step.step_id, "action_type": action_type, **res}

            elif action_type == "web_search":
                query = params.get("query") or params.get("q")
                if not query:
                    return {"step_id": step.step_id, "action_type": action_type, "success": False, "message": "Missing 'query' parameter"}
                res = self.action_handler.execute("web_actions", "search_web", query=query)
                return {"step_id": step.step_id, "action_type": action_type, **res}

            elif action_type == "file_op":
                sub_action = str(params.get("action", "open")).lower().strip()
                path = params.get("path", "")
                res = self.action_handler.execute(
                    "file_operations",
                    sub_action,
                    path=path,
                    content=params.get("content", ""),
                    pattern=params.get("pattern", "*"),
                )
                output_text = ""
                if res.get("data") is not None:
                    data = res["data"]
                    output_text = data if isinstance(data, str) else json.dumps(data, indent=2)[:1500]
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": res.get("success", False),
                    "message": res.get("message", ""),
                    "output": output_text or None,
                }

            elif action_type == "hotkey":
                combo = params.get("combo") or params.get("keys")
                if not combo:
                    return {"step_id": step.step_id, "action_type": action_type, "success": False, "message": "Missing 'combo' parameter"}
                success = self.input_sim.send_hotkey(str(combo))
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": success,
                    "message": f"Sent hotkey '{combo}'" if success else f"Failed to send hotkey '{combo}'",
                }

            elif action_type == "type_text":
                text = params.get("text", "")
                success = self.input_sim.type_text(str(text))
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": success,
                    "message": f"Typed text ({len(text)} chars)" if success else "Failed to type text",
                }

            elif action_type == "click":
                x = params.get("x")
                y = params.get("y")
                btn = params.get("button", "left")
                x_val = int(x) if x is not None and str(x).strip() != "" else None
                y_val = int(y) if y is not None and str(y).strip() != "" else None
                success = self.input_sim.click(x=x_val, y=y_val, button=str(btn))
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": success,
                    "message": f"Clicked {btn} at ({x_val}, {y_val})" if success else "Failed to click",
                }

            elif action_type == "clipboard_set":
                text = str(params.get("text", ""))
                ok, msg = self._set_clipboard(text)
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": ok,
                    "message": msg,
                }

            elif action_type == "ai_prompt":
                prompt = str(params.get("prompt") or params.get("text") or "").strip()
                if not prompt:
                    return {"step_id": step.step_id, "action_type": action_type, "success": False, "message": "Missing 'prompt' parameter"}
                from llm.gateway_client import gateway_client
                answer = gateway_client.chat(
                    messages=[
                        {"role": "system", "content": "You are Megan executing an automated workflow step. Respond concisely and directly without emojis."},
                        {"role": "user", "content": prompt},
                    ],
                    max_tokens=1024,
                )
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": True,
                    "message": "AI step completed",
                    "output": answer,
                }

            elif action_type == "delay":
                seconds = float(params.get("seconds", 1.0))
                time.sleep(max(0.0, seconds))
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": True,
                    "message": f"Waited {seconds}s",
                }

            elif action_type == "shell_command":
                cmd = str(params.get("command", ""))
                if not self._is_safe_command(cmd):
                    return {
                        "step_id": step.step_id,
                        "action_type": action_type,
                        "success": False,
                        "message": f"Command '{cmd}' not allowed by safe command whitelist",
                    }
                try:
                    proc = subprocess.run(
                        cmd,
                        shell=True,
                        capture_output=True,
                        text=True,
                        timeout=30,
                    )
                    out_text = (proc.stdout or proc.stderr or "").strip()
                    return {
                        "step_id": step.step_id,
                        "action_type": action_type,
                        "success": proc.returncode == 0,
                        "message": out_text[:200] if out_text else f"Exit code {proc.returncode}",
                        "output": out_text[:2000] if out_text else None,
                        "returncode": proc.returncode,
                    }
                except Exception as e:
                    return {
                        "step_id": step.step_id,
                        "action_type": action_type,
                        "success": False,
                        "message": f"Command execution error: {e}",
                    }

            else:
                return {
                    "step_id": step.step_id,
                    "action_type": action_type,
                    "success": False,
                    "message": f"Unknown action type: {action_type}",
                }

        except Exception as e:
            logger.error(f"Error executing step {step.step_id}: {e}")
            return {
                "step_id": step.step_id,
                "action_type": action_type,
                "success": False,
                "message": str(e),
            }

    @staticmethod
    def _set_clipboard(text: str) -> tuple[bool, str]:
        """Copy text to the OS clipboard cleanly."""
        try:
            if sys.platform == "win32":
                subprocess.run(
                    ["powershell", "-NoProfile", "-Command", "Set-Clipboard -Value ([Console]::In.ReadToEnd())"],
                    input=text,
                    text=True,
                    check=True,
                    timeout=5,
                )
                return True, f"Copied {len(text)} chars to clipboard"
            elif sys.platform == "darwin":
                subprocess.run(["pbcopy"], input=text, text=True, check=True, timeout=5)
                return True, f"Copied {len(text)} chars to clipboard"
            else:
                subprocess.run(["xclip", "-selection", "clipboard"], input=text, text=True, check=True, timeout=5)
                return True, f"Copied {len(text)} chars to clipboard"
        except Exception as e:
            return False, f"Clipboard copy failed: {e}"

    def _is_safe_command(self, cmd: str) -> bool:
        """Check if shell command starts with an allowed safe prefix."""
        cmd_clean = cmd.strip().lower()
        if not cmd_clean:
            return False
        for bad in [";", "&&", "||", "rmdir /s", "del /f", "format ", "shutdown", "rm -rf"]:
            if bad in cmd_clean:
                return False
        first_token = cmd_clean.split()[0] if cmd_clean.split() else ""
        return any(first_token == p or first_token.startswith(f"{p}.") for p in SAFE_COMMAND_PREFIXES)
