"""List single-frame outliers (torn/odd frames) in a video: python3 tools/tears.py video.mp4"""
import subprocess, sys, numpy as np
w, h = 270, 480
p = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
a = np.frombuffer(p, np.uint8).reshape(-1, h, w).astype(float)
d = np.abs(np.diff(a, axis=0)).mean(axis=(1, 2))
odd = [i for i in range(1, len(a) - 1) if np.abs(a[i - 1] - a[i + 1]).mean() * 3 + 0.5 < min(d[i - 1], d[i])]
print(len(a), "frames,", len(odd), "odd:", odd)
