"""Mazdoori Hisaab voice server: free, offline Hindi and Marathi speech with Piper.

    GET  /health            -> {"ok": true, "voices": {"hi": true, "mr": true}}
    POST /tts {lang, text}  -> audio/wav

Voices are downloaded once into VOICE_DIR on first start (about 140 MB). If that fails
(no internet), /health reports them missing and the app keeps using the browser voice.
Only the Python standard library and the piper-tts package are used.
"""

from __future__ import annotations

import io
import json
import logging
import os
import subprocess
import sys
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

try:
    from piper import PiperVoice, SynthesisConfig

    HAS_PIPER = True
except ImportError:  # the image was built without it: stay up, report no voices
    HAS_PIPER = False

logging.basicConfig(level=logging.INFO, format="[tts] %(message)s")
log = logging.getLogger("tts")

VOICE_DIR = Path(os.environ.get("VOICE_DIR", "/voices"))
PORT = int(os.environ.get("PORT", "5000"))
MAX_CHARS = 600

# Hindi: Priyamvada (female); the Hindi replies use the feminine first person ("sun rahi hoon").
# Marathi: the only Marathi Piper voice (9 speakers, all female); the Marathi replies are gender-neutral.
VOICES = {
    "hi": os.environ.get("TTS_VOICE_HI", "hi_IN-priyamvada-medium"),
    "mr": os.environ.get("TTS_VOICE_MR", "mr_IN-google-medium"),
}
SPEAKERS = {
    "hi": os.environ.get("TTS_SPEAKER_HI"),
    "mr": os.environ.get("TTS_SPEAKER_MR", "0"),
}
# Slightly slower than default: clearer on a cheap phone speaker in a noisy site.
LENGTH = {
    "hi": float(os.environ.get("TTS_LENGTH_HI", "1.08")),
    "mr": float(os.environ.get("TTS_LENGTH_MR", "1.08")),
}

_loaded: dict[str, PiperVoice] = {}
_locks = {lang: threading.Lock() for lang in VOICES}


def model_path(lang: str) -> Path:
    return VOICE_DIR / f"{VOICES[lang]}.onnx"


def available(lang: str) -> bool:
    if not HAS_PIPER:
        return False
    p = model_path(lang)
    return p.exists() and Path(f"{p}.json").exists()


def download_missing() -> None:
    """Fetch any missing voice once. Failure is logged, never fatal."""
    if not HAS_PIPER:
        log.warning("piper is not installed; the app will use browser voices")
        return
    missing = [VOICES[lang] for lang in VOICES if not available(lang)]
    if not missing:
        return
    VOICE_DIR.mkdir(parents=True, exist_ok=True)
    log.info("downloading voices: %s", ", ".join(missing))
    try:
        subprocess.run(
            [sys.executable, "-m", "piper.download_voices", "--data-dir", str(VOICE_DIR), *missing],
            check=True,
            timeout=900,
        )
    except Exception as err:  # noqa: BLE001 - any failure just means "browser voice"
        log.warning("voice download failed (%s); the app will use browser voices", err)


def voice(lang: str) -> PiperVoice:
    if lang not in _loaded:
        _loaded[lang] = PiperVoice.load(str(model_path(lang)))
        log.info("loaded %s", VOICES[lang])
    return _loaded[lang]


def synthesize(lang: str, text: str) -> bytes:
    speaker = SPEAKERS.get(lang)
    config = SynthesisConfig(
        speaker_id=int(speaker) if speaker not in (None, "") else None,
        length_scale=LENGTH.get(lang),
    )
    buf = io.BytesIO()
    with _locks[lang]:
        v = voice(lang)
        with wave.open(buf, "wb") as wav:
            v.synthesize_wav(text, wav, syn_config=config)
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    server_version = "MazdooriTTS/1.0"

    def _json(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802 - http.server naming
        if self.path.rstrip("/") == "/health":
            self._json(200, {"ok": True, "voices": {lang: available(lang) for lang in VOICES}})
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path.rstrip("/") != "/tts":
            self._json(404, {"error": "not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(min(length, 16_384)) or b"{}")
        except (ValueError, json.JSONDecodeError):
            self._json(400, {"error": "invalid JSON"})
            return
        lang = body.get("lang")
        text = str(body.get("text") or "").strip()
        if lang not in VOICES or not text:
            self._json(400, {"error": "lang (hi|mr) and text are required"})
            return
        if len(text) > MAX_CHARS:
            self._json(400, {"error": f"text longer than {MAX_CHARS} characters"})
            return
        if not available(lang):
            self._json(503, {"error": f"voice for {lang} is not installed"})
            return
        try:
            audio = synthesize(lang, text)
        except Exception as err:  # noqa: BLE001
            log.exception("synthesis failed")
            self._json(500, {"error": str(err)})
            return
        self.send_response(200)
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(audio)))
        self.end_headers()
        self.wfile.write(audio)

    def log_message(self, fmt: str, *args: object) -> None:  # quieter access log
        log.debug(fmt, *args)


def main() -> None:
    download_missing()
    for lang in VOICES:
        if available(lang):
            try:
                voice(lang)  # warm up, so the first reply isn't slow
            except Exception as err:  # noqa: BLE001
                log.warning("could not load %s: %s", VOICES[lang], err)
    log.info("listening on :%d (voices: %s)", PORT, {k: available(k) for k in VOICES})
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()


if __name__ == "__main__":
    main()
