"""
Turns a product photo into a collection image in the house style: the photo is upscaled 4x (Real-ESRGAN x4plus),
the pastry is cut out of its background (rembg, u2net), and it is set on the site's plinth and dark studio
backdrop at 1536 x 1920 (4:5), with a contact shadow and a warm grade. The result goes to
assets-src/images/<slot>.jpg; run `npm run images` afterwards.

Needs Python 3.10+ and:  pip install torch pillow numpy scipy rembg onnxruntime
The Real-ESRGAN weights (64 MB) are downloaded once to ~/.cache/bakeology/ and checked against their SHA-256;
rembg fetches its u2net model on first use.

  python scripts/product-photo.py photo.jpg collection-01
  python scripts/product-photo.py photo.jpg collection-04 --width 0.58 --base 0.62
  python scripts/product-photo.py top-down.jpg collection-06 --height 0.45 --base 0.5 --plinth 0.5 --exposure 1.1

Framing: --width (or --height) is the share of the image the pastry spans; --base is where its foot sits on the
plinth (0 = centre, 1 = front edge); --plinth is the plinth's ellipse ratio (0.34 for a low camera, 0.5 for a
photo taken from above); --exposure brightens (>0.94) or darkens it.
"""
import argparse
import hashlib
import os
import urllib.request

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEIGHTS_URL = 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth'
WEIGHTS_SHA256 = '4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1'
W, H = 1536, 1920


# ---------- Real-ESRGAN x4plus (RRDBNet) ----------
class RDB(nn.Module):
    def __init__(self, nf=64, gc=32):
        super().__init__()
        self.conv1 = nn.Conv2d(nf, gc, 3, 1, 1)
        self.conv2 = nn.Conv2d(nf + gc, gc, 3, 1, 1)
        self.conv3 = nn.Conv2d(nf + 2 * gc, gc, 3, 1, 1)
        self.conv4 = nn.Conv2d(nf + 3 * gc, gc, 3, 1, 1)
        self.conv5 = nn.Conv2d(nf + 4 * gc, nf, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        x1 = self.lrelu(self.conv1(x))
        x2 = self.lrelu(self.conv2(torch.cat((x, x1), 1)))
        x3 = self.lrelu(self.conv3(torch.cat((x, x1, x2), 1)))
        x4 = self.lrelu(self.conv4(torch.cat((x, x1, x2, x3), 1)))
        return self.conv5(torch.cat((x, x1, x2, x3, x4), 1)) * 0.2 + x


class RRDB(nn.Module):
    def __init__(self, nf=64, gc=32):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = RDB(nf, gc), RDB(nf, gc), RDB(nf, gc)

    def forward(self, x):
        return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x


class RRDBNet(nn.Module):
    def __init__(self, nb=23, nf=64, gc=32):
        super().__init__()
        self.conv_first = nn.Conv2d(3, nf, 3, 1, 1)
        self.body = nn.Sequential(*[RRDB(nf, gc) for _ in range(nb)])
        self.conv_body = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_up1 = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_up2 = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_hr = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_last = nn.Conv2d(nf, 3, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        feat = self.conv_first(x)
        feat = feat + self.conv_body(self.body(feat))
        feat = self.lrelu(self.conv_up1(F.interpolate(feat, scale_factor=2, mode='nearest')))
        feat = self.lrelu(self.conv_up2(F.interpolate(feat, scale_factor=2, mode='nearest')))
        return self.conv_last(self.lrelu(self.conv_hr(feat)))


def weights_path():
    path = os.path.join(os.path.expanduser('~'), '.cache', 'bakeology', 'RealESRGAN_x4plus.pth')
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        print('downloading Real-ESRGAN x4plus weights (64 MB)…')
        urllib.request.urlretrieve(WEIGHTS_URL, path + '.part')
        os.replace(path + '.part', path)
    with open(path, 'rb') as f:
        if hashlib.sha256(f.read()).hexdigest() != WEIGHTS_SHA256:
            raise SystemExit(f'{path} does not match the published checksum; delete it and run again')
    return path


def upscale(img):
    """4x super-resolution; skipped for photos already at least 1600 px wide."""
    if img.width >= 1600:
        return img
    net = RRDBNet()
    state = torch.load(weights_path(), map_location='cpu', weights_only=True)
    net.load_state_dict(state.get('params_ema', state), strict=True)
    net.eval()
    x = torch.from_numpy(np.asarray(img, np.float32) / 255).permute(2, 0, 1)[None]
    with torch.inference_mode():
        y = net(x).clamp_(0, 1)[0].permute(1, 2, 0).numpy()
    return Image.fromarray((y * 255 + 0.5).astype(np.uint8))


# ---------- drawing helpers ----------
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def full(h):
    return np.broadcast_to(hexc(h), (H, W, 3))


def mix(a, b, t):
    return a * (1 - np.clip(t, 0, 1)[..., None]) + b * np.clip(t, 0, 1)[..., None]


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def over(base, rgb, a):
    a = np.clip(a, 0, 1)[..., None]
    return base * (1 - a) + rgb * a


def ellipse_dist(cx, cy, rx, ry):
    """Approximate signed pixel distance to an ellipse (negative inside)."""
    dx, dy = xx - cx, yy - cy
    e = (dx / rx) ** 2 + (dy / ry) ** 2
    g = 2 * np.sqrt((dx / rx ** 2) ** 2 + (dy / ry ** 2) ** 2) + 1e-6
    return (e - 1) / g


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255


# ---------- the scene ----------
def backdrop():
    v = yy / H
    col = mix(full('#2f231b'), full('#1d140f'), smooth(0.0, 0.62, v))
    col = mix(col, full('#120c09'), smooth(0.62, 1.0, v))
    r = np.sqrt(((xx - W * 0.5) / (W * 0.62)) ** 2 + ((yy - H * 0.44) / (H * 0.42)) ** 2)
    col = col + hexc('#3a2416')[None, None] * (np.exp(-r * r * 2.2) * 0.55)[..., None]  # warm key light
    rv = np.sqrt(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H * 0.5) / (H * 0.7)) ** 2)
    return col * (1 - 0.35 * smooth(0.6, 1.35, rv))[..., None]  # vignette


