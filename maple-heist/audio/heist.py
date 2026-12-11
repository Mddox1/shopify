"""Sound for "The Great Maple Syrup Heist": an original sneaky heist score (D minor, 100 bpm, pizzicato bass, vibes,
brushes, a music box for the fridge joke, timpani for the reveal, brass stabs for the court) and synthesized SFX,
every sound placed on its cue word (out/timing.json from tools/timing.sh). Built on the bridge short's synth
library (audio/template: dsp.py, instruments.py, sfx_gen.py).

usage: python3 audio/heist.py            -> audio/music.wav, audio/sfx.wav, audio/mix.wav (48 kHz, exact film length)
The mix uses voice/voice.wav when it exists (voice unchanged, music ducked under it); otherwise a music + SFX preview.
Standard mix: music +3 dB, SFX -6 dB, voice unchanged."""
import json, sys, pathlib
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "audio" / "template"))
from dsp import SR, ns, tt, rng, lp, hp, bp, pan, place, fades, widen, make_ir, convolve_st, integrated, true_peak, write_wav, read_wav, colored, modal, phase, smooth_noise  # noqa: E402
import instruments as I  # noqa: E402
import sfx_gen as G  # noqa: E402

TM = json.loads((ROOT / "out" / "timing.json").read_text())
C = TM["cue"]
FPS, TOTAL = TM["fps"], TM["total"]
DUR = TOTAL / FPS
N = ns(DUR)
SHOT = {s["id"]: (s["a"] / FPS, s["b"] / FPS) for s in TM["shots"]}
FLASH = TM["flash"] / FPS
R = rng(11)

# ================================================================ score
BEAT = 0.6                      # 100 bpm
m2f = I.m2f
music = np.zeros((2, N))


def note(buf, t, x, p=0.0, g=1.0):
    if t < DUR:
        place(buf, pan(x, p) if np.ndim(x) == 1 else x, t, g)


def grid(t0, t1, step):
    """beat-grid times in [t0, t1) phase-locked to the film start"""
    k0 = int(np.ceil(t0 / step - 1e-9))
    return [k * step for k in range(k0, int(np.ceil(t1 / step)))]


# the sneaky ostinato: eighth notes, one bar (8 steps); None = rest
BASS = [50, None, 45, None, 50, 53, 52, 49]            # D3 . A2 . D3 F3 E3 C#3
BASS_B = [46, None, 41, None, 46, 50, 48, 45]          # Bb2 . F2 . Bb2 D3 C3 A2
# vibes motif (two bars of eighths)
MOTIF = [69, None, 74, 77, 76, None, 73, 74, None, None, 69, None, 70, 69, 67, None]


def ostinato(t0, t1, vel=0.6, alt_every=2, bright=0.45):
    for i, t in enumerate(grid(t0, t1, BEAT / 2)):
        bar = int(t / (4 * BEAT))
        pat = BASS_B if (bar % (2 * alt_every)) >= alt_every else BASS
        m = pat[i % 8]
        if m is not None:
            note(music, t, I.pluck(m2f(m - 12 + 12), vel * (1.0 if i % 8 == 0 else 0.8), R, 0.7, bright), -0.15)


def motif(t0, t1, vel=0.4, inst="vibes"):
    for i, t in enumerate(grid(t0, t1, BEAT / 2)):
        m = MOTIF[i % 16]
        if m is None:
            continue
        x = I.vibes(m2f(m), vel, R, 1.3) if inst == "vibes" else I.musicbox(m2f(m + 12), vel, R, 1.2) if inst == "box" else I.pluck(m2f(m), vel, R, 0.6, 0.7)
        note(music, t, x, 0.25)


def brushes(t0, t1, vel=0.35):
    for i, t in enumerate(grid(t0, t1, BEAT / 2)):
        note(music, t, I.brush(vel * (1.0 if i % 2 else 0.6), R, 0.3, swish=i % 4 == 2), 0.1)


def pad(t0, t1, notes, vel=0.25):
    if t1 > t0:
        place(music, I.pad([m2f(m) for m in notes], t1 - t0, vel, R, att=0.5, rel=0.6), t0)


