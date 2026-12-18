"""WordWise sound effects, synthesised from scratch (no samples), so we own them.
The app ships the "wood" set (picked 2026-12-18 over chime and pop, which stay
here for comparison). Writes assets/sounds/<moment>.wav at 44.1 kHz.
Usage: python3 scripts/sounds/synth.py            (the app's sounds)
       python3 scripts/sounds/synth.py --all DIR  (all three sets into DIR/<set>/)"""
import math, random, struct, sys, wave, os

RATE = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ALL = len(sys.argv) > 2 and sys.argv[1] == "--all"
random.seed(7)

def hz(note):
    names = {"C":0,"C#":1,"D":2,"D#":3,"E":4,"F":5,"F#":6,"G":7,"G#":8,"A":9,"A#":10,"B":11}
    n, o = note[:-1], int(note[-1])
    return 440.0 * 2 ** ((names[n] + 12 * (o + 1) - 69) / 12)

def buf(sec): return [0.0] * int(sec * RATE)

def add(b, start, sig):
    i0 = int(start * RATE)
    for i, v in enumerate(sig):
        if i0 + i < len(b): b[i0 + i] += v

def env(i, attack, decay):
    t = i / RATE
    a = min(1.0, t / attack) if attack > 0 else 1.0
    return a * math.exp(-t / decay)

# ── voices ────────────────────────────────────────────────
def wood(f, dur=0.45, amp=0.5):
    # marimba-ish: fundamental + 4x and 9.9x overtones that die fast
    n = int(dur * RATE); out = []
    for i in range(n):
        t = i / RATE
        v = (math.sin(2*math.pi*f*t) * env(i, 0.002, dur/3)
             + 0.35*math.sin(2*math.pi*4.0*f*t) * env(i, 0.001, 0.03)
             + 0.12*math.sin(2*math.pi*9.9*f*t) * env(i, 0.0005, 0.012))
        out.append(amp * v)
    return out

def bell(f, dur=0.9, amp=0.4):
    # glockenspiel: inharmonic partials, long shimmer
    parts = [(1.0, 1.0, dur/2.5), (2.76, 0.45, dur/5), (5.40, 0.22, dur/9), (8.93, 0.10, dur/16)]
    n = int(dur * RATE); out = []
    for i in range(n):
        t = i / RATE
        v = sum(a*math.sin(2*math.pi*f*r*t) * env(i, 0.001, d) for r, a, d in parts)
        out.append(amp * v)
    return out

def blip(f0, f1, dur=0.12, amp=0.45, decay=None):
    # bubbly sweep: sine + a little 3rd harmonic, pitch glides f0 -> f1
    n = int(dur * RATE); out = []; ph = 0.0
    decay = decay or dur / 2.2
    for i in range(n):
        x = i / n
        f = f0 * (f1 / f0) ** (x ** 0.6)
        ph += 2 * math.pi * f / RATE
        v = math.sin(ph) + 0.18 * math.sin(3 * ph)
        out.append(amp * v * env(i, 0.003, decay))
    return out

def click(amp=0.25, dur=0.012):
    n = int(dur * RATE)
    return [amp * (random.random()*2-1) * math.exp(-i/(n/5)) for i in range(n)]

def muted(f, dur=0.22, amp=0.45):
    # soft low thud for wrong answers: sine with a quick downward bend
    n = int(dur * RATE); out = []; ph = 0.0
    for i in range(n):
        x = i / n
        ph += 2*math.pi*f*(1 - 0.12*x)/RATE
        out.append(amp * (math.sin(ph) + 0.25*math.sin(2*ph)) * env(i, 0.004, dur/3))
    return out

# ── the seven moments, per set ────────────────────────────
def seq(voice, notes, gap, tail, **kw):
    b = buf(gap * len(notes) + tail)
    for k, n in enumerate(notes): add(b, k * gap, voice(hz(n), **kw))
    return b

def chord(voice, notes, at, b, **kw):
    for n in notes: add(b, at, voice(hz(n), **kw))

