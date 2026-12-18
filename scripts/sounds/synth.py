"""WordWise sound effects, synthesised from scratch (no samples), so we own them.

The app ships the "wood" set (picked 2026-12-18 over chime and pop, which stay
here for comparison). Writes assets/sounds/<moment>.wav at 44.1 kHz.

Usage:
    python3 scripts/sounds/synth.py            (the app's sounds)
    python3 scripts/sounds/synth.py --all DIR  (all three sets into DIR/<set>/)
"""
import math
import os
import random
import struct
import sys
import wave

RATE = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NOTE_NAMES = {
    "C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5,
    "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11,
}
# Peak level of each moment in dBFS: choices are quiet, the goal is loudest.
LEVEL = {
    "select": -14, "save": -9, "learn": -6, "correct": -5,
    "wrong": -8, "results": -5, "goal": -4,
}


def hz(note):
    """Frequency of a note name such as "C5" or "F#4"."""
    name, octave = note[:-1], int(note[-1])
    return 440.0 * 2 ** ((NOTE_NAMES[name] + 12 * (octave + 1) - 69) / 12)


def buf(sec):
    """Silence lasting `sec` seconds."""
    return [0.0] * int(sec * RATE)


def add(target, start, sig):
    """Mix `sig` into `target`, starting `start` seconds in."""
    i0 = int(start * RATE)
    for i, v in enumerate(sig):
        if i0 + i < len(target):
            target[i0 + i] += v


def env(i, attack, decay):
    """Linear attack then exponential decay, at sample `i`."""
    t = i / RATE
    a = min(1.0, t / attack) if attack > 0 else 1.0
    return a * math.exp(-t / decay)


# ── voices ────────────────────────────────────────────────
def wood(f, dur=0.45, amp=0.5):
    """Marimba-ish note: fundamental plus 4x and 9.9x overtones that die fast."""
    samples = []
    for i in range(int(dur * RATE)):
        t = i / RATE
        v = (math.sin(2*math.pi*f*t) * env(i, 0.002, dur/3)
             + 0.35*math.sin(2*math.pi*4.0*f*t) * env(i, 0.001, 0.03)
             + 0.12*math.sin(2*math.pi*9.9*f*t) * env(i, 0.0005, 0.012))
        samples.append(amp * v)
    return samples


def bell(f, dur=0.9, amp=0.4):
    """Glockenspiel note: inharmonic partials with a long shimmer."""
    parts = [(1.0, 1.0, dur/2.5), (2.76, 0.45, dur/5), (5.40, 0.22, dur/9), (8.93, 0.10, dur/16)]
    samples = []
    for i in range(int(dur * RATE)):
        t = i / RATE
        v = sum(a*math.sin(2*math.pi*f*r*t) * env(i, 0.001, d) for r, a, d in parts)
        samples.append(amp * v)
    return samples


def blip(f0, f1, dur=0.12, amp=0.45, decay=None):
    """Bubbly sweep: sine plus a little 3rd harmonic, gliding from f0 to f1."""
    n = int(dur * RATE)
    samples = []
    ph = 0.0
    decay = decay or dur / 2.2
    for i in range(n):
        x = i / n
        f = f0 * (f1 / f0) ** (x ** 0.6)
        ph += 2 * math.pi * f / RATE
        v = math.sin(ph) + 0.18 * math.sin(3 * ph)
        samples.append(amp * v * env(i, 0.003, decay))
    return samples


def click(amp=0.25, dur=0.012):
    """A short burst of noise."""
    n = int(dur * RATE)
    return [amp * (random.random()*2-1) * math.exp(-i/(n/5)) for i in range(n)]


def muted(f, dur=0.22, amp=0.45):
    """Soft low thud for wrong answers: a sine with a quick downward bend."""
    n = int(dur * RATE)
    samples = []
    ph = 0.0
    for i in range(n):
        x = i / n
        ph += 2*math.pi*f*(1 - 0.12*x)/RATE
        samples.append(amp * (math.sin(ph) + 0.25*math.sin(2*ph)) * env(i, 0.004, dur/3))
    return samples


# ── the seven moments, per set ────────────────────────────
def seq(voice, notes, gap, tail, **kw):
    """Notes played one after another, `gap` seconds apart."""
    out = buf(gap * len(notes) + tail)
    for k, note in enumerate(notes):
        add(out, k * gap, voice(hz(note), **kw))
    return out


def chord(voice, notes, at, out, **kw):
    """Notes played together into `out`, `at` seconds in."""
    for note in notes:
        add(out, at, voice(hz(note), **kw))