# hook: low hit, vibes motif fragment, timpani + cymbal on "Stolen"
note(music, C["hook"] - 0.02, I.pluck(m2f(38), 0.9, R, 1.4, 0.3), 0, 1.3)
motif(C["hook"], C["stolen"] - 0.2, 0.42)
note(music, C["stolen"] - 0.02, I.timpani(m2f(38), 0.9, R, 2.0), 0, 1.2)
note(music, C["stolen"] - 0.02, I.cymbal(0.45, R, 2.0), 0.3, 0.7)
# setup (town, reserve, aisle, the gang rents a corner): walking pizz + vibes + brushes
t_setup0, t_setup1 = FLASH, SHOT[6][0]
ostinato(t_setup0, t_setup1, 0.55)
motif(C["reserve"], t_setup1, 0.32)
brushes(C["sixteen"], t_setup1, 0.28)
pad(t_setup0, C["y2011"], [50, 57, 62], 0.16)
# night: sneaky (low pad, ostinato, brushes); escalation adds the motif on "Then a few more", a snare on "dozens"
t_n0, t_n1 = SHOT[6][0], C["trick"] - 0.1
ostinato(t_n0, t_n1, 0.62, 1, 0.3)
pad(t_n0, t_n1, [38, 45, 50], 0.2)
brushes(C["emptied"], t_n1, 0.3)
motif(C["more"], C["year"], 0.38)
for t in grid(C["dozens"] - 0.02, C["dozens"] + 1.2, BEAT / 4):
    note(music, t, I.snare(0.35, R, 0.2), 0.2, 0.7)
motif(C["sold"], C["every"], 0.28, "pluck")
# kitchen joke: music box version of the motif, nothing else
motif(C["trick"], C["floor"] - 0.1, 0.5, "box")
note(music, C["carton"] - 0.02, I.glock(m2f(86), 0.5, R, 1.6), 0.3)
# "From the floor ... nobody checks": light reprise
ostinato(C["floor"], C["unluckily"] - 0.15, 0.5)
motif(C["luckily"], C["unluckily"] - 0.15, 0.3)
# tension climb: ostinato climbing a semitone per bar + snare roll crescendo, dead stop on "wobbled"
t_t0, t_t1 = C["unluckily"], C["wobbled"] - 0.12
for i, t in enumerate(grid(t_t0, t_t1, BEAT / 2)):
    bar = int((t - t_t0) / (4 * BEAT))
    m = BASS[i % 8]
    if m is not None:
        note(music, t, I.pluck(m2f(m + bar), 0.55 + 0.1 * bar, R, 0.5, 0.5), -0.1)
for t, v in I.snare_roll(C["climb"], t_t1, 0.08, 0.5, R):
    note(music, t, I.snare(v, R, 0.18, buzz=True), 0.1)
# (silence through the wobble; the SFX carry "It wobbled. It was empty.")
# reveal: timpani on "next" and "water", cymbal swell to "thousand", low pad to "gone"
note(music, C["next"] - 0.02, I.timpani(m2f(38), 0.8, R), 0, 1.0)
note(music, C["held"] - 0.02, I.timpani(m2f(45), 0.8, R), 0, 1.0)
note(music, C["thousand"] - 0.02, I.cymbal(0.6, R, 3.0), 0.0, 0.8)
pad(C["next"], C["police"] - 0.2, [38, 41, 45, 50], 0.28)
note(music, C["gone"] - 0.02, I.pluck(m2f(38), 0.9, R, 1.6, 0.2), 0, 1.3)
# arrests: snare march + brass stabs on "ringleader" / "eight"
for i, t in enumerate(grid(C["police"], C["tenyears"] - 0.2, BEAT / 2)):
    note(music, t, I.snare(0.32 if i % 2 else 0.45, R, 0.25), 0.15, 0.8)
for c in ("seventeen", "ringleader", "eight"):
    note(music, C[c] - 0.02, I.brass(m2f(50), 0.5, 0.7, R, "tuba"), -0.2)
# court: low pad, brass stabs on each gavel hit, big hit on "bars"
pad(C["tenyears"], C["all"] - 0.2, [38, 45, 50, 53], 0.22)
for c, m in (("court", 45), ("fine", 46), ("six", 50)):
    note(music, C[c] - 0.02, I.brass(m2f(m), 0.45, 0.65, R, "tuba"), -0.2)
