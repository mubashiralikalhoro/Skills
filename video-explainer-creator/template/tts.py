"""Local narration with Kokoro-82M (MLX, Apple Silicon). Offline, no API cost.

stdin:  {"dir": "<cache dir>", "voice": "am_eric", "speed": 1.0, "lines": [{"key": "<hash>", "text": "..."}]}
stdout: {"<hash>": <seconds>, ...}

Each line becomes <dir>/<key>.wav (24 kHz mono int16). A wav that already exists is reused,
so only new or edited lines are synthesised. The model loads only if something is missing.
Run with the talk-to-me venv python (it has mlx_audio + the cached model).
"""
import json
import os
import sys
import wave

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
import logging
logging.disable(logging.WARNING)  # phonemizer "words count mismatch" noise
MODEL = "mlx-community/Kokoro-82M-bf16"
RATE = 24_000

req = json.load(sys.stdin)
os.makedirs(req["dir"], exist_ok=True)
model = None
out = {}

for line in req["lines"]:
    path = os.path.join(req["dir"], line["key"] + ".wav")
    if not os.path.exists(path):
        import numpy as np
        if model is None:
            from mlx_audio.tts.utils import load_model
            model = load_model(model_path=MODEL)
        parts = [
            np.asarray(r.audio, dtype=np.float32).reshape(-1)
            for r in model.generate(text=line["text"], voice=req.get("voice", "am_eric"), speed=float(req.get("speed", 1.0)), lang_code=req.get("voice", "am_eric")[0], verbose=False)
        ]
        audio = np.concatenate([p for p in parts if p.size]) if parts else np.zeros(1, np.float32)
        # Trim Kokoro's own lead/tail silence (keep 40 ms) so a cue's start is when the voice actually starts.
        loud = np.flatnonzero(np.abs(audio) > 0.02)
        if loud.size:
            pad = int(0.04 * RATE)
            audio = audio[max(0, loud[0] - pad): loud[-1] + pad]
        pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
        tmp = path + ".tmp"
        with wave.open(tmp, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(pcm)
        os.replace(tmp, path)  # never leave a half-written wav that a later run would trust
        print(f"  voiced: {line['text'][:60]}", file=sys.stderr, flush=True)
    with wave.open(path, "rb") as w:
        out[line["key"]] = w.getnframes() / w.getframerate()

print(json.dumps(out))
