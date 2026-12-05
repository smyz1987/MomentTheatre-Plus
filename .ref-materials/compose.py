# -*- coding: utf-8 -*-
from PIL import Image, ImageDraw
import os

SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
SHOTS = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\shots"
OUT = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\compare"
os.makedirs(OUT, exist_ok=True)

PAIRS = [
    ("phone-guardian-dream",  "TempDragFile_20261118_012947.png", "梦境白 · Guardian"),
    ("phone-guardian-starry", "TempDragFile_20261118_012952.png", "星空夜 · Guardian"),
    ("phone-guardian-palm",   "TempDragFile_20261118_012956.png", "深海蓝 · Guardian"),
    ("phone-wechat-mono",     "TempDragFile_20261118_013021.png", "黑白信笺 · 微信"),
    ("phone-wechat-gray",     "TempDragFile_20261118_013031.png", "雾灰手记 · 微信"),
    ("phone-wechat-pink",     "TempDragFile_20261118_013044.png", "香芋紫 · 微信"),
    ("phone-qq-mono",         "TempDragFile_20261118_013217.png", "清雾蓝 · QQ"),
    ("phone-qq-noir",         "TempDragFile_20261118_013220.png", "玄黑通话 · QQ"),
    ("phone-qq-blue",         "TempDragFile_20261118_013223.png", "克莱因蓝 · QQ"),
]

H = 1480  # 目标高度（=实现截图里手机裁片高度 740@2x）
for tid, ref_name, label in PAIRS:
    ref = Image.open(os.path.join(SRC, ref_name)).convert("RGB")
    scale = H / ref.height
    ref = ref.resize((round(ref.width * scale), H), Image.LANCZOS)

    shot = Image.open(os.path.join(SHOTS, tid + ".png")).convert("RGB")
    # 手机在页面里位于 (40,44)@2x，尺寸 430x740 → 2x 裁片 (80,88)-(940,1568)
    mine = shot.crop((80, 88, 940, 1568))

    GAP, TOPBAR = 16, 56
    W = ref.width + GAP + mine.width
    canvas = Image.new("RGB", (W, H + TOPBAR), (24, 24, 28))
    d = ImageDraw.Draw(canvas)
    d.text((10, 16), f"[参考] {label}", fill=(255, 210, 120))
    d.text((ref.width + GAP + 10, 16), f"[实现] {tid}", fill=(140, 220, 255))
    canvas.paste(ref, (0, TOPBAR))
    canvas.paste(mine, (ref.width + GAP, TOPBAR))
    out_path = os.path.join(OUT, f"cmp-{tid}.png")
    canvas.save(out_path)
    print(out_path, canvas.size)
