# -*- coding: utf-8 -*-
import io

p = ".ref-materials/gen_themes.py"
s = io.open(p, encoding="utf-8").read()
orig = s

R = []

# ---------- Guardian: 字号 13、消息间距、副标题 17、底栏字号、已读 ----------
R.append((
    ".phone .skin-guardian-header .phone-subtitle {{ margin-top: 4px; font: italic 500 15px/1.3 {SERIF}; letter-spacing: .05em; opacity: .92; }}",
    ".phone .skin-guardian-header .phone-subtitle {{ margin-top: 5px; font: italic 500 17px/1.3 {SERIF}; letter-spacing: .04em; opacity: .92; }}"))
R.append((
    ".phone .message {{ margin: 9px 0; }}\n.phone .message-avatar {{ border-radius: 50%; }}\n.phone .time-divider {{ font: 600 13px/1.6 {FONT}; color: {divider}; opacity: 1; margin: 15px 0 4px; }}\n.phone .read-receipt {{ font: 400 12px/1.5 {FONT}; color: {receipt}; opacity: 1; margin-top: 4px; }}",
    ".phone .message {{ margin: 7px 0; }}\n.phone .message-avatar {{ border-radius: 50%; }}\n.phone .time-divider {{ font: 600 13px/1.6 {FONT}; color: {divider}; opacity: 1; margin: 15px 0 4px; }}\n.phone .read-receipt {{ font: 400 11.5px/1.5 {FONT}; color: {receipt}; opacity: 1; margin-top: 4px; }}"))
R.append((
    "color: {bubble_text}; font: 600 14px/1.55 {FONT}; letter-spacing: .01em; -webkit-backdrop-filter: blur(7px); backdrop-filter: blur(7px); }}",
    "color: {bubble_text}; font: 600 13px/1.55 {FONT}; letter-spacing: .01em; -webkit-backdrop-filter: blur(7px); backdrop-filter: blur(7px); }}"))
R.append((
    ".phone .skin-footer .footer-caption {{ font: 700 16px/1 {SERIF}; opacity: .95; }}",
    ".phone .skin-footer .footer-caption {{ font: 700 15px/1 {SERIF}; opacity: .95; }}"))
R.append((
    ".phone {{ --avatar-size: 44px; --message-gap: 6px; }}",
    ".phone {{ --avatar-size: 42px; --message-gap: 6px; }}"))

# ---------- WeChat: 消息间距 6、对方文本 16px、plain 去边框 ----------
R.append((
    ".phone .message {{ margin: 8px 0; }}\n.phone .message-avatar {{ border-radius: 50%; }}\n.phone .time-divider",
    ".phone .message {{ margin: 6px 0; }}\n.phone .message-avatar {{ border-radius: 50%; }}\n.phone .time-divider"))
R.append((
    ".phone .message[data-type] .bubble.plain {{ background: transparent; padding: 2px 0; border-radius: 0; color: {plain}; font: 500 15px/1.62 {FONT}; }}",
    ".phone .message[data-type] .bubble.plain {{ background: transparent; border: 0; padding: 2px 0; border-radius: 0; color: {plain}; font: 500 16px/1.6 {FONT}; }}"))

# ---------- QQ: 字号行距、消息间距 8 ----------
R.append((
    ".phone .message {{ margin: 9px 0; }}\n.phone .message-avatar {{ border-radius: 10px; }}\n.phone .message[data-type=text] .bubble {{ border-radius: 13px; padding: 8px 14px; background: {peer_bg}; color: {peer_text}; font: 500 14px/1.55 {FONT}; }}",
    ".phone .message {{ margin: 8px 0; }}\n.phone .message-avatar {{ border-radius: 10px; }}\n.phone .message[data-type=text] .bubble {{ border-radius: 13px; padding: 7px 14px; background: {peer_bg}; color: {peer_text}; font: 500 14px/1.5 {FONT}; }}"))

# ---------- QQ common 底栏：display 决定权交给配色 sets ----------
R.append((
    ".phone .skin-footer .footer-burst {{ display: none; margin-left: auto; margin-right: 12px; }}",
    ".phone .skin-footer .footer-burst {{ margin-left: auto; margin-right: 12px; }}"))
R.append((
    ".phone .skin-footer .footer-voice {{ display: none; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 50%; background: #e8ecf0; color: #8b95a0; }}",
    ".phone .skin-footer .footer-voice {{ align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 50%; background: #e8ecf0; color: #8b95a0; }}"))
R.append((
    ".phone .skin-footer .footer-emoji {{ display: none; margin-left: auto; margin-right: 10px; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 50%; }}",
    ".phone .skin-footer .footer-emoji {{ margin-left: auto; margin-right: 10px; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 50%; }}"))
R.append((
    ".phone .skin-footer .footer-thumb {{ display: none; }}\n",
    ""))
# noir/blue 的 voice 隐藏补丁（common 不再带 display 后需要 sets 明确隐藏）
R.append((
    ".phone .skin-footer .footer-set-mono, .phone .skin-footer .footer-burst, .phone .skin-footer .footer-voice { display: none; }",
    ".phone .skin-footer .footer-set-mono, .phone .skin-footer .footer-burst, .phone .skin-footer .footer-voice { display: none; }"))

# mono: burst 显示移到 += 尾部（common 之后才生效）
R.append((
    'qq_mono_footer = """.phone .skin-footer .footer-set-mono {{ display: flex; color: #97a5b1; }}\n.phone .skin-footer .footer-burst {{ display: flex; color: #97a5b1; }}\n.phone .skin-footer .footer-set-main, .phone .skin-footer .footer-emoji, .phone .skin-footer .footer-thumb {{ display: none; }}""',
    'qq_mono_footer = """.phone .skin-footer .footer-set-mono {{ display: flex; color: #97a5b1; }}\n.phone .skin-footer .footer-set-main, .phone .skin-footer .footer-emoji, .phone .skin-footer .footer-thumb {{ display: none; }}""'))
R.append((
    'qq_mono_css += \"\"\"\n.phone .skin-footer .footer-voice {{ display: flex; }}',
    'qq_mono_css += \"\"\"\n.phone .skin-footer .footer-voice {{ display: flex; }}\n.phone .skin-footer .footer-burst {{ display: flex; color: #97a5b1; }}'))

# ---------- starry: 星云更亮、气泡更透明 ----------
R.append((
    "bubble_bg='rgba(12,12,18,.24)'",
    "bubble_bg='rgba(10,10,16,.16)'"))
R.append((
    "radial-gradient(60% 34% at 70% 28%, rgba(96,110,150,.26), transparent 70%)",
    "radial-gradient(58% 36% at 68% 26%, rgba(110,126,170,.36), transparent 72%)"))
R.append((
    "radial-gradient(46% 30% at 24% 62%, rgba(70,80,120,.22), transparent 70%)",
    "radial-gradient(48% 32% at 26% 64%, rgba(84,96,140,.32), transparent 72%)"))

# ---------- 梦境白：背景亮一档 ----------
R.append((
    "linear-gradient(180deg, #f5f3f0 0%, #eceae6 52%, #e2e0db 100%)",
    "linear-gradient(180deg, #f6f5f2 0%, #eeede9 52%, #e6e4df 100%)"))

# ---------- 香芋紫：右气泡深一点 ----------
R.append((
    "own_bg='#e7dfec'",
    "own_bg='#e2d8ea'"))

miss = 0
for old, new in R:
    if old in s:
        s = s.replace(old, new)
    else:
        miss += 1
        print("NOT FOUND:", old[:80].replace("\n", "\\n"))

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("patched, missed:", miss, "changed:", s != orig)
