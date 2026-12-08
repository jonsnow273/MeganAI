"""
OCR text extraction module for Megan Digital Memory.
Prefers Tesseract OCR when installed and automatically falls back to
Windows built-in WinRT OCR (Windows.Media.Ocr.OcrEngine) via a persistent
worker on Windows so screen text is indexed locally with zero extra setup.
"""

import base64
import json
import os
import subprocess
import sys
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional
from PIL import Image

from core import logger

WINDOWS_TESSERACT_PATHS = [
    Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe"),
    Path(r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe"),
    Path(os.path.expanduser(r"~\AppData\Local\Programs\Tesseract-OCR\tesseract.exe")),
]

_WINRT_WORKER_PS = r"""
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function AwaitWinRt($WinRtTask, $ResultType) {
    $netTask = $asTaskGeneric.MakeGenericMethod($ResultType).Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if (-not $engine) {
    [Console]::Out.WriteLine('{"ready":false}')
    [Console]::Out.Flush()
    exit 1
}

[Console]::Out.WriteLine('{"ready":true}')
[Console]::Out.Flush()

while ($null -ne ($line = [Console]::In.ReadLine())) {
    if (-not $line) { continue }
    try {
        $req = $line | ConvertFrom-Json
        $imgPath = [string]$req.path
        $file = AwaitWinRt ([Windows.Storage.StorageFile]::GetFileFromPathAsync($imgPath)) ([Windows.Storage.StorageFile])
        $stream = AwaitWinRt ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
        try {
            $decoder = AwaitWinRt ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
            $bitmap = AwaitWinRt ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
            $res = AwaitWinRt ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
            $ocrLines = @()
            foreach ($ocrLine in $res.Lines) {
                $t = ($ocrLine.Text).Trim()
                if ($t) { $ocrLines += $t }
            }
            $payload = @{
                ok = $true
                lines = $ocrLines
                text = ($ocrLines -join ' ')
            } | ConvertTo-Json -Compress
            [Console]::Out.WriteLine($payload)
        } finally {
            $stream.Dispose()
        }
    } catch {
        $errPayload = @{
            ok = $false
            lines = @()
            text = ""
            error = $_.Exception.Message
        } | ConvertTo-Json -Compress
        [Console]::Out.WriteLine($errPayload)
    }
    [Console]::Out.Flush()
}
"""


class _WindowsNativeOcrWorker:
    """Persistent PowerShell WinRT worker avoiding cold-start CLR overhead per screenshot."""

    def __init__(self):
        self._lock = threading.Lock()
        self._proc: Optional[subprocess.Popen] = None
        self._disabled = False

    def _ensure_started(self) -> bool:
        if self._disabled:
            return False
        if self._proc is not None and self._proc.poll() is None:
            return True

        try:
            encoded = base64.b64encode(_WINRT_WORKER_PS.encode("utf-16le")).decode("ascii")
            creation_flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            self._proc = subprocess.Popen(
                ["powershell", "-NoProfile", "-NonInteractive", "-NoLogo", "-EncodedCommand", encoded],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                encoding="utf-8",
                errors="replace",
                bufsize=1,
                creationflags=creation_flags,
            )
            banner = self._proc.stdout.readline().strip() if self._proc.stdout else ""
            if not banner:
                self._stop_proc()
                self._disabled = True
                return False
            meta = json.loads(banner)
            if not meta.get("ready"):
                self._stop_proc()
                self._disabled = True
                return False
            return True
        except Exception as e:
            logger.warning(f"Windows native OCR worker unavailable: {e}")
            self._stop_proc()
            self._disabled = True
            return False

    def _stop_proc(self):
        if self._proc is not None:
            try:
                self._proc.kill()
            except Exception:
                pass
            self._proc = None

    def recognize(self, image_path: Path) -> Optional[Dict[str, Any]]:
        with self._lock:
            if not self._ensure_started() or self._proc is None:
                return None

            try:
                assert self._proc.stdin is not None and self._proc.stdout is not None
                req = json.dumps({"path": str(image_path.resolve())})
                self._proc.stdin.write(req + "\n")
                self._proc.stdin.flush()

                raw = self._proc.stdout.readline().strip()
                if not raw:
                    self._stop_proc()
                    return None

                data = json.loads(raw)
                if not data.get("ok"):
                    return None

                lines = [str(x).strip() for x in (data.get("lines") or []) if str(x).strip()]
                text = " ".join(lines)
                return {
                    "text": text,
                    "word_count": len(text.split()) if text else 0,
                    "lines": lines,
                    "available": True,
                }
            except Exception as e:
                logger.warning(f"Windows OCR call failed: {e}")
                self._stop_proc()
                return None


class OCREngine:
    """Extracts searchable textual content from screen captures."""

    def __init__(self):
        self.available = False
        self.backend = "none"
        self.pytesseract = None
        self._win_worker: Optional[_WindowsNativeOcrWorker] = None
        self._setup_ocr()

    def _setup_ocr(self):
        """Prefer Tesseract if installed; otherwise configure Windows built-in OCR."""
        try:
            import pytesseract

            self.pytesseract = pytesseract
            if sys.platform == "win32":
                for path in WINDOWS_TESSERACT_PATHS:
                    if path.exists():
                        self.pytesseract.pytesseract.tesseract_cmd = str(path)
                        break

            _ = self.pytesseract.get_tesseract_version()
            self.available = True
            self.backend = "tesseract"
            logger.info("Tesseract OCR initialized successfully.")
            return
        except Exception:
            self.pytesseract = None

        if sys.platform == "win32":
            self._win_worker = _WindowsNativeOcrWorker()
            self.available = True
            self.backend = "windows-ocr"
            logger.info("Using built-in Windows Media OCR engine for Digital Memory.")
        else:
            logger.warning(
                "Tesseract OCR is not available; Digital Memory will run in visual metadata mode."
            )
            self.available = False
            self.backend = "none"

    def extract_text(self, image_path: Path) -> Dict[str, Any]:
        """Extract text from an image file using the active OCR backend."""
        if not self.available:
            return {
                "text": "",
                "word_count": 0,
                "lines": [],
                "available": False,
            }

        if self.backend == "tesseract" and self.pytesseract is not None:
            try:
                with Image.open(image_path) as img:
                    raw_text = self.pytesseract.image_to_string(img)
                    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
                    cleaned_text = " ".join(lines)
                    return {
                        "text": cleaned_text,
                        "word_count": len(cleaned_text.split()) if cleaned_text else 0,
                        "lines": lines,
                        "available": True,
                    }
            except Exception as e:
                logger.error(f"Tesseract OCR failed for {image_path}: {e}")
                return {
                    "text": "",
                    "word_count": 0,
                    "lines": [],
                    "available": False,
                }

        if self.backend == "windows-ocr" and self._win_worker is not None:
            res = self._win_worker.recognize(image_path)
            if res is not None:
                return res

        return {
            "text": "",
            "word_count": 0,
            "lines": [],
            "available": False,
        }