def make_wood():
    s = {}
    s["select"] = wood(hz("E6"), dur=0.09, amp=0.35)
    s["save"] = seq(wood, ["G5", "C6"], 0.07, 0.3, dur=0.3, amp=0.45)
    s["learn"] = seq(wood, ["C5", "E5", "G5"], 0.065, 0.45, dur=0.45, amp=0.45)
    s["correct"] = seq(wood, ["E5", "A5"], 0.09, 0.5, dur=0.5, amp=0.5)
    s["wrong"] = seq(muted, ["D4", "A3"], 0.12, 0.3, dur=0.3, amp=0.5)
    b = seq(wood, ["C5", "E5", "G5"], 0.09, 0.9, dur=0.5, amp=0.42); chord(wood, ["C5", "G5", "C6"], 0.3, b, dur=0.8, amp=0.3)
    s["results"] = b
    b = seq(wood, ["C5", "E5", "G5", "C6", "E6"], 0.075, 1.2, dur=0.5, amp=0.4); chord(wood, ["C5", "E5", "G5", "C6"], 0.42, b, dur=1.1, amp=0.28)
    s["goal"] = b
    return s

def make_chime():
    s = {}
    s["select"] = bell(hz("A6"), dur=0.15, amp=0.22)
    s["save"] = seq(bell, ["E6", "B6"], 0.06, 0.45, dur=0.45, amp=0.3)
    s["learn"] = seq(bell, ["G5", "B5", "D6"], 0.06, 0.7, dur=0.7, amp=0.3)
    s["correct"] = seq(bell, ["C6", "G6"], 0.08, 0.8, dur=0.8, amp=0.33)
    s["wrong"] = seq(muted, ["E4", "B3"], 0.12, 0.3, dur=0.3, amp=0.48)
    b = seq(bell, ["G5", "B5", "D6", "G6"], 0.08, 1.1, dur=0.9, amp=0.28); s["results"] = b
    b = seq(bell, ["G5", "B5", "D6", "G6", "B6", "D7"], 0.065, 1.4, dur=1.2, amp=0.24)
    chord(bell, ["G5", "D6", "G6"], 0.42, b, dur=1.3, amp=0.2); s["goal"] = b
    return s

def make_pop():
    s = {}
    b = buf(0.06); add(b, 0, blip(900, 1300, dur=0.05, amp=0.3)); s["select"] = b
    b = buf(0.2); add(b, 0, click(0.15)); add(b, 0.0, blip(500, 1100, dur=0.13, amp=0.42)); s["save"] = b
    b = buf(0.36)
    for k, (a, z) in enumerate([(400, 700), (600, 1000), (800, 1500)]): add(b, k*0.07, blip(a, z, dur=0.12, amp=0.4))
    s["learn"] = b
    b = buf(0.4); add(b, 0, blip(520, 780, dur=0.1, amp=0.42)); add(b, 0.09, blip(780, 1560, dur=0.22, amp=0.42)); s["correct"] = b
    b = buf(0.42); add(b, 0, blip(320, 150, dur=0.36, amp=0.5, decay=0.18)); s["wrong"] = b
    b = buf(0.9)
    for k, (a, z) in enumerate([(400, 600), (500, 750), (600, 900), (800, 1600)]): add(b, k*0.09, blip(a, z, dur=0.16 if k < 3 else 0.4, amp=0.38))
    s["results"] = b
    b = buf(1.3)
    for k, (a, z) in enumerate([(392, 523), (523, 659), (659, 784), (784, 1047), (1047, 1568)]): add(b, k*0.08, blip(a, z, dur=0.14 if k < 4 else 0.5, amp=0.36))
    for k in range(8): add(b, 0.45 + k*0.06, blip(1400 + 180*k, 2400 + 150*k, dur=0.06, amp=0.12))
    s["goal"] = b
    return s

def write(path, samples, peak_db):
    peak = max(1e-9, max(abs(v) for v in samples))
    target = 10 ** (peak_db / 20)
    g = target / peak
    fade = int(0.004 * RATE)
    n = len(samples)
    data = bytearray()
    for i, v in enumerate(samples):
        v *= g
        if i < 40: v *= i / 40
        if i > n - fade: v *= (n - i) / fade
        v = math.tanh(v * 1.1) / math.tanh(1.1)  # gentle soft clip
        data += struct.pack("<h", int(max(-1, min(1, v)) * 32767))
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(bytes(data))

LEVEL = {"select": -14, "save": -9, "learn": -6, "correct": -5, "wrong": -8, "results": -5, "goal": -4}
SETS = [("wood", make_wood), ("chime", make_chime), ("pop", make_pop)] if ALL else [("wood", make_wood)]
for name, make in SETS:
    out = os.path.join(sys.argv[2], name) if ALL else os.path.join(ROOT, "assets", "sounds")
    os.makedirs(out, exist_ok=True)
    for moment, samples in make().items():
        write(os.path.join(out, moment + ".wav"), samples, LEVEL[moment])
    print("wrote", out)
