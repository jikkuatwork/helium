"""Print waveform peaks for 16-bit PCM WAV files as JSON.

Usage: python3 -I peaks.py BARS file.wav [file.wav ...]
Each bar is the RMS of its slice, normalised so the loudest bar of each
file is 1.0; values are rounded to two places.
"""
import json, math, struct, sys, wave

def peaks(path, bars):
    with wave.open(path, "rb") as w:
        n, rate, width, ch = w.getnframes(), w.getframerate(), w.getsampwidth(), w.getnchannels()
        if width != 2:
            raise SystemExit(f"{path}: expected 16-bit PCM")
        raw = w.readframes(n)
    samples = struct.unpack(f"<{n * ch}h", raw)[::ch]
    size = max(1, len(samples) // bars)
    out = []
    for i in range(bars):
        part = samples[i * size:(i + 1) * size] or (0,)
        out.append(math.sqrt(sum(s * s for s in part) / len(part)))
    top = max(out) or 1
    return {"duration": round(n / rate, 3), "peaks": [round(v / top, 2) for v in out]}

bars = int(sys.argv[1])
print(json.dumps({p.rsplit("/", 1)[-1].rsplit(".", 1)[0]: peaks(p, bars) for p in sys.argv[2:]}))