def plinth(col, cx, cy, rx, ry, depth):
    fs = ellipse_dist(cx, cy + depth + ry * 0.25, rx * 1.08, ry * 0.75)
    col = over(col, hexc('#060403'), (1 - smooth(-ry * 0.9, ry * 0.5, fs)) * 0.55)  # floor shadow
    u = np.clip((xx - cx) / rx, -1, 1)
    half = ry * np.sqrt(1 - u * u)
    side_a = (1 - smooth(-1.5, 1.5, np.abs(xx - cx) - rx)) * smooth(-1, 1, (cy + half + depth) - yy) * smooth(-1, 1, yy - (cy - half))
    shade = 0.55 + 0.45 * (1 - (xx - (cx - rx)) / (2 * rx))  # lit from the left
    side = mix(full('#1b120d'), full('#2a1c14'), shade - 0.5) * (1 - 0.45 * smooth(0, depth, yy - (cy + half)))[..., None]
    col = over(col, side, side_a)
    d = ellipse_dist(cx, cy, rx, ry)
    rf = np.sqrt(((xx - cx + rx * 0.15) / rx) ** 2 + ((yy - cy + ry * 0.2) / ry) ** 2)
    col = over(col, mix(full('#3d2a1f'), full('#24180f'), smooth(0.1, 1.05, rf)), 1 - smooth(-1.2, 1.2, d))
    ring = np.exp(-((d + 2.2) / 1.6) ** 2)  # gold filet on the rim, brighter where the light catches it
    glint = 0.55 + 0.45 * np.clip(1 - np.abs(np.arctan2(yy - cy, xx - cx) + 2.3) / 1.4, 0, 1)
    return over(col, mix(full('#9c7a43'), full('#ecd3a0'), glint), ring * 0.95)


