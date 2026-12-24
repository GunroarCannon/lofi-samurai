"""The songs (CREDITS.txt says who made them): trimmed, made to go round without a seam or to end by themselves,
brought to one loudness, and written twice: .ogg, and .m4a for old iPhones. src/view/audio.ts plays them, and its SONGS table
has to say the same as `loop` below.
Usage: python tools/pipeline/songs.py [name ...]   (needs numpy, scipy, ffmpeg; reads the downloads as they came from OpenGameArt)"""
import os, re, subprocess, sys, zipfile, numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import resample_poly
SR, OUT, DOWN = 44100, 'public/audio', os.path.expanduser('~/Downloads')
FF = next((p for p in (os.path.expanduser('~/Downloads/yt-dlp interface/ffmpeg.exe'),) if os.path.exists(p)), 'ffmpeg')
LOUD, PEAK = -16.0, -2.4   # LUFS; dB, a little under the -1.5 that is allowed, because an encoder adds some

# start, end: seconds of the recording. cut: (from, to), two moments that sound the same; what is between them is left out.
# A song without a loop ends where it last was louder than `floor` (dB under its own loudness), and fades over `fade` seconds up to there.
# loop: (where the round begins, how long it is) in the finished file. The file goes on for a moment after the end of the round with
# its beginning, and has a moment of its end before: the player may jump a little early or late, and it still fits.
SONGS = {
    'samurai': dict(src='Samurai.mp3', kbps=96),
    'airyluvs': dict(src='oga_japanese_hacks.mp3', start=1.9, kbps=88),
    # eight quiet bars of wind before it begins are left out; 28 bars of 140 beats a minute go round
    'nights': dict(src='samurai-nights-by-majadroid (1).zip', part='Samurai-Nights-Demo.mp3', start=13.7093, loop=(2.72, 48.0), kbps=96),
    # two bars of a clock before it hits; then 32 bars of 120
    'dojo': dict(src='DojoBattle.mp3', start=4.0, loop=(8.0, 64.0), kbps=96),
    # 32 bars out of the middle, where the big drums play
    'taiko': dict(src='taiko-drums.ogg', start=102.857, loop=(0.1, 54.857), kbps=88),
    # twelve bars; the thirteenth is the end of the recording
    'champloo': dict(src='Audio_004_lowpass.ogg', loop=(0.1, 32.914), kbps=96),
    # forty bars of 150 beats a minute, after the silence its encoder put in front
    'dance': dict(src='s6.mp3', start=1057 / SR, loop=(0.1, 64.0), kbps=96),
    'blackmoor': dict(src='Blackmoor Ninjas.zip', part='Blackmoor Ninjas.mp3', cut=(13.383, 41.6183), kbps=96),
    'notebook': dict(src='gods_notebook_-_main_theme.mp3', start=0.12, cut=(83.8, 135.0), fade=3.0, floor=-13, kbps=96),
    'death': dict(src='Death of a Ninja (Game Over).mp3', fade=0.8, kbps=96),
}

