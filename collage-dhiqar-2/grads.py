"""Three plain grey gradients (light from a corner, light from below, smoke) that Photoshop then prints as dots: src/plates/grads.png"""
import os
import numpy as np
from PIL import Image
W, H = 1080, 1920
y, x = np.mgrid[0:H, 0:W].astype(float)


def noise(scale, seed):
    s = np.random.default_rng(seed).random((max(2, int(H / scale)), max(2, int(W / scale))))
    return np.asarray(Image.fromarray((s * 255).astype('uint8')).resize((W, H), Image.BICUBIC), float) / 255


corner = np.clip(1 - np.hypot(x / 1500, (y - 1920) / 1750), 0, 1) ** 1.25
below = np.clip((y - 620) / 1300, 0, 1) ** 1.5
smoke = np.clip((.5 * noise(420, 3) + .3 * noise(200, 5) + .2 * noise(90, 8) - .34) / .42, 0, 1) * np.clip(1.15 - abs(y - 960) / 1150, 0, 1)
out = np.concatenate([corner, below, smoke], 1) * 232 + 6
os.makedirs('src/plates', exist_ok=True)
Image.fromarray(out.clip(0, 255).astype('uint8')).convert('RGB').save('src/plates/grads.png')
