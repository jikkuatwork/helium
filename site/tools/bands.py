"""Print per-frame energy in seven speech bands of a 16-bit mono WAV as JSON.

Usage: python3 -I bands.py file.wav [fps]
Bands run from low to high frequency; the page maps them onto helium's
emission lines from red (low) to violet (high), since light of shorter
wavelength has higher frequency. Each band is normalised to its own
loudest frame and rounded to two places.
"""
import json, math, struct, sys, wave

EDGES = [90, 350, 900, 1800, 2600, 3600, 5200, 8000]  # Hz, 7 bands

def goertzel_power(block, k_freq, rate):
    w = 2 * math.pi * k_freq / rate
    c = 2 * math.cos(w)
    s1 = s2 = 0.0
    for x in block:
        s0 = x + c * s1 - s2
        s2, s1 = s1, s0
    return s1 * s1 + s2 * s2 - c * s1 * s2

path = sys.argv[1]
fps = int(sys.argv[2]) if len(sys.argv) > 2 else 30
with wave.open(path, "rb") as w:
    n, rate = w.getnframes(), w.getframerate()
    samples = struct.unpack(f"<{n}h", w.readframes(n))
hop = rate // fps
win = hop * 2
hann = [0.5 - 0.5 * math.cos(2 * math.pi * i / (win - 1)) for i in range(win)]
frames = []
for start in range(0, n, hop):
    block = samples[start:start + win]
    if len(block) < win:
        block = block + (0,) * (win - len(block))
    block = [b * h / 32768 for b, h in zip(block, hann)]
    row = []
    for lo, hi in zip(EDGES, EDGES[1:]):
        probes = [lo + (hi - lo) * (j + 0.5) / 4 for j in range(4)]
        row.append(math.sqrt(sum(goertzel_power(block, f, rate) for f in probes) / 4))
    frames.append(row)
for b in range(7):
    top = max(f[b] for f in frames) or 1
    for f in frames:
        f[b] = f[b] / top
# soft-knee so quiet bands still flicker
out = [[round(min(1, v ** 0.6), 2) for v in f] for f in frames]
print(json.dumps({"fps": fps, "duration": round(n / rate, 3), "frames": out}, separators=(",", ":")))