note(music, C["bars"] - 0.02, I.timpani(m2f(38), 1.0, R), 0, 1.2)
note(music, C["bars"] - 0.02, I.cymbal(0.5, R, 1.8), 0.2, 0.6)
# loop tail: the hook motif returns quietly and leaves the last note hanging into the first frame
motif(C["all"], DUR, 0.38)
ostinato(C["all"], DUR, 0.45)
music = convolve_st(music, make_ir(1.4, 3, hf=0.7))[:, :N] * 0.85 + music * 0.6

# ================================================================ SFX
sfx = np.zeros((2, N))


def S(t, x, p=0.0, g=1.0):
    if 0 <= t < DUR:
        place(sfx, pan(x, p) if np.ndim(x) == 1 else x, t, g)


def bed(t0, t1, x, g=1.0):
    """a looping/ambient bed between t0 and t1 with 0.15 s fades"""
    n = ns(t1 - t0)
    x = np.asarray(x)
    if x.ndim == 1: x = widen(x, R, 13, 0.8)
    x = x[:, :n] if x.shape[1] >= n else np.pad(x, ((0, 0), (0, n - x.shape[1])))
    f = min(ns(0.15), n // 2)
    env = np.ones(n); env[:f] = np.linspace(0, 1, f); env[n - f:] = np.linspace(1, 0, f)
    place(sfx, x * env, t0, g)


def thunk(r, f=95, big=1.0):
    """a full steel drum set down: low body thump + hollow ring"""
    d = 0.7
    y = modal(d, [(f, 1.0, 0.12), (f * 2.3, 0.4, 0.07), (f * 4.1, 0.2, 0.04)], r, glide=0.04)
    y += lp(r.standard_normal(ns(d)), 500) * np.exp(-tt(d) / 0.015) * 0.6
    return fades(y * big, 0.0, 0.08)


def bong(r):
    """an empty steel drum: long hollow ring with a slow beat (the punchline)"""
    d = 2.6
    y = modal(d, [(196, 1.0, 0.9), (198.5, 0.8, 0.9), (452, 0.5, 0.5), (743, 0.3, 0.3), (1180, 0.15, 0.2)], r)
    y += lp(r.standard_normal(ns(d)), 900) * np.exp(-tt(d) / 0.01) * 0.5
    return fades(y, 0.0, 0.3)


def pop(r):
    """a lid popping off: metal clank + air"""
    a, b = G.clink(r, 1900, 0.25, 0.8) * 0.8, G.whoosh(0.35, r, 0.06, 900, 3500, 0.6, 0.1) * 0.6
    n = max(len(a), len(b))
    return np.pad(a, (0, n - len(a))) + np.pad(b, (0, n - len(b)))


def engine(dur, r, rpm=1.0):
    n = ns(dur)
    t = np.arange(n) / SR
    f0 = 38 * rpm
    y = sum(np.sin(phase(np.full(n, f0 * k)) + r.uniform(0, 6)) / k for k in range(1, 8))
    y = lp(y * (0.7 + 0.3 * smooth_noise(n, r, 3)), 500) + 0.2 * bp(colored(n, r, 1.0), 200, 1500)
    return widen(y * 0.5, r, 9, 0.6)


def siren_chirp(r, dur=0.6):
    t = tt(dur)
    f = 900 + 500 * np.sin(2 * np.pi * 1.6 * t)
    y = np.sin(phase(f)) + 0.3 * np.sin(phase(2 * f))
    return fades(lp(y, 3500) * 0.35, 0.02, 0.1)


# hook: syrup glug, a drain gurgle + whoosh on "Stolen", the flash whoosh
S(C["hook"], G.bubbles(1.4, R, 18, 200, 900, (0.01, 0.04)) * 0.5)
S(C["stolen"] - 0.05, G.bubbles(0.8, R, 160, 150, 700, (0.01, 0.05)) * 0.8)
S(C["stolen"] - 0.1, G.whoosh(0.7, R, 0.25, 300, 1500, 0.8, 0.2), 0.2)
S(FLASH - 0.25, G.whoosh(0.6, R, 0.25, 400, 3000), 0)
# winter outside (shots 2, 3, 5): wind
for i in (2, 3, 5):
    a, b = SHOT[i]
    bed(a, b, G.breeze(b - a + 0.2, R, 0.9, 0.3, 1200), 0.6)
# inside the warehouse by day: a big quiet room tone; the guard's yawn is the visual
for i in (4, 13, 14, 15, 16, 19):
    a, b = SHOT[i]
    bed(a, b, widen(lp(colored(ns(b - a), R, 1.6), 300) * 0.25, R, 17, 1.0), 0.5)
# the gang's footsteps to the door
for k, t in enumerate(np.arange(SHOT[5][0] + 0.2, C["corner"] + 0.2, 0.42)):
    S(t, G.stroll_step(R, 0.7) * 0.7, -0.2 + 0.1 * (k % 3))
# night outside: crickets are summer; winter night = low wind + the truck idling at the dock
a, b = SHOT[6]
bed(a, b, engine(b - a + 0.1, R, 0.9), 0.5)
bed(a, b, G.breeze(b - a + 0.2, R, 0.5, 0.2, 700), 0.4)
for t in np.arange(a + 0.3, b, 1.1):
    S(t, thunk(R, 110, 0.6), 0.3)
# siphon: gurgle bed, drum filling
a, b = SHOT[7]
bed(a, min(b, C["back1"] + 0.3), np.stack([G.bubbles(b - a, R, 40, 180, 1200, (0.01, 0.04))] * 2) * 0.6, 0.9)
S(C["back1"] + 0.3, G.clink(R, 1500, 0.3, 0.7) * 0.7, 0.2)
# escalation: drums thump down on "more" and rattle in on "dozens"
for k in range(4):
    S(C["more"] + 0.08 * k, thunk(R, 120 + 9 * k, 0.6), -0.3 + 0.2 * k)
for k in range(18):
    S(C["dozens"] - 0.25 + 0.045 * k, thunk(R, 100 + 13 * (k % 5), 0.4), -0.6 + 0.07 * k)
# road: trucks passing (engine bed with a doppler-ish swell), then the quiet depot
a, b = SHOT[9]
eng = engine(b - a + 0.1, R, 1.2)
sw = np.interp(np.arange(eng.shape[1]) / SR, [0, (b - a) * 0.45, b - a], [0.4, 1.3, 0.5])
bed(a, b, eng * sw[None, :], 0.8)
a, b = SHOT[10]
bed(a, b, engine(b - a, R, 0.7) * 0.5, 0.4)
S(C["nb"] - 0.1, G.push_thump(R) * 0.6, 0.2)
# water into the barrel
a, b = SHOT[11]
bed(a, b, G.water_bed(b - a + 0.1, R, 1.0, 1.2), 0.7)
bed(a, b, np.stack([hp(colored(ns(b - a), R, 0.6), 900)] * 2) * 0.12, 1.0)
# kitchen: fridge hum + glug + carton set down
a, b = SHOT[12]
bed(a, b, np.stack([np.sin(phase(np.full(ns(b - a), 60.0))) * 0.08 + lp(colored(ns(b - a), R, 1.0), 400) * 0.05] * 2), 1.0)
S(C["drink"] + 0.05, G.bubbles(0.6, R, 25, 250, 800, (0.015, 0.05)) * 0.8)
S(C["carton"] + 0.25, G.push_thump(R) * 0.5, 0.3)
# the guard's wave: a little whistle-less footstep set
for t in np.arange(SHOT[13][0] + 2.0, C["nobody"] - 0.2, 0.5):
    S(t, G.stroll_step(R, 0.3) * 0.5, -0.1)
# ladder: creaks on the climb
for t in np.arange(SHOT[14][0] + 0.2, C["count"] - 0.35, 0.55):
    S(t, G.creak(0.25, R, 140, 200, scale=0.6) * 0.5, 0.15)
# THE wobble: metal rock creak + rattle; then the hollow bong on "empty"
S(C["wobbled"] - 0.05, G.creak(0.9, R, 90, 60, scale=1.0) * 0.8, 0)
S(C["wobbled"] - 0.05, G.rattle(0.8, R, 22) * 0.5, 0.1)
S(C["empty"] - 0.04, pop(R), 0.2)
S(C["empty"], bong(R), 0, 1.2)
# reveal: lids pop and water sloshes
for c, d in (("next", 0.0), ("held", 0.0), ("held", 0.3)):
    S(C[c] + d - 0.05, pop(R), 0.3 if d else -0.3)
    S(C[c] + d, G.splash_big(R) * 0.25, 0.0)
S(C["thousand"] - 0.5, G.whoosh(2.2, R, 1.2, 250, 1800, 1.0, 0.6), 0)
# arrests: siren chirps, police radio-ish noise, car door
for k, t in enumerate(np.arange(SHOT[17][0] + 0.1, C["tenyears"] - 0.3, 1.3)):
    S(t, siren_chirp(R), -0.4 + 0.8 * (k % 2), 0.8)
S(C["seventeen"] - 0.1, G.push_thump(R) * 0.7, 0.4)
# court: gavel hits, the bars slam
for c in ("court", "fine", "six"):
    t = C[c] + (0.5 if c == "court" else 0.0)
    S(t - 0.01, G.hammer_hit(R, 0.9), 0.2)
S(C["bars"] - 0.03, G.hammer_hit(R, 1.5), 0)
S(C["bars"] - 0.03, G.rattle(0.7, R, 30, heavy=True) * 0.6, 0)
S(C["bars"] - 0.2, G.whoosh(0.4, R, 0.18, 300, 2000), 0)
# loop: the barrel wobbles again
S(C["wobbly"] - 0.05, G.creak(0.8, R, 90, 60, scale=1.0) * 0.7, 0)

# ================================================================ mix
def lufs_to(x, target):
    L = integrated(x)
    return x * 10 ** ((target - L) / 20) if np.isfinite(L) else x


music = fades(music, 0.0, 0.02)
music_n = lufs_to(music, -26.0) * 10 ** (3 / 20)      # standard mix: music +3 dB
sfx_n = lufs_to(sfx, -21.0) * 10 ** (-6 / 20)          # standard mix: SFX -6 dB
vpath = ROOT / "voice" / "voice.wav"
if vpath.exists():
    v, vsr = read_wav(str(vpath))
    assert vsr == SR, f"voice.wav must be {SR} Hz, got {vsr}"
    v = np.vstack([v, v]) if v.shape[0] == 1 else v
    voice = np.zeros((2, N)); voice[:, : min(N, v.shape[1])] = v[:, :N]
    voice = lufs_to(voice, -17.0)
    # duck the music under the voice (envelope follower, 6 dB)
    env = np.abs(voice).mean(0)
    k = ns(0.12)
    env = np.convolve(env, np.ones(k) / k, "same")
    duck = 10 ** (-6 * np.clip(env / (env.max() * 0.08 + 1e-9), 0, 1) / 20)
    music_n = music_n * duck[None, :]
else:
    # preview without a voice: duck under the estimated speech (words.json)
    voice = np.zeros((2, N))
    words = json.loads((ROOT / "voice" / "words.json").read_text())
    duck = np.ones(N)
    for w in words:
        duck[ns(w["start"]): ns(w["end"] + 0.1)] = 10 ** (-6 / 20)
    k = ns(0.12)
    duck = np.convolve(duck, np.ones(k) / k, "same")
    music_n = music_n * duck[None, :]
mix = voice + music_n + sfx_n


def limit(x, ceil_db=-1.5, look=0.005, release=0.08):
    """look-ahead peak limiter: gain follows the windowed peak, instant attack over the look-ahead, smooth release"""
    from scipy.ndimage import maximum_filter1d
    from scipy.signal import lfilter
    c = 10 ** (ceil_db / 20)
    pk = maximum_filter1d(np.abs(x).max(0), size=2 * ns(look) + 1)
    g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    a = np.exp(-1.0 / ns(release))
    # smooth upward (release) only: run a one-pole on 1-g and keep the deeper reduction
    r = lfilter([1 - a], [1, -a], 1 - g)
    g = np.minimum(g, 1 - r)
    k = ns(look)
    g = np.convolve(g, np.ones(k) / k, "same")
    return x * np.minimum(g, c / np.maximum(np.abs(x).max(0), 1e-9))[None, :]


for _ in range(4):                       # reach -14 LUFS with true peak <= -1 dBTP
    mix = limit(lufs_to(mix, -14.0))
tp = true_peak(mix)
if tp > -1.0:
    mix *= 10 ** ((-1.0 - tp) / 20)
out = ROOT / "audio"
write_wav(str(out / "music.wav"), music_n)
write_wav(str(out / "sfx.wav"), sfx_n)
write_wav(str(out / "mix.wav"), mix)
print(f"mix {DUR:.2f} s, voice={'yes' if vpath.exists() else 'no (preview)'}, integrated {integrated(mix):.1f} LUFS, true peak {true_peak(mix):.1f} dBTP")
