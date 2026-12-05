# -*- coding: utf-8 -*-
# 全皮肤字体普测：参考图源文件 vs 渲染截图，逐元素量字形行高，输出比例
from PIL import Image
import os

SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
SHOTS = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\shots"
DBG = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\crops"
os.makedirs(DBG, exist_ok=True)

def line_heights(im, box, thr=110, bright=False, min_run=2):
    """在 box 内按行统计命中像素，聚集成文字行，返回每行的(行高, 顶部y)"""
    c = im.crop(box).convert("L")
    w, h = c.size
    px = c.load()
    rows = []
    for y in range(h):
        cnt = 0
        for x in range(w):
            v = px[x, y]
            hit = (v > 255 - thr) if bright else (v < thr)
            if hit:
                cnt += 1
        rows.append(cnt >= min_run)
    lines = []
    start = None
    for y, ok in enumerate(rows):
        if ok and start is None:
            start = y
        if not ok and start is not None:
            if y - start >= 3:
                lines.append((y - start, start))
            start = None
    if start is not None:
        lines.append((len(rows) - start, start))
    return lines

def audit(tag, im, box, scale, label, thr=110, bright=False):
    ls = line_heights(im, box, thr=thr, bright=bright)
    if not ls:
        print(f"[{tag}] {label}: 未找到文字行 box={box}")
        return
    h, top = max(ls, key=lambda t: t[0])
    print(f"[{tag}] {label}: 行高 {h}px 源图 -> {h/scale:.1f} 逻辑px  (共{len(ls)}行 {ls[:4]})")

# 比例：参考源图宽/430，我的截图 DPR=2
RS_DREAM, RS_WX, RS_QQ = 797/430, 721/430, 831/430
MS = 2.0

print("======= Guardian (dream) =======")
ref = Image.open(os.path.join(SRC, "TempDragFile_20261118_012947.png"))
mine = Image.open(os.path.join(SHOTS, "phone-guardian-dream.png"))
audit("ref", ref, (100, 515, 380, 570), RS_DREAM, "气泡文字 Together forever")
audit("mine", mine, (165, 725, 460, 790), MS, "气泡文字 Together forever")
audit("ref", ref, (560, 370, 700, 402), RS_DREAM, "已读 19:43 已读")
audit("mine", mine, (1290, 500, 1450, 540), MS, "已读")
audit("ref", ref, (340, 1275, 445, 1325), RS_DREAM, "分隔行 20:10")
audit("mine", mine, (600, 1300, 760, 1360), MS, "分隔行")

print("======= WeChat (mono) =======")
refw = Image.open(os.path.join(SRC, "TempDragFile_20261118_013021.png"))
minew = Image.open(os.path.join(SHOTS, "phone-wechat-mono.png"))
audit("ref", refw, (95, 345, 240, 396), RS_WX, "明文 와! 수줍어")
audit("mine", minew, (170, 470, 430, 545), MS, "明文 와! 수줍어")
audit("ref", refw, (520, 185, 700, 228), RS_WX, "黑气泡文字", bright=True)
audit("mine", minew, (1080, 290, 1440, 360), MS, "黑气泡文字", bright=True)
audit("ref", refw, (295, 168, 435, 200), RS_WX, "分隔行 周日 16:50")
audit("mine", minew, (1050, 220, 1200, 280), MS, "分隔行")
audit("ref", refw, (110, 425, 610, 508), RS_WX, "旁白两行")
audit("mine", minew, (170, 560, 700, 700), MS, "旁白两行")
audit("ref", refw, (120, 595, 480, 640), RS_WX, "引用丨葡隋")
audit("mine", minew, (170, 745, 560, 800), MS, "引用丨葡隋")

print("======= QQ (blue) =======")
refq = Image.open(os.path.join(SRC, "TempDragFile_20261118_013223.png"))
mineq = Image.open(os.path.join(SHOTS, "phone-qq-blue.png"))
audit("ref", refq, (125, 155, 310, 245), RS_QQ, "气泡文字 等着胖死你")
audit("mine", mineq, (160, 1180, 380, 1290), MS, "气泡文字 等着胖死你")
audit("ref", refq, (200, 40, 268, 82), RS_QQ, "昵称 程随")
audit("mine", mineq, (280, 110, 420, 175), MS, "昵称 程随")
audit("ref", refq, (268, 85, 430, 120), RS_QQ, "@句柄")
audit("mine", mineq, (285, 175, 430, 215), MS, "@句柄")
audit("ref", refq, (618, 1090, 706, 1122), RS_QQ, "已读")
audit("mine", mineq, (1290, 1120, 1420, 1160), MS, "已读")