def read(s):
    path = f"{DOWN}/{s['src']}"; data = None
    if s.get('part'):
        z = zipfile.ZipFile(path); data = z.read(next(n for n in z.namelist() if n.split('/')[-1] == s['part']))
    raw = subprocess.run([FF, '-v', 'error', '-i', '-' if data else path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], input=data, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
def blend(a, b, n):
    """The end of a runs into the beginning of b over n samples."""
    k = np.linspace(0, 1, n)[:, None]; return np.concatenate([a[:-n], a[-n:] * (1 - k) + b[:n] * k, b[n:]])
def nearest(m, a, b, w=22050, r=600):
    """b, moved by up to r samples to where the wave fits a best."""
    p = m[a - w:a + w].mean(1); return b + max(range(-r, r + 1), key=lambda d: float(p @ m[b + d - w:b + d + w].mean(1)))
def limit(x, top):
    """Nothing over the top, heard as little as possible: the gain dips before a peak and comes back after it."""
    peak = np.abs(resample_poly(x, 4, 1, axis=0)).reshape(len(x), 4, 2).max((1, 2)); w = 2 * (SR // 100) + 1
    g = minimum_filter1d(np.minimum(1, top / np.maximum(peak, 1e-9)), w); return x * uniform_filter1d(uniform_filter1d(g, w // 2), w // 2)[:, None]
def measure(args, data=None):
    log = subprocess.run([FF, '-hide_banner', '-nostats', *args, '-af', 'ebur128=peak=true', '-f', 'null', '-'], input=data, capture_output=True).stderr.decode(errors='replace')
    end = log[log.rindex('Summary:'):]; return float(re.search(r'I:\s+(-?[\d.]+)', end)[1]), float(re.search(r'Peak:\s+(-?[\d.]+)', end)[1])
WAV = ['-f', 'f32le', '-ar', str(SR), '-ac', '2']

def make(name, s):
    x = read(s); lead = int(s.get('start', 0) * SR); x = x[lead:]
    if 'cut' in s:
        a, b = (int((t - s.get('start', 0)) * SR) for t in s['cut']); b = nearest(x, a, b); n = int(0.06 * SR); x = blend(x[:a + n // 2], x[b - n // 2:], n)
    if 'loop' in s:
        at, long = (round(t * SR) for t in s['loop']); more, n = int(0.35 * SR), int(0.04 * SR)
        first = at - int(0.1 * SR)   # from here on every round is the same as the one before
        # the round ends in what stands before its own beginning, and then begins again
        body = x[:first + long + n]; again = x[first:first + long + more]
        x = blend(body, again, n)[:first + long + more] if first else blend(x[:long + n], x[:more + n], n)[:long + more]
    else:
        env = np.sqrt(np.maximum(0, uniform_filter1d((x ** 2).mean(1), SR // 4))); last = np.nonzero(env > np.sqrt((x ** 2).mean()) * 10 ** (s.get('floor', -20) / 20))[0][-1]
        x = x[:last + SR // 5]; n = int(s.get('fade', 1.6) * SR); x[-n:] *= (np.cos(np.linspace(0, np.pi, n)) / 2 + 0.5)[:, None]
        n = SR // 100; x[:n] *= np.linspace(0, 1, n)[:, None]
    gain = 0.0
    for _ in range(4):
        y = limit(x * 10 ** (gain / 20), 10 ** (PEAK / 20)); loud, _ = measure([*WAV, '-i', '-'], y.astype(np.float32).tobytes()); gain += LOUD - loud
    if 'loop' in s:   # whatever the limiter did, the two ends stay one and the same
        first = at - int(0.1 * SR); y[first + long:first + long + more] = y[first:first + more]
    for kind, codec in (('ogg', ['-c:a', 'libvorbis', '-b:a', f"{s['kbps']}k"]), ('m4a', ['-c:a', 'aac', '-b:a', '112k' if len(x) < 80 * SR else '96k', '-movflags', '+faststart'])):
        file = f'{OUT}/{name}.{kind}'; subprocess.run([FF, '-v', 'error', '-y', *WAV, '-i', '-', *codec, '-map_metadata', '-1', file], input=y.astype(np.float32).tobytes(), check=True)
        loud, peak = measure(['-i', file]); back = np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', file, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
        seam = ''
        if 'loop' in s:   # how far the two ends are apart after the encoder, against how loud it is there
            w = int(0.05 * SR); a, b = back[at - w:at + 4 * w], back[at + long - w:at + long + 4 * w]; seam = f'  seam {10 * np.log10(((a - b) ** 2).mean() / (a ** 2).mean() + 1e-9):.0f} dB'
        print(f'{file:28} {len(back) / SR:7.2f} s  {os.path.getsize(file) / 1024:5.0f} KB  {loud:6.1f} LUFS  {peak:5.1f} dBTP  gain {gain:+.1f}{seam}', flush=True)

if __name__ == '__main__':
    for name in sys.argv[1:] or SONGS: make(name, SONGS[name])
