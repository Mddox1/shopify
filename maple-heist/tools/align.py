"""Word timings for a narration without a speech-to-text service.

usage: python3 tools/align.py voice/voice.wav      -> voice/words.json (then run tools/cues.py)

How: the script's estimated timeline (tools/cues.py estimate) is stretched over the audio's speech span, then every
sentence / clause break is snapped to the nearest real pause found in the audio (an RMS envelope below a threshold for
>= 0.16 s), in order, and the words between two anchors are spread by their syllable weights. Good to ~0.1 s on clean
narration, which is what the picture needs (reactions land 2 frames before their word). Hand-fix outliers after."""
import json, re, sys, pathlib, subprocess
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parent.parent


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32), 16000


def tokens():
    s = (ROOT / "SCRIPT.md").read_text().split("## Voice-over", 1)[1].split("\n", 1)[1].strip()
    out = []
    for para in [p for p in s.split("\n\n") if p.strip()]:
        toks = para.split()
        for i, tok in enumerate(toks):
            w = re.sub(r"[^\w'’-]", "", tok)
            if not w:
                continue
            syl = 4 if w.isdigit() else max(1, len(re.findall(r"[aeiouy]+", w.lower())))
            brk = 0.6 if tok.endswith(("…", "...")) else 0.45 if tok[-1] in ".!?" else 0.2 if tok[-1] in ",:;" else 0.0
            if i == len(toks) - 1:
                brk += 0.3
            out.append({"word": w, "syl": syl, "brk": brk})
    return out


def pauses(x, sr, min_gap=0.16):
    hop = int(0.01 * sr)
    rms = np.sqrt(np.convolve(x ** 2, np.ones(hop * 3) / (hop * 3), "same")[::hop] + 1e-12)
    db = 20 * np.log10(rms)
    speech = db > (np.percentile(db, 95) - 32)
    on = np.flatnonzero(speech)
    t0, t1 = on[0] * 0.01, on[-1] * 0.01
    gaps, run = [], None
    for i, s in enumerate(speech):
        if not s and run is None:
            run = i
        elif s and run is not None:
            if (i - run) * 0.01 >= min_gap and run * 0.01 > t0:
                gaps.append((run * 0.01, i * 0.01))
            run = None
    return t0, t1, gaps


def main(path):
    x, sr = load(path)
    t0, t1, gaps = pauses(x, sr)
    T = tokens()
    # estimated timeline: syllable time + break time, scaled to the speech span
    est, t = [], 0.0
    for w in T:
        d = 0.11 + 0.085 * w["syl"]
        est.append([t, t + d]); t += d + 0.045 + w["brk"]
    k = (t1 - t0) / est[-1][1]
    est = [[t0 + a * k, t0 + b * k] for a, b in est]
    # anchors: each break snaps to the nearest unused pause after the previous anchor (within 1.2 s)
    anchors = [(-1, t0)]
    gi = 0
    for i, w in enumerate(T[:-1]):
        if w["brk"] < 0.2:
            continue
        guess = (est[i][1] + est[i + 1][0]) / 2
        best, bd = None, 1.2
        for j in range(gi, len(gaps)):
            d = abs((gaps[j][0] + gaps[j][1]) / 2 - guess)
            if d < bd:
                best, bd = j, d
        if best is not None:
            anchors.append((i, gaps[best][0], gaps[best][1]))
            gi = best + 1
    anchors.append((len(T) - 1, t1, t1))
    out, prev_i, prev_t = [], -1, t0
    for a in anchors[1:]:
        i, end = a[0], a[1]
        seg = T[prev_i + 1: i + 1]
        wts = np.array([0.11 + 0.085 * w["syl"] for w in seg])
        span = max(0.05, end - prev_t)
        gap = 0.04
        dur = wts / wts.sum() * (span - gap * (len(seg) - 1))
        tt = prev_t
        for w, d in zip(seg, dur):
            out.append({"word": w["word"], "start": round(tt, 3), "end": round(tt + d, 3)})
            tt += d + gap
        prev_i, prev_t = i, (a[2] if len(a) > 2 else end)
    (ROOT / "voice" / "words.json").write_text(json.dumps(out, indent=1))
    print(f"{len(out)} words, speech {t0:.2f}-{t1:.2f} s, {len(gaps)} pauses, {len(anchors) - 2} anchors")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else str(ROOT / "voice" / "voice.wav"))
