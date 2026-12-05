# -*- coding: utf-8 -*-
# 双侧实测：参考图源文件 vs 我的渲染截图，量字形高度/尺寸，输出比例
from PIL import Image
import os

SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
SHOTS = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\shots"  # 2x DPR，430 逻辑宽

def glyph_h(im, box, thr=128, dark_on_light=True):
    """box 区域内暗(或亮)像素的垂直包围盒高度"""
    c = im.crop(box).convert("L")
    w, h = c.size
    miny, maxy = None, None
    px = c.load()
    for y in range(h):
        for x in range(w):
            v = px[x, y]
            hit = v < thr if dark_on_light else v > 255 - thr
            if hit:
                if miny is None: miny = y
                maxy = y
                break
    if miny is None: return None
    return maxy - miny + 1

def glyph_w(im, box, thr=128):
    c = im.crop(box).convert("L")
    w, h = c.size
    minx, maxx = None, None
    px = c.load()
    for x in range(w):
        for y in range(h):
            if px[x, y] < thr:
                if minx is None: minx = x
                maxx = x
                break
    if minx is None: return None
    return maxx - minx + 1

# 参考图缩放系数：源图宽 / 430逻辑宽
ref_scale = {
    "dream": 797/430, "starry": 791/430, "palm": 831/430,
    "wx": 721/430, "qq": 831/430,
}
mine_scale = 2.0  # 截图 DPR

print("== Guardian 标题 Guardian 字形高（帽高）==")
ref = Image.open(os.path.join(SRC, "TempDragFile_20261118_012947.png"))
# 参考标题区约 (300,25)-(500,70)
h = glyph_h(ref, (310, 25, 500, 72), thr=100)
print("ref:", h, "px -> logical", round(h/ref_scale['dream'], 1))
mine = Image.open(os.path.join(SHOTS, "phone-guardian-dream.png"))
# 我的标题区（2x）：手机起点(80,88)，标题在 header 中央 y~110-170
h2 = glyph_h(mine, (1080, 120, 1350, 210), thr=100)
print("mine:", h2, "px -> logical", round(h2/mine_scale, 1))

print("== Guardian 副标题 Own the moment 字形高 ==")
h = glyph_h(ref, (300, 75, 500, 115), thr=120)
print("ref:", h, "px -> logical", round(h/ref_scale['dream'], 1))
h2 = glyph_h(mine, (1030, 210, 1400, 280), thr=120)
print("mine:", h2, "px -> logical", round(h2/mine_scale, 1))

print("== Guardian 气泡文字 Honey：H 帽高 ==")
# 参考 Honey 气泡 (460,155)-(690,220)，文字约 (500,165)-(590,205)
h = glyph_h(ref, (497, 162, 590, 212), thr=100)
print("ref:", h, "px -> logical", round(h/ref_scale['dream'], 1))
# 我的 Honey 气泡：第一行 own 气泡约 y 270-330（2x），文字 x 1250-1400
h2 = glyph_h(mine, (1260, 270, 1420, 330), thr=100)
print("mine:", h2, "px -> logical", round(h2/mine_scale, 1))

print("== 微信昵称 总掉萌萌泪 字形高 ==")
refw = Image.open(os.path.join(SRC, "TempDragFile_20261118_013021.png"))
h = glyph_h(refw, (170, 35, 340, 85), thr=100)
print("ref:", h, "px -> logical", round(h/ref_scale['wx'], 1))
minew = Image.open(os.path.join(SHOTS, "phone-wechat-mono.png"))
h2 = glyph_h(minew, (1090, 90, 1330, 170), thr=100)
print("mine:", h2, "px -> logical", round(h2/mine_scale, 1))

print("== QQ 昵称 程随 字形高 ==")
refq = Image.open(os.path.join(SRC, "TempDragFile_20261118_013223.png"))
h = glyph_h(refq, (175, 35, 260, 85), thr=140)
print("ref:", h, "px -> logical", round(h/ref_scale['qq'], 1))
mineq = Image.open(os.path.join(SHOTS, "phone-qq-blue.png"))
h2 = glyph_h(mineq, (950, 90, 1100, 170), thr=140)
print("mine:", h2, "px -> logical", round(h2/mine_scale, 1))

print("== QQ 头像形状检查：顶栏头像区域宽高与圆角 ==")
# 参考顶栏头像 (95,28)-(185,118)
c = refq.crop((92, 25, 190, 122)).resize((196, 194))
c.save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_qq_avatar_ref.png")
# 我的顶栏头像（2x）：x 800-890, y 95-190
c2 = mineq.crop((798, 92, 894, 188)).resize((192, 192))
c2.save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_qq_avatar_mine.png")

print("== QQ mono 底栏图标：参考 pin/image/mic ==")
refm = Image.open(os.path.join(SRC, "TempDragFile_20261118_013217.png"))
refm.crop((10, 1520, 260, 1670)).resize((500, 300)).save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_qqfooter_ref.png")
minem = Image.open(os.path.join(SHOTS, "phone-qq-mono.png"))
minem.crop((20, 1500, 540, 1660)).resize((520, 160)).save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_qqfooter_mine.png")

print("== 微信底栏相机对比 ==")
refw.crop((0, 1465, 240, 1526)).resize((480, 122)).save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_wxcam_ref.png")
minew.crop((20, 1440, 500, 1530)).resize((480, 90)).save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_wxcam_mine.png")

print("== wifi 图标对比（qq mono 顶栏右） ==")
refm.crop((600, 40, 810, 130)).resize((420, 180)).save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_wifi_ref.png")
minem.crop((1300, 100, 1530, 220)).resize((460, 240)).save(r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops\v_wifi_mine.png")
print("done")