def make_wood():
    """The shipped set: warm marimba."""
    s = {}
    s["select"] = wood(hz("E6"), dur=0.09, amp=0.35)
    s["save"] = seq(wood, ["G5", "C6"], 0.07, 0.3, dur=0.3, amp=0.45)
    s["learn"] = seq(wood, ["C5", "E5", "G5"], 0.065, 0.45, dur=0.45, amp=0.45)
    s["correct"] = seq(wood, ["E5", "A5"], 0.09, 0.5, dur=0.5, amp=0.5)
    s["wrong"] = seq(muted, ["D4", "A3"], 0.12, 0.3, dur=0.3, amp=0.5)
    out = seq(wood, ["C5", "E5", "G5"], 0.09, 0.9, dur=0.5, amp=0.42)
    chord(wood, ["C5", "G5", "C6"], 0.3, out, dur=0.8, amp=0.3)
    s["results"] = out
    out = seq(wood, ["C5", "E5", "G5", "C6", "E6"], 0.075, 1.2, dur=0.5, amp=0.4)
    chord(wood, ["C5", "E5", "G5", "C6"], 0.42, out, dur=1.1, amp=0.28)
    s["goal"] = out
    return s


def make_chime():
    """Alternative set: glockenspiel bells."""
    s = {}
    s["select"] = bell(hz("A6"), dur=0.15, amp=0.22)
    s["save"] = seq(bell, ["E6", "B6"], 0.06, 0.45, dur=0.45, amp=0.3)
    s["learn"] = seq(bell, ["G5", "B5", "D6"], 0.06, 0.7, dur=0.7, amp=0.3)
    s["correct"] = seq(bell, ["C6", "G6"], 0.08, 0.8, dur=0.8, amp=0.33)
    s["wrong"] = seq(muted, ["E4", "B3"], 0.12, 0.3, dur=0.3, amp=0.48)
    s["results"] = seq(bell, ["G5", "B5", "D6", "G6"], 0.08, 1.1, dur=0.9, amp=0.28)
    out = seq(bell, ["G5", "B5", "D6", "G6", "B6", "D7"], 0.065, 1.4, dur=1.2, amp=0.24)
    chord(bell, ["G5", "D6", "G6"], 0.42, out, dur=1.3, amp=0.2)
    s["goal"] = out
    return s


def make_pop():
    """Alternative set: bubbly synth blips."""
    s = {}
    out = buf(0.06)
    add(out, 0, blip(900, 1300, dur=0.05, amp=0.3))
    s["select"] = out
    out = buf(0.2)
    add(out, 0, click(0.15))
    add(out, 0.0, blip(500, 1100, dur=0.13, amp=0.42))
    s["save"] = out
    out = buf(0.36)
    for k, (a, z) in enumerate([(400, 700), (600, 1000), (800, 1500)]):
        add(out, k*0.07, blip(a, z, dur=0.12, amp=0.4))
    s["learn"] = out
    out = buf(0.4)
    add(out, 0, blip(520, 780, dur=0.1, amp=0.42))
    add(out, 0.09, blip(780, 1560, dur=0.22, amp=0.42))
    s["correct"] = out
    out = buf(0.42)
    add(out, 0, blip(320, 150, dur=0.36, amp=0.5, decay=0.18))
    s["wrong"] = out
    out = buf(0.9)
    for k, (a, z) in enumerate([(400, 600), (500, 750), (600, 900), (800, 1600)]):
        add(out, k*0.09, blip(a, z, dur=0.16 if k < 3 else 0.4, amp=0.38))
    s["results"] = out
    out = buf(1.3)
    run = [(392, 523), (523, 659), (659, 784), (784, 1047), (1047, 1568)]
    for k, (a, z) in enumerate(run):
        add(out, k*0.08, blip(a, z, dur=0.14 if k < 4 else 0.5, amp=0.36))
    for k in range(8):
        add(out, 0.45 + k*0.06, blip(1400 + 180*k, 2400 + 150*k, dur=0.06, amp=0.12))
    s["goal"] = out
    return s


def write(path, samples, peak_db):
    """Normalise to `peak_db`, fade the ends, soft-clip, and save as 16-bit mono WAV."""
    peak = max(1e-9, max(abs(v) for v in samples))
    gain = 10 ** (peak_db / 20) / peak
    fade = int(0.004 * RATE)
    n = len(samples)
    data = bytearray()
    for i, v in enumerate(samples):
        v *= gain
        if i < 40:
            v *= i / 40
        if i > n - fade:
            v *= (n - i) / fade
        v = math.tanh(v * 1.1) / math.tanh(1.1)  # gentle soft clip
        data += struct.pack("<h", int(max(-1, min(1, v)) * 32767))
    with open(path, "wb") as f:
        w = wave.Wave_write(f)
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(bytes(data))
        w.close()


def main():
    """Render the app's set, or every set with --all DIR."""
    random.seed(7)
    render_all = len(sys.argv) > 2 and sys.argv[1] == "--all"
    sets = [("wood", make_wood)]
    if render_all:
        sets += [("chime", make_chime), ("pop", make_pop)]
    for name, make in sets:
        if render_all:
            folder = os.path.join(sys.argv[2], name)
        else:
            folder = os.path.join(ROOT, "assets", "sounds")
        os.makedirs(folder, exist_ok=True)
        for moment, samples in make().items():
            write(os.path.join(folder, moment + ".wav"), samples, LEVEL[moment])
        print("wrote", folder)


if __name__ == "__main__":
    main()
