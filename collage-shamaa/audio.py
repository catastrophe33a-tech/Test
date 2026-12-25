"""Loudness, hits and beats of the soundtrack at 30 fps -> assets/audio.json. Usage: python3 audio.py MIX.wav"""
import sys, json, numpy as np, librosa
from pathlib import Path
y, sr = librosa.load(sys.argv[1], sr=22050, mono=True); hop = 735; n = int(np.ceil(len(y)/hop))
fit = lambda v: np.pad(v, (0, max(0, n-len(v))))[:n]
rms = fit(librosa.feature.rms(y=y, frame_length=2048, hop_length=hop)[0]); db = librosa.amplitude_to_db(rms, ref=rms.max())
env = np.clip((db+30)/28, 0, 1); env = np.convolve(env, [.2, .6, .2], 'same')
o = fit(librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)); o = np.clip(o/np.percentile(o, 97), 0, 1)**1.4
k = np.zeros(n); v = 0
for i in range(n): v = max(o[i], v*.80); k[i] = v
_, b = librosa.beat.beat_track(y=y, sr=sr, hop_length=256, units='time')
json.dump(dict(dur=len(y)/sr, env=env.round(3).tolist(), kick=k.round(3).tolist(), beats=np.round(b, 2).tolist()), open(Path(__file__).parent/'assets/audio.json', 'w'))
print(len(y)/sr, n, b.round(2))
