# Synthesised sound for "The Last Tram". Uses the same edit clock as coach.hpp.
# Writes out/sound.wav (48 kHz stereo, 12 s).
import numpy as np, wave, sys

SR = 48000; DUR = 12.0; N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(503)

def sat(x): return np.clip(x, 0, 1)
def S(a, b, x):
    u = sat((x - a) / (b - a)); return u * u * (3 - 2 * u)
def ease(u): u = sat(u); return u * u * (3 - 2 * u)

# --- clock (mirrors coach.hpp) ---
def tramS(x):
    x = np.asarray(x, float)
    go = .5 + 33 * ease((x - .4) / 5.8)
    back = 33.5 - 24 * sat((x - 8.5) / 3.5) ** 1.35
    return np.where(x < 8.5, go, back)
def wheelX(x):
    x = np.asarray(x, float); t0, T, x0, D = 4.3, 1.75, -2.3, 1.15; v = 2 * D / T
    u = np.minimum(1, (x - t0) / T)
    w = np.where(x < t0, x0 - v * (t0 - x), x0 + D * (1 - (1 - u) ** 2))
    return w - .012 * np.sin(np.pi * sat((x - 6.05) / .45))

def lowpass(x, fc):
    """One-pole low-pass with a per-sample cutoff (array or scalar)."""
    fc = np.broadcast_to(np.asarray(fc, float), x.shape)
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc); y[i] = acc
    return y
def lp_fixed(x, fc, order=1):
    for _ in range(order):
        a = 1 - np.exp(-2 * np.pi * fc / SR)
        # fast IIR via scipy-free cumulative approach: use frequency domain instead
        X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
        X /= (1 + 1j * f / fc); x = np.fft.irfft(X, len(x))
    return x
def hp_fixed(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (1j * f / fc) / (1 + 1j * f / fc); return np.fft.irfft(X, len(x))
def bandpass(x, lo, hi): return lp_fixed(hp_fixed(x, lo), hi, 2)

L = np.zeros(N); R = np.zeros(N)
def add(sig, pan, start=0):
    """pan -1 left .. +1 right, equal power."""
    a = (pan + 1) * np.pi / 4
    end = min(N, start + len(sig)); sig = sig[:end - start]
    L[start:end] += sig * np.cos(a); R[start:end] += sig * np.sin(a)

# --- rain: a wide wash plus close drops on stone ---
for ch in (0, 1):
    n = rng.standard_normal(N)
    wash = bandpass(n, 300, 7000) * .028 + lp_fixed(n, 500, 2) * .03
    (L if ch == 0 else R)[:] += wash
for k in range(int(DUR * 140)):
    s = int(rng.uniform(0, N - 2000)); f = rng.uniform(2500, 7000)
    n = int(SR * .006); e = np.exp(-np.arange(n) / (SR * .0012))
    tick = np.sin(2 * np.pi * f * np.arange(n) / SR + rng.uniform(0, 6)) * e * rng.uniform(.004, .02)
    add(tick, rng.uniform(-.9, .9), s)

# --- the two drips from the wire into the near puddles (rain.hpp rainRipple) ---
def plip(gain):
    n = int(SR * .09); tt = np.arange(n) / SR
    f = 900 * (1 + 1.6 * tt / .09)          # a bubble rising in pitch
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-tt / .018) + .4 * rng.standard_normal(n) * np.exp(-tt / .003)) * gain
for side, pan in ((1, .25), (-1, -.3)):
    for n_ in range(-1, 10):
        hit = (n_ - .39 * side) / .717
        if 0 <= hit < DUR - .1: add(plip(.05), pan, int(hit * SR))

# --- tram: motor, rail joints, wheel squeal on the curve; level and tone by distance ---
s_t = tramS(t); z = 25 + np.maximum(s_t, 0)          # metres down the street
v = np.gradient(s_t, 1 / SR); speed = np.abs(v)
dist = np.hypot(z, 1.6)
gain = 9.0 / dist
bright = 300 + 9000 / dist                           # air and rain dull the far tram
motor_f = 70 + 34 * speed
ph = 2 * np.pi * np.cumsum(motor_f) / SR
motor = (np.sin(ph) + .5 * np.sin(2 * ph) + .25 * np.sin(3.02 * ph)) * S(.3, 2.5, speed)
hum = rng.standard_normal(N)
rumble = lp_fixed(hum, 120, 2) * 3 * S(.2, 3, speed)
tram = lowpass((motor * .12 + rumble) * gain, bright)
# Rail joints every 9 m: a pair of knocks for each bogie (3.05 m either side of centre).
travel = s_t
joints = []
for j in range(-2, 9):
    for off in (-3.05 - .9, -3.05, 3.05 - .9, 3.05):
        target = j * 9 + off
        cross = np.nonzero(np.diff(np.sign(travel - target)))[0]
        joints += [(c, speed[c]) for c in cross if speed[c] > .4]