def cutout(img):
    from rembg import new_session, remove

    mask = remove(img, session=new_session('u2net'), only_mask=True, post_process_mask=True)
    rgb = np.asarray(img, np.float32) / 255
    a = smooth(0.08, 0.92, blur(np.asarray(mask, np.float32) / 255, 1.2))
    # near the silhouette, drop what is not pastry: a dark plate (neutral or bluish) and paper (light, neutral).
    # Pastry and chocolate are warm (red well above blue); highlights inside are left alone.
    inside = a > 0.5
    band = ndimage.distance_transform_edt(inside) < 0.018 * max(rgb.shape)
    warm = rgb[..., 0] - rgb[..., 2]
    lum = rgb.mean(axis=2)
    junk = ndimage.binary_opening(band & ((warm < 0.0) | ((warm < 0.06) & ((lum < 0.5) | (lum > 0.8)))), iterations=2)
    keep = inside & ~junk
    lab, n = ndimage.label(keep)
    if n > 1:
        keep = lab == 1 + int(np.argmax(ndimage.sum(keep, lab, range(1, n + 1))))
    a = np.minimum(a, blur(ndimage.binary_fill_holes(keep).astype(np.float32), 1.4))
    # take the background colour out of the soft edge (no light halo on the dark backdrop)
    bg = np.median(rgb[a < 0.02], axis=0) if (a < 0.02).any() else np.ones(3, np.float32)
    k = np.maximum(a, 0.05)[..., None]
    fg = np.where((a > 0.98)[..., None], rgb, np.clip((rgb - (1 - k) * bg) / k, 0, 1))
    ys, xs = np.where(a > 0.5)
    return fg[ys.min():ys.max() + 1, xs.min():xs.max() + 1], a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def compose(fg, a, width, height, base, ratio, exposure):
    bh, bw = a.shape
    # warm grade; light from above, so the underside falls into shade
    fg = np.clip((fg * np.array([1.02, 0.985, 0.93], np.float32) * exposure - 0.5) * 1.06 + 0.5, 0, 1)
    fg = fg * (1 - 0.18 * smooth(0.55, 1.0, np.arange(bh, dtype=np.float32)[:, None] / bh))[..., None]
    s = W * width / bw if width else W * height / bh
    tw, th = int(bw * s), int(bh * s)
    fg = np.asarray(Image.fromarray((fg * 255).astype(np.uint8)).resize((tw, th), Image.LANCZOS), np.float32) / 255
    a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((tw, th), Image.LANCZOS), np.float32) / 255
    cx, cy, rx = W * 0.5, H * 0.6, W * 0.43
    ry = rx * ratio
    col = plinth(backdrop(), cx, cy, rx, ry, H * 0.07)
    left, bottom = int(cx - tw / 2), int(cy + ry * base)
    top = bottom - th
    # contact shadow: the silhouette squashed onto the plinth, blurred
    sq = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((tw, max(2, int(th * 0.22))), Image.BILINEAR), np.float32) / 255
    sh = np.zeros((H, W), np.float32)
    sy = bottom - sq.shape[0] + int(th * 0.03)
    sh[sy:sy + sq.shape[0], left:left + tw] = sq
    sh = blur(sh, 28)
    col = over(col, hexc('#080504'), sh * 0.75)
    col = over(col, hexc('#050302'), np.clip(blur(sh, 6) * 1.4 - 0.4, 0, 1) * 0.5)
    layer, alpha = np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32)
    layer[top:bottom, left:left + tw], alpha[top:bottom, left:left + tw] = fg, a
    col = over(col, layer, alpha)
    col = col + np.random.default_rng(7).normal(0, 0.006, col.shape).astype(np.float32)  # grain: no banding
    return Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('photo')
    p.add_argument('slot', help='image slot, e.g. collection-01')
    g = p.add_mutually_exclusive_group()
    g.add_argument('--width', type=float, help='share of the image width the pastry spans (default 0.66)')
    g.add_argument('--height', type=float, help='share of the image width its height spans (tall pieces)')
    p.add_argument('--base', type=float, default=0.42, help='where its foot sits on the plinth (0..1)')
    p.add_argument('--plinth', type=float, default=0.34, help='plinth ellipse ratio (camera height)')
    p.add_argument('--exposure', type=float, default=0.94)
    args = p.parse_args()
    width = None if args.height else (args.width or 0.66)
    img = upscale(Image.open(args.photo).convert('RGB'))
    fg, a = cutout(img)
    out = os.path.join(ROOT, 'assets-src', 'images', f'{args.slot}.jpg')
    compose(fg, a, width, args.height, args.base, args.plinth, args.exposure).save(out, quality=93, subsampling=0)
    print(f'{out}  ({W}x{H}). Now run: npm run images')


if __name__ == '__main__':
    main()
