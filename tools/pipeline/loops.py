"""What a place sounds like while nobody is doing anything: beds that go round and round (src/view/air.ts plays them).
Wind, fire and the hum of an aura are made here out of noise; water, crickets, forest and the crowd are recordings (public/audio/CREDITS.txt).
Usage: python tools/pipeline/loops.py   (needs numpy, ffmpeg)"""
import os, subprocess, numpy as np
SR, OUT, HOME = 32000, 'public/audio', os.path.expanduser('~')
FF = next((p for p in (f'{HOME}/Downloads/yt-dlp interface/ffmpeg.exe',) if os.path.exists(p)), 'ffmpeg')
RAW = f'{HOME}/fowl-play/assets/music_raw'
rng = np.random.default_rng(7)

def shaped(secs, curve):
    """Noise with any spectrum, and no seam: it is built round a circle."""
    n = int(secs * SR); f = np.fft.rfftfreq(n, 1 / SR); s = rng.normal(size=len(f)) + 1j * rng.normal(size=len(f))
    x = np.fft.irfft(s * curve(np.maximum(f, 0.06)), n); return x / np.abs(x).max()
def slow(secs, hz, lo, hi):
    x = shaped(secs, lambda f: np.where(f < hz, 1.0, 0)); x = (x - x.min()) / (x.max() - x.min()); return lo + (hi - lo) * x
band = lambda c, w: (lambda f: np.exp(-(np.log2(f / c) / w) ** 2) / np.sqrt(f))
def pops(secs, rate, lo, hi, decay, tight=1.0):
    """Small hard cracks at random moments, each a burst of bright noise that dies at once."""
    n = int(secs * SR); x = np.zeros(n)
    for at in rng.integers(0, n, int(secs * rate)):
        k = int(SR * decay * rng.uniform(0.4, 1.8)); t = np.arange(k) / SR; b = rng.normal(size=k) * np.exp(-t / (decay * 0.22)); b = np.diff(b, prepend=0) * tight + b * (1 - tight)
        x[(at + np.arange(k)) % n] += b * rng.uniform(lo, hi) ** 2
    return x
def wind(s=14):
    low = shaped(s, band(210, 1.1)) * slow(s, 0.5, 0.35, 1); whistle = shaped(s, band(760, 0.3)) * slow(s, 0.7, 0, 1) ** 2.5; air = shaped(s, band(2600, 0.9)) * slow(s, 0.9, 0.1, 0.8)
    return low + 0.42 * whistle + 0.16 * air
def fire(s=11): return shaped(s, band(150, 1.2)) * slow(s, 5, 0.5, 1) * 0.8 + shaped(s, band(1500, 1.2)) * slow(s, 3, 0.2, 0.6) * 0.3 + pops(s, 16, 0.2, 0.9, 0.012, 0.6) * 0.5
def aura(s=8):
    """A big transformer about to give up: a low hum that beats against itself, air tearing on top, and no two arcs alike."""
    t = np.arange(int(s * SR)) / SR; hum = sum(np.tanh(2.2 * np.sin(2 * np.pi * h * t + 0.6 * np.sin(2 * np.pi * 0.5 * t))) * a for h, a in ((55, 0.5), (110.5, 0.32), (165, 0.14)))
    tear = shaped(s, band(3400, 0.8)) * slow(s, 26, 0, 1) ** 4; arcs = np.zeros(len(t))
    for at in rng.integers(0, len(t), int(s * 5)):
        k = int(SR * rng.uniform(0.04, 0.16)); q = np.arange(k) / SR; buzz = np.sign(np.sin(2 * np.pi * rng.uniform(90, 160) * q)) * rng.normal(size=k); arcs[(at + np.arange(k)) % len(t)] += buzz * np.exp(-q * 14) * rng.uniform(0.2, 0.8)
    return hum * 0.5 * slow(s, 7, 0.6, 1) + tear * 1.1 + np.diff(arcs, prepend=0) * 0.22 + pops(s, 40, 0.1, 0.7, 0.004) * 0.3
def cheer(s=2.6):
    """A hall full of people when somebody goes down: many voices, each with its own two vowels."""
    n = int(s * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for _ in range(70):
        f0 = rng.uniform(130, 330); g = 2 ** (np.cumsum(rng.normal(size=n)) / SR * 6 + 0.25 * np.sin(np.pi * t / s)); ph = 2 * np.pi * np.cumsum(f0 * g) / SR; v = sum(np.sin(ph * h) / h * np.exp(-((f0 * h - rng.choice([650, 800, 550])) / 420) ** 2) for h in range(1, 9))
        x += np.roll(v, 0) * np.clip((t - rng.uniform(0, 0.25)) * 7, 0, 1) * rng.uniform(0.4, 1)
    noise = shaped(s, band(1500, 1.0)) * np.abs(x).max() * 0.9; return (x + noise) * np.clip(t * 6, 0, 1) * np.clip((s - t) / 1.5, 0, 1) ** 1.3
def zap(s, seed):
    r = np.random.default_rng(seed); n = int(s * SR); t = np.arange(n) / SR; f = r.uniform(70, 130); gate = (np.cumsum(r.random(n) < 90 / SR) % 2) * 0.8 + 0.2
    x = r.normal(size=n) * (0.35 + 0.65 * (np.sin(2 * np.pi * f * t * (1 + 0.4 * t)) > 0.2)) * gate * np.exp(-t * (5 / s)); snap = r.normal(size=n) * np.exp(-t * 260) * 2.2
    return np.diff(x, prepend=0) * 0.8 + x * 0.35 + snap + np.sin(2 * np.pi * 62 * t) * np.exp(-t * 16) * 1.2

def save(name, x, rate='72k'):
    x = x - x.mean(); x = np.tanh(x / (np.sqrt((x ** 2).mean()) * 5.5)); x = x / np.abs(x).max() * 0.8
    subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', rate, '-map_metadata', '-1', f'{OUT}/{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True); print(name, f'{len(x)/SR:.1f} s', os.path.getsize(f'{OUT}/{name}.mp3') // 1024, 'KB')
def take(name, src, secs, skip=0, af='highpass=f=60'):
    raw = subprocess.run([FF, '-v', 'error', '-ss', str(skip), '-i', src, '-t', str(secs), '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; save(name, np.frombuffer(raw, np.float32).copy())

if __name__ == '__main__':
    save('loop-wind', wind()); save('loop-fire', fire()); save('loop-aura', aura())
    for i in range(5): save(f'zap{i}', zap((0.16, 0.22, 0.34, 0.12, 0.5)[i], 20 + i), '96k')
    save('cheer0', cheer())
    take('loop-water', f'{RAW}/downloaded/oga_water_slime/loop_water_01.ogg', 14); take('loop-bubbles', f'{RAW}/downloaded/oga_water_slime/loop_bubbles_1.ogg', 9)
    take('loop-forest', f'{RAW}/sounds/cozy-sfx-sampler/nature/forest-day-10s.wav', 10)
    take('loop-night', f'{HOME}/fowl-play/assets/sounds/ambience/night_crickets_2.ogg', 11); take('loop-crowd', f'{HOME}/fowl-play/assets/sounds/ambience/market_crowd.ogg', 18, 1)