for c, sp_ in joints:
    n = int(SR * .08); tt = np.arange(n) / SR
    knock = (np.sin(2 * np.pi * 210 * tt) * .6 + rng.standard_normal(n) * .5) * np.exp(-tt / .012)
    knock = lp_fixed(np.pad(knock, (0, 1024)), 1200)[:n] * min(1, sp_ / 4)
    tram[c:c + n] += knock[:max(0, min(n, N - c))] * gain[c] * .5
add(tram, .3)

# --- tram bell: two strokes leaving, two strokes coming back ---
def bell(g, d):
    n = int(SR * 2.2); tt = np.arange(n) / SR; f0 = 1180
    b = sum(a * np.sin(2 * np.pi * f0 * r * tt) * np.exp(-tt / dec)
            for r, a, dec in ((1, 1, .9), (2.01, .45, .5), (2.76, .35, .35), (5.4, .15, .15)))
    b *= 1 - np.exp(-tt / .001)
    return lp_fixed(b, 9000 / d + 900) * g
for when in (.12, .42):
    add(bell(.05, 26), .25, int(when * SR))
for when in (8.18, 8.46):
    add(bell(.04, 58), .1, int(when * SR))

# --- signal relay changing to green (8.42 s) ---
n = int(SR * .03); tt = np.arange(n) / SR
relay = (rng.standard_normal(n) * np.exp(-tt / .002) + np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt / .006)) * .02
add(hp_fixed(np.pad(relay, (0, 2000)), 800)[:n], .55, int(8.42 * SR))
# A faint electrical buzz as the near headlamp stutters on (8.02-8.4 s).
on = S(8.02, 8.09, t) * (t < 8.45)
flick = .35 + .65 * S(.2, .6, (t * 11.3) % 1)
buzz = np.sign(np.sin(2 * np.pi * 100 * t)) * .006 * on * (t < 8.4) * flick
add(lp_fixed(buzz, 2500), .1)

# --- bicycle: freewheel ticks, tyre on wet stone, puddle, brake, settle ---
wx = wheelX(t); wv = np.gradient(wx, 1 / SR); wsp = np.abs(wv)
pan_b = np.clip(wx / 1.6, -1, 1)
rev = np.cumsum(wsp) / SR / (2 * np.pi * .335)       # wheel revolutions
clicks = np.nonzero(np.diff(np.floor(rev * 36)))[0]  # 36-point freewheel on the coasting rear hub
for c in clicks:
    if t[c] > 6.0: break
    n = int(SR * .004); tt = np.arange(n) / SR
    k = np.sin(2 * np.pi * 5200 * tt) * np.exp(-tt / .0007) * .05 * min(1, wsp[c])
    add(k, pan_b[c] - .3, c)
in_pool = np.exp(-((wx + .8) * 1.45) ** 2)           # the puddle laid in main.cpp
hiss = bandpass(rng.standard_normal(N), 700, 5500) * wsp * (.05 + .22 * in_pool) * (t > 3.6)
swish = bandpass(rng.standard_normal(N), 250, 1400) * wsp * in_pool * .25 * (t > 3.6)
bike = hiss + swish
# Brake: a short damp rub, then a small squeak just before the stop.
brake = S(5.55, 5.7, t) * (1 - S(6.0, 6.08, t))
squeak_f = 2150 + 90 * np.sin(2 * np.pi * 7 * t)
sq = np.sin(2 * np.pi * np.cumsum(squeak_f) / SR) * brake * S(5.8, 5.95, t) * .012
rub = bandpass(rng.standard_normal(N), 1500, 4000) * brake * .02
bike += sq + rub
# Settle back on the brake and the frame creaks once.
n = int(SR * .12); tt = np.arange(n) / SR
creak = np.sin(2 * np.pi * (180 + 60 * tt / .12) * tt) * np.exp(-tt / .04) * .03
bike[int(6.1 * SR):int(6.1 * SR) + n] += creak
# Pan the bicycle in blocks to follow the wheel across the frame.
blk = 2400
for i in range(0, N, blk):
    add(bike[i:i + blk], float(pan_b[i]) * .9 - .1, i)

# --- a small room: short street reverb on everything ---
ir_n = int(SR * 1.4); tt = np.arange(ir_n) / SR
ir = rng.standard_normal(ir_n) * np.exp(-tt / .35) * (tt > .012)
ir = lp_fixed(ir, 3500); ir /= np.sqrt(np.sum(ir ** 2))
def conv(x, h):
    m = len(x) + len(h); F = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(h, F), F)[:len(x)]
L2 = L + .18 * conv(L, ir); R2 = R + .18 * conv(R, ir)
mix = np.stack([L2, R2], 1)
mix *= S(0, .25, t)[:, None] * (1 - S(11.6, 12, t))[:, None]
peak = np.max(np.abs(mix)); mix *= .5 / peak     # about -6 dBFS peak
out = (mix * 32767).astype('<i2')
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'out/sound.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
print('peak scale', 0.5 / peak)
