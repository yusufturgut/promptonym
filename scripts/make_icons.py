"""Generates the app icon (speech bubble holding a [placeholder]) at several sizes. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
S = 1024  # draw large, downscale for anti-aliasing


def draw() -> Image.Image:
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    # vertical gradient background
    grad = Image.new("RGBA", (S, S))
    gd = ImageDraw.Draw(grad)
    top, bot = (122, 107, 255), (69, 55, 214)
    for y in range(S):
        k = y / (S - 1)
        gd.line([(0, y), (S, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * k) for i in range(3)) + (255,))
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.23), fill=255)
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)
    white = (255, 255, 255, 255)
    violet = (69, 55, 214, 255)
    mint = (43, 217, 168, 255)
    # speech bubble
    bx0, by0, bx1, by1 = int(S * 0.16), int(S * 0.20), int(S * 0.84), int(S * 0.70)
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=int(S * 0.13), fill=white)
    d.polygon([(int(S * 0.30), by1 - 4), (int(S * 0.27), int(S * 0.84)), (int(S * 0.46), by1 - 4)], fill=white)
    # placeholder: [ ▬ ]
    cy = (by0 + by1) // 2
    h = int(S * 0.15)
    w = int(S * 0.045)
    arm = int(S * 0.06)
    for x, sign in ((int(S * 0.29), 1), (int(S * 0.71), -1)):
        d.rectangle([x - w // 2, cy - h, x + w // 2, cy + h], fill=violet)
        d.rectangle(sorted([x, x + sign * arm]) and [min(x, x + sign * arm), cy - h, max(x, x + sign * arm), cy - h + w], fill=violet)
        d.rectangle([min(x, x + sign * arm), cy + h - w, max(x, x + sign * arm), cy + h], fill=violet)
    d.rounded_rectangle([int(S * 0.40), cy - int(S * 0.045), int(S * 0.60), cy + int(S * 0.045)], radius=int(S * 0.04), fill=mint)
    return img


def main():
    big = draw()
    out = ROOT / "extension" / "icons"
    out.mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 48, 128):
        big.resize((size, size), Image.LANCZOS).save(out / f"icon{size}.png")
    big.resize((256, 256), Image.LANCZOS).save(ROOT / "web" / "icon.png")
    big.resize((512, 512), Image.LANCZOS).save(ROOT / "docs" / "logo.png")
    print("icons written")


if __name__ == "__main__":
    main()
