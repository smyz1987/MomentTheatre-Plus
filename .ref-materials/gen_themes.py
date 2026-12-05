# -*- coding: utf-8 -*-
import json, io

FONT = "var(--reader-font, system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif)"
FONT_TOKENS = "system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
SERIF = "Georgia, 'Times New Roman', serif"

def guardian_common(ink, back_bg, bubble_bg, bubble_border, bubble_border_w, bubble_text, receipt, divider, pill_border, pill_bg, screen_bg_layers, decor_css, scroll, bg_sizes='auto, auto', bg_repeat='no-repeat, no-repeat', bubble_blur='none'):
    return f""".phone {{ --avatar-size: 42px; --message-gap: 6px; }}
.phone .phone-status {{ display: none; }}
.phone .phone-home {{ display: none; }}
.phone .phone-screen {{ position: relative; background: transparent; }}
.phone .phone-screen::before {{ content: ''; position: absolute; inset: 0; z-index: 0; pointer-events: none; background-image: {screen_bg_layers}; background-size: {bg_sizes}; background-repeat: {bg_repeat}; }}
{decor_css}
.phone .skin-guardian-header, .phone .messages, .phone .skin-footer {{ position: relative; z-index: 1; }}
.phone .skin-guardian-header {{ background: transparent; border-bottom: 0; color: {ink}; padding: 12px 16px 8px; }}
.phone .skin-guardian-header .phone-back {{ width: 38px; height: 38px; margin-left: -6px; border-radius: 50%; background: {back_bg}; justify-content: center; }}
.phone .skin-guardian-header .phone-back .phone-icon {{ width: 19px; height: 19px; stroke-width: 2.2; }}
.phone .skin-guardian-header .header-icon {{ margin-right: -2px; }}
.phone .skin-guardian-header .header-icon .phone-icon {{ width: 24px; height: 24px; }}
.phone .skin-guardian-header .phone-contact {{ font: 700 17.5px/1.25 {FONT}; letter-spacing: 0; }}
.phone .skin-guardian-header .phone-subtitle {{ margin-top: 5px; font: italic 500 10.5px/1.3 {SERIF}; letter-spacing: .08em; opacity: .92; }}
.phone .messages {{ background: transparent; padding: 14px 15px 20px; scrollbar-color: {scroll} transparent; }}
.phone .messages::-webkit-scrollbar {{ width: 4px; }}
.phone .messages::-webkit-scrollbar-thumb {{ background: {scroll}; border-radius: 4px; }}
.phone .message {{ margin: 8px 0; }}
.phone .message-avatar {{ border-radius: 50%; }}
.phone .time-divider {{ font: 600 13px/1.6 {FONT}; color: {divider}; opacity: 1; margin: 15px 0 4px; }}
.phone .read-receipt {{ font: 400 11px/1.5 {FONT}; color: {receipt}; opacity: 1; margin-top: 4px; }}
.phone .read-receipt b {{ font-weight: inherit; color: inherit; }}
.phone .bubble {{ border-radius: 14px; }}
.phone .message[data-type=text] .bubble, .phone .message[data-type=voice] .bubble {{ background: {bubble_bg}; border: {bubble_border_w} solid {bubble_border}; color: {bubble_text}; font: 600 14px/1.5 {FONT}; letter-spacing: .01em; -webkit-backdrop-filter: {bubble_blur}; backdrop-filter: {bubble_blur}; }}
.phone .message[data-type=text] .bubble {{ padding: 7px 15px; }}
.phone .message[data-type=voice] .bubble {{ padding: 0; overflow: hidden; }}
.phone .bubble-time {{ color: {bubble_text}; opacity: 1; }}
.phone .message[data-type=transfer] .bubble, .phone .message[data-type=image] .bubble, .phone .message[data-type=sticker] .bubble, .phone .message[data-type=location] .bubble, .phone .message[data-type=share] .bubble {{ background: transparent; border: 0; }}
.phone .bubble .translate-line {{ opacity: .74; }}
.phone .foreign-dash {{ border-top: 1px dashed {bubble_border}; margin: 7px 0 6px; }}
.phone .voice-transcript {{ border-top: 1px solid {bubble_border}; }}
.phone .phone-footer.skin-footer {{ background: transparent; border-top: 0; color: {ink}; padding: 12px 20px 16px; }}
.phone .skin-footer .footer-caption {{ font: 700 13.5px/1 {SERIF}; opacity: .95; flex: 1; min-width: 0; }}
.phone .skin-footer .footer-caption:first-of-type {{ text-align: right; margin-right: 12px; }}
.phone .skin-footer .footer-caption:last-of-type {{ text-align: left; margin-left: 12px; }}
.phone .skin-footer .phone-input {{ height: 34px; flex: 0 1 auto; width: 47%; background: {pill_bg}; border: 1.4px solid {pill_border}; border-radius: 999px; }}
"""

def wechat_common(page, name, icons, avatar_bg, divider, own_bg, own_text, plain, underline, narration, dash, quote, footer_icon, pill_bg, placeholder, emoji_bg, thumb, scroll):
    return f""".phone {{ --avatar-size: 38px; --message-gap: 10px; }}
.phone .phone-status {{ display: none; }}
.phone .phone-home {{ display: none; }}
.phone .phone-screen {{ background: {page}; }}
.phone .skin-wechat-header {{ background: {page}; border-bottom: 0; padding: 12px 16px 10px; }}
.phone .skin-wechat-header .phone-back {{ color: {icons}; margin-left: -4px; }}
.phone .skin-wechat-header .phone-back .phone-icon {{ width: 22px; height: 22px; stroke-width: 2.1; }}
.phone .skin-wechat-header .header-avatar {{ width: 38px; height: 38px; flex-basis: 38px; border-radius: 50%; background-color: {avatar_bg}; }}
.phone .skin-wechat-header .phone-contact {{ font: 700 16px/1.4 {FONT}; color: {name}; letter-spacing: .01em; }}
.phone .skin-wechat-header .header-icons {{ gap: 18px; color: {icons}; margin-right: -2px; }}
.phone .skin-wechat-header .header-icons .phone-icon {{ width: 23px; height: 23px; }}
.phone .messages {{ background: {page}; padding: 12px 14px 16px; scrollbar-color: {scroll} transparent; }}
.phone .messages::-webkit-scrollbar {{ width: 4px; }}
.phone .messages::-webkit-scrollbar-thumb {{ background: {scroll}; border-radius: 4px; }}
.phone .message {{ margin: 7px 0; }}
.phone .message-avatar {{ border-radius: 50%; }}
.phone .time-divider {{ font: 600 13px/1.6 {FONT}; color: {divider}; opacity: 1; margin: 15px 0 4px; }}
.phone .message[data-type=text] .bubble {{ border-radius: 15px; padding: 8px 15px; }}
.phone .message.own[data-type=text] .bubble {{ background: {own_bg}; color: {own_text}; font: 500 13px/1.55 {FONT}; }}
.phone .message.tail.own[data-type=text] .bubble {{ border-bottom-left-radius: 6px; }}
.phone .message.cont.own[data-type=text] .bubble {{ border-top-left-radius: 6px; }}
.phone .message[data-type] .bubble.plain {{ background: transparent; border: 0; padding: 2px 0; border-radius: 0; color: {plain}; font: 500 13px/1.62 {FONT}; }}
.phone .bubble.plain .foreign-line, .phone .bubble.plain .translate-line {{ text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 8px; text-decoration-color: {underline}; }}
.phone .bubble.plain .narration-line {{ color: {narration}; font: 400 11px/1.8 {FONT}; margin: 2px 0 2px 12px; }}
.phone .foreign-dash {{ border-top: 1.5px dashed {dash}; margin: 9px 0 7px; width: 88%; }}
.phone .quote-line.quote-wechat {{ border-left-width: 4px; padding-left: 9px; margin: 6px 0 2px; font: 600 12.5px/1.4 {FONT}; color: {quote}; opacity: 1; }}
.phone .message[data-type=voice] .bubble {{ border-radius: 15px; }}
.phone .message.own[data-type=voice] .bubble {{ background: {own_bg}; color: {own_text}; }}
.phone .voice-hint {{ color: {narration}; opacity: 1; }}
.phone .voice-transcript {{ border-top: 1.5px dashed {dash}; font-size: 13px; color: {plain}; }}
.phone .phone-footer.skin-footer {{ background: {page}; border-top: 0; color: {footer_icon}; padding: 8px 14px 14px; }}
.phone .skin-footer .phone-icon {{ width: 23px; height: 23px; opacity: 1; }}
.phone .skin-footer .phone-input {{ height: 40px; background: {pill_bg}; border: 0; border-radius: 999px; }}
.phone .skin-footer .phone-input::before {{ content: '发消息'; font: 400 15px/1 {FONT}; color: {placeholder}; padding-left: 16px; }}
.phone .skin-footer .footer-emoji {{ display: flex; margin-left: auto; margin-right: 10px; background: {emoji_bg}; }}
.phone .skin-footer .footer-emoji .phone-icon {{ width: 18px; height: 18px; }}
.phone .skin-footer .footer-thumb {{ display: flex; color: {thumb}; }}
.phone .skin-footer .footer-thumb .phone-icon {{ width: 24px; height: 24px; }}
.phone .message[data-type=transfer] .bubble, .phone .message[data-type=image] .bubble, .phone .message[data-type=sticker] .bubble, .phone .message[data-type=location] .bubble, .phone .message[data-type=share] .bubble {{ background: transparent; }}
"""

def qq_common(page, name, handle, back, header_line, peer_bg, peer_text, own_bg, own_text, receipt, quote_text, footer_color, pill_bg, placeholder, avatar_extra, header_icons_css, footer_sets_css, quote_sym_css, quote_own_row, scroll, name_weight='500'):
    return f""".phone {{ --avatar-size: 44px; --message-gap: 7px; }}
.phone .phone-status {{ display: none; }}
.phone .phone-home {{ display: none; }}
.phone .phone-screen {{ background: {page}; }}
.phone .skin-qq-header {{ background: {page}; border-bottom: 1px solid {header_line}; padding: 14px 16px 10px; }}
.phone .skin-qq-header .phone-back {{ color: {back}; margin-left: -4px; }}
.phone .skin-qq-header .phone-back .phone-icon {{ width: 22px; height: 22px; stroke-width: 2.4; }}
.phone .skin-qq-header .header-avatar {{ width: 44px; height: 44px; flex-basis: 44px; border-radius: 50%; {avatar_extra} }}
.phone .skin-qq-header .phone-contact {{ font: {name_weight} 19px/1.3 {FONT}; color: {name}; letter-spacing: .01em; }}
.phone .skin-qq-header .phone-subtitle {{ margin-top: 4px; font: 400 11px/1.3 {FONT}; color: {handle}; opacity: 1; }}
{header_icons_css}
.phone .messages {{ background: {page}; padding: 14px 14px 14px; scrollbar-color: {scroll} transparent; }}
.phone .messages::-webkit-scrollbar {{ width: 4px; }}
.phone .messages::-webkit-scrollbar-thumb {{ background: {scroll}; border-radius: 4px; }}
.phone .message {{ margin: 8px 0; }}
.phone .message-avatar {{ border-radius: 10px; }}
.phone .message[data-type=text] .bubble {{ border: 0; border-radius: 13px; padding: 7px 14px; background: {peer_bg}; color: {peer_text}; font: 500 13px/1.5 {FONT}; }}
.phone .message.own[data-type=text] .bubble {{ border-radius: 4px 12px 12px 12px; background: {own_bg}; color: {own_text}; }}
.phone .message.tail.own[data-type=text] .bubble {{ border-bottom-left-radius: 5px; }}
.phone .message[data-type=voice] .bubble {{ border: 0; border-radius: 13px; background: {peer_bg}; color: {peer_text}; }}
.phone .message.own[data-type=voice] .bubble {{ border-radius: 4px 12px 12px 12px; background: {own_bg}; color: {own_text}; }}
.phone .read-receipt {{ font: 400 10.5px/1.5 {FONT}; color: {receipt}; opacity: 1; margin-top: 5px; }}
.phone .quote-line.quote-qq {{ margin: 5px 2px 2px; font: 500 12px/1.4 {FONT}; color: {quote_text}; opacity: 1; }}
{quote_sym_css}
{quote_own_row}
.phone .bubble .translate-line {{ opacity: .72; }}
.phone .foreign-dash {{ border-top: 1px dashed {quote_text}; opacity: .5; margin: 6px 0 5px; }}
.phone .message[data-type=transfer] .bubble, .phone .message[data-type=image] .bubble, .phone .message[data-type=sticker] .bubble, .phone .message[data-type=location] .bubble, .phone .message[data-type=share] .bubble {{ background: transparent; border: 0; }}
{footer_sets_css}
.phone .phone-footer.skin-footer {{ background: {page}; border-top: 0; color: {footer_color}; padding: 8px 14px 14px; gap: 12px; }}
.phone .skin-footer .phone-icon {{ width: 23px; height: 23px; opacity: 1; }}
.phone .skin-footer .footer-set {{ gap: 15px; }}
.phone .skin-footer .phone-input {{ height: 40px; background: {pill_bg}; border: 0; border-radius: 999px; display: flex; align-items: center; }}
.phone .skin-footer .phone-input::before {{ content: '发消息'; font: 400 11px/1 {FONT}; color: {placeholder}; padding-left: 12px; }}
.phone .skin-footer .footer-burst {{ margin-left: auto; margin-right: 12px; }}
.phone .skin-footer .footer-burst .phone-icon {{ width: 22px; height: 22px; stroke-width: 2; }}
.phone .skin-footer .footer-voice {{ align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 50%; background: transparent; }}
.phone .skin-footer .footer-voice .phone-icon {{ width: 24px; height: 24px; }}
.phone .skin-footer .footer-emoji {{ margin-left: auto; margin-right: 10px; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 50%; }}
.phone .skin-footer .footer-emoji .phone-icon {{ width: 19px; height: 19px; }}
"""

# ---------------- Guardian 三配色 ----------------
dream_decor = """.phone .phone-screen::after { content: 'DREAM'; position: absolute; z-index: 0; top: 122px; left: 7%; font: 400 34px/1 Georgia, 'Times New Roman', serif; letter-spacing: .14em; color: #c7c4bf; opacity: .92; pointer-events: none; }"""

guardian_dream_css = guardian_common(
    ink='#161616', back_bg='rgba(255,255,255,.6)',
    bubble_bg='rgb(255 255 255 / var(--skin-frost, .62))', bubble_border='#d8d6d3', bubble_border_w='1px', bubble_text='#141414',
    receipt='#8b8b8b', divider='#8f8d8a',
    pill_border='#1c1c1c', pill_bg='rgba(255,255,255,.3)',
    screen_bg_layers='radial-gradient(58% 30% at 68% 20%, rgba(186,183,178,.5), transparent 70%), radial-gradient(50% 26% at 28% 40%, rgba(194,191,186,.45), transparent 72%), radial-gradient(46% 30% at 62% 66%, rgba(201,198,193,.42), transparent 70%), radial-gradient(40% 24% at 20% 84%, rgba(206,203,198,.38), transparent 72%), linear-gradient(180deg, #f6f5f2 0%, #eeede9 52%, #e6e4df 100%)',
    decor_css=dream_decor, scroll='#8f8f8f66', bg_sizes='auto, auto, auto, auto, auto', bg_repeat='no-repeat, no-repeat, no-repeat, no-repeat, no-repeat', bubble_blur='var(--skin-filter, blur(10px))')

star_fields = 'radial-gradient(1.6px 1.6px at 22px 28px, rgba(255,255,255,.95) 49%, transparent 51%), radial-gradient(1.1px 1.1px at 74px 18px, rgba(255,255,255,.65) 49%, transparent 51%), radial-gradient(1.4px 1.4px at 128px 52px, rgba(255,255,255,.85) 49%, transparent 51%), radial-gradient(1px 1px at 46px 84px, rgba(255,255,255,.55) 49%, transparent 51%), radial-gradient(1.5px 1.5px at 96px 122px, rgba(255,255,255,.9) 49%, transparent 51%), radial-gradient(1px 1px at 152px 96px, rgba(255,255,255,.6) 49%, transparent 51%), radial-gradient(1.3px 1.3px at 22px 148px, rgba(255,255,255,.75) 49%, transparent 51%), radial-gradient(1px 1px at 110px 168px, rgba(255,255,255,.55) 49%, transparent 51%), radial-gradient(1.4px 1.4px at 160px 20px, rgba(255,255,255,.8) 49%, transparent 51%), radial-gradient(1px 1px at 60px 60px, rgba(255,255,255,.5) 49%, transparent 51%), radial-gradient(1.2px 1.2px at 150px 140px, rgba(255,255,255,.7) 49%, transparent 51%), radial-gradient(1px 1px at 34px 110px, rgba(255,255,255,.6) 49%, transparent 51%), radial-gradient(1.3px 1.3px at 58px 24px, rgba(255,255,255,.8) 49%, transparent 51%), radial-gradient(1px 1px at 132px 128px, rgba(255,255,255,.6) 49%, transparent 51%), radial-gradient(1.4px 1.4px at 88px 84px, rgba(255,255,255,.85) 49%, transparent 51%), radial-gradient(1px 1px at 12px 66px, rgba(255,255,255,.55) 49%, transparent 51%), radial-gradient(1.5px 1.5px at 142px 66px, rgba(255,255,255,.9) 49%, transparent 51%), radial-gradient(1px 1px at 102px 40px, rgba(255,255,255,.6) 49%, transparent 51%), radial-gradient(60% 40% at 66% 24%, rgba(118,132,168,.4), transparent 74%), radial-gradient(50% 34% at 28% 60%, rgba(94,106,148,.36), transparent 74%), radial-gradient(36% 26% at 46% 44%, rgba(86,98,138,.26), transparent 72%), linear-gradient(180deg, #191920 0%, #1f1f27 55%, #191920 100%)'

star_sizes = '150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, 150px 170px, auto, auto, auto, auto'
star_repeat = 'repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, no-repeat, no-repeat, no-repeat, no-repeat'

guardian_starry_css = guardian_common(
    ink='#f5f5f7', back_bg='rgba(255,255,255,.18)',
    bubble_bg='rgba(255,255,255,.04)', bubble_border='rgba(255,255,255,.5)', bubble_border_w='1.2px', bubble_text='#f5f5f7',
    receipt='#cfced6', divider='#d8d8de',
    pill_border='rgba(255,255,255,.9)', pill_bg='rgba(255,255,255,.07)',
    screen_bg_layers=star_fields,
    decor_css=' ', scroll='#ffffff38', bg_sizes=star_sizes, bg_repeat=star_repeat)

guardian_palm_css = guardian_common(
    ink='#ffffff', back_bg='rgba(9,22,78,.38)',
    bubble_bg='transparent', bubble_border='rgba(255,255,255,.9)', bubble_border_w='1.2px', bubble_text='#f4f7ff',
    receipt='#ccd5f1', divider='#d5dbf4',
    pill_border='rgba(255,255,255,.92)', pill_bg='transparent',
    screen_bg_layers='radial-gradient(46% 30% at 14% 78%, rgba(6,12,50,.55), transparent 72%), radial-gradient(52% 34% at 88% 82%, rgba(6,12,50,.5), transparent 72%), radial-gradient(40% 22% at 60% 92%, rgba(4,8,40,.45), transparent 74%), linear-gradient(180deg, #1a34b4 0%, #1630a4 38%, #112588 66%, #0a175e 100%)',
    decor_css=' ', scroll='#ffffff44', bg_sizes='auto, auto, auto, auto', bg_repeat='no-repeat, no-repeat, no-repeat, no-repeat')

# ---------------- WeChat 三配色（正文一律近黑，褪色只作用于装饰层） ----------------
wechat_mono_css = wechat_common(
    page='#ffffff', name='#101010', icons='#141414', avatar_bg='#ececec',
    divider='#232323', own_bg='#101010', own_text='#ffffff',
    plain='#0c0c0c', underline='#1a1a1a', narration='#3a3a3a', dash='#8f8f8f', quote='#0c0c0c',
    footer_icon='#131313', pill_bg='#f2f2f2', placeholder='#444444', emoji_bg='#111111', thumb='#131313',
    scroll='#bbbbbb55')
wechat_mono_css += """
.phone .transfer-card { background: linear-gradient(150deg, #3d3d3d, #232323); color: #fff; border-radius: 16px; }
.phone .location-card, .phone .share-card { background: #f7f7f7; border: 0; border-radius: 14px; color: #2e2e2e; }
.phone .image-description { background: #f7f7f7; border: 0; border-radius: 14px; color: #666; }
.phone .sticker-image { border-radius: 8px; }
.phone .bubble .message-image { border-radius: 8px; }
.phone .retracted-message { color: #9a9a9a; }
"""

wechat_gray_css = wechat_common(
    page='#ffffff', name='#bcbcbc', icons='#c8c8c8', avatar_bg='#efefef',
    divider='#c6c6c6', own_bg='#ededed', own_text='#141414',
    plain='#0a0a0a', underline='#d9d9d9', narration='#c6c6c6', dash='#dcdcdc', quote='#c4c4c4',
    footer_icon='#c9c9c9', pill_bg='#f6f6f6', placeholder='#b5b5b5', emoji_bg='#d2d2d2', thumb='#c9c9c9',
    scroll='#d5d5d555')
wechat_gray_css += """
.phone .transfer-card { background: linear-gradient(150deg, #c9c9c9, #b4b4b4); color: #fff; border-radius: 16px; }
.phone .location-card, .phone .share-card { background: #f4f4f4; border: 0; border-radius: 14px; color: #8a8a8a; }
.phone .image-description { background: #f4f4f4; border: 0; border-radius: 14px; color: #a3a3a3; }
.phone .sticker-image { border-radius: 8px; }
.phone .bubble .message-image { border-radius: 8px; }
.phone .retracted-message { color: #cfcfcf; }
"""

wechat_lav_css = wechat_common(
    page='#fbf8fb', name='#c1b8c9', icons='#d3c3dd', avatar_bg='#efe8f3',
    divider='#c2bac9', own_bg='#ebe4ef', own_text='#221e29',
    plain='#0a0a0a', underline='#e2d8e2', narration='#c2bbc7', dash='#cdbfd6', quote='#c2bbc7',
    footer_icon='#d3c3dd', pill_bg='#f1ebf5', placeholder='#b3a1bd', emoji_bg='#c9b6d4', thumb='#c9b6d4',
    scroll='#c9b9d555')
wechat_lav_css += """
.phone .transfer-card { background: linear-gradient(150deg, #b39ad0, #9d84bd); color: #fff; border-radius: 16px; }
.phone .location-card, .phone .share-card { background: #f3edf7; border: 0; border-radius: 14px; color: #8d7c98; }
.phone .image-description { background: #f3edf7; border: 0; border-radius: 14px; color: #a493b1; }
.phone .sticker-image { border-radius: 8px; }
.phone .bubble .message-image { border-radius: 8px; }
.phone .retracted-message { color: #b7a9c1; }
"""

# ---------------- QQ 三配色 ----------------
qq_mono_header = """.phone .skin-qq-header .header-icons.icons-alt { display: flex; color: #a9b6be; }
.phone .skin-qq-header .header-icons.icons-main { display: none; }
.phone .skin-qq-header .header-icons .phone-icon { width: 23px; height: 23px; }"""
qq_mono_footer = """.phone .skin-footer .footer-set-mono { display: flex; color: #9aa0a6; }
.phone .skin-footer .footer-set-main, .phone .skin-footer .footer-emoji, .phone .skin-footer .footer-thumb { display: none; }"""
qq_mono_quote = """.phone .quote-qq .quote-mark { display: block; color: #a9bdd8; font-size: 18px; }
.phone .quote-qq { gap: 10px; }
.phone .quote-qq .quote-arrow { display: none; }"""
qq_mono_own_row = """.phone .message.own .quote-qq { flex-direction: row; }"""
qq_mono_css = qq_common(
    page='#ffffff', name='#7e8892', handle='#b6c1cb', back='#7e8892', header_line='#eceef2',
    peer_bg='#f1f3f6', peer_text='#2e3033', own_bg='#e8effb', own_text='#2e3033',
    receipt='#b8c2cd', quote_text='#2e3033',
    footer_color='#9aa0a6', pill_bg='#f4f5f7', placeholder='#b4bec7',
    avatar_extra='', header_icons_css=qq_mono_header, footer_sets_css=qq_mono_footer, quote_sym_css=qq_mono_quote, quote_own_row=qq_mono_own_row, scroll='#b5c2ce55')
qq_mono_css += """
.phone .skin-footer .footer-voice { display: flex; color: #9aa0a6; }
.phone .skin-footer .footer-burst { display: flex; color: #9aa0a6; }
.phone .transfer-card { background: linear-gradient(150deg, #8ba3bd, #6d89a6); color: #fff; border-radius: 14px; }
.phone .location-card, .phone .share-card { background: #f1f3f6; border: 0; border-radius: 12px; color: #4d565f; }
.phone .image-description { background: #f1f3f6; border: 0; border-radius: 12px; color: #7d8892; }
.phone .sticker-image { border-radius: 8px; }
.phone .bubble .message-image { border-radius: 8px; }
.phone .retracted-message { color: #b8c2cd; }
"""

qq_noir_header = """.phone .skin-qq-header .header-icons.icons-alt { display: none; }
.phone .skin-qq-header .header-icons.icons-main { display: flex; color: #3c3c3c; }
.phone .skin-qq-header .header-icons .phone-icon { width: 23px; height: 23px; }"""
qq_noir_footer = """.phone .skin-footer .footer-set-main { display: flex; color: #191919; }
.phone .skin-footer .footer-set-mono, .phone .skin-footer .footer-burst, .phone .skin-footer .footer-voice { display: none; }
.phone .skin-footer .footer-emoji { display: flex; background: #191919; }
.phone .skin-footer .footer-thumb { display: flex; color: #191919; }
.phone .skin-footer .footer-thumb .phone-icon { width: 24px; height: 24px; }"""
qq_noir_quote = """.phone .quote-qq .quote-mark { display: none; }
.phone .quote-qq .quote-arrow { display: flex; color: #a3a3a3; }
.phone .quote-qq .quote-arrow .phone-icon { width: 19px; height: 19px; }"""
qq_noir_css = qq_common(
    page='#ffffff', name='#161616', handle='#b3b3b3', back='#161616', header_line='#f0f0f0',
    peer_bg='#f2f3f5', peer_text='#2b2b2e', own_bg='#1d1d1f', own_text='#ffffff',
    receipt='#9aa0a6', quote_text='#8a8a8a',
    footer_color='#191919', pill_bg='#f4f5f7', placeholder='#a6a6a6',
    avatar_extra='', header_icons_css=qq_noir_header, footer_sets_css=qq_noir_footer, quote_sym_css=qq_noir_quote, quote_own_row='', scroll='#b5b5b555', name_weight='700')
qq_noir_css += """
.phone .transfer-card { background: linear-gradient(150deg, #3d3d3d, #232323); color: #fff; border-radius: 14px; }
.phone .location-card, .phone .share-card { background: #f2f3f5; border: 0; border-radius: 12px; color: #3a3a3d; }
.phone .image-description { background: #f2f3f5; border: 0; border-radius: 12px; color: #6b6b6e; }
.phone .sticker-image { border-radius: 8px; }
.phone .bubble .message-image { border-radius: 8px; }
.phone .retracted-message { color: #9aa0a6; }
"""

qq_blue_header = """.phone .skin-qq-header .header-icons.icons-alt { display: none; }
.phone .skin-qq-header .header-icons.icons-main { display: flex; color: #1c56e8; }
.phone .skin-qq-header .header-icons .phone-icon { width: 23px; height: 23px; }"""
qq_blue_footer = """.phone .skin-footer .footer-set-main { display: flex; color: #1c56e8; }
.phone .skin-footer .footer-set-mono, .phone .skin-footer .footer-burst, .phone .skin-footer .footer-voice { display: none; }
.phone .skin-footer .footer-emoji { display: flex; background: #0d45f2; }
.phone .skin-footer .footer-thumb { display: flex; color: #1c56e8; }
.phone .skin-footer .footer-thumb .phone-icon { width: 24px; height: 24px; }"""
qq_blue_quote = """.phone .quote-qq .quote-mark { display: none; }
.phone .quote-qq .quote-arrow { display: flex; color: #a0a6ad; }
.phone .quote-qq .quote-arrow .phone-icon { width: 19px; height: 19px; }"""
qq_blue_css = qq_common(
    page='#ffffff', name='#85888e', handle='#b3b3b3', back='#2b57d6', header_line='#eef1f7',
    peer_bg='#f2f4f8', peer_text='#2b2b2e', own_bg='#0d45f2', own_text='#ffffff',
    receipt='#9aa0a6', quote_text='#2b2d30',
    footer_color='#1c56e8', pill_bg='#f4f5f7', placeholder='#b0b6bd',
    avatar_extra='', header_icons_css=qq_blue_header, footer_sets_css=qq_blue_footer, quote_sym_css=qq_blue_quote, quote_own_row='', scroll='#9db9e855')
qq_blue_css += """
.phone .transfer-card { background: linear-gradient(150deg, #2a5cf0, #1a44d8); color: #fff; border-radius: 14px; }
.phone .location-card, .phone .share-card { background: #f2f4f8; border: 0; border-radius: 12px; color: #3a3a3d; }
.phone .image-description { background: #f2f4f8; border: 0; border-radius: 12px; color: #6b6b6e; }
.phone .sticker-image { border-radius: 8px; }
.phone .bubble .message-image { border-radius: 8px; }
.phone .retracted-message { color: #9aa0a6; }
"""

themes = [
  dict(id='phone-guardian-dream', name='梦境白 · Guardian', layout='guardian',
       tokens=dict(background='#f1efec', color='#141414', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.5', bubble='#ffffff', ownBubble='#ffffff'),
       css=guardian_dream_css),
  dict(id='phone-guardian-starry', name='星空夜 · Guardian', layout='guardian',
       tokens=dict(background='#08080d', color='#f5f5f7', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.5', bubble='#14141c', ownBubble='#14141c'),
       css=guardian_starry_css),
  dict(id='phone-guardian-palm', name='深海蓝 · Guardian', layout='guardian',
       tokens=dict(background='#1630a6', color='#f4f7ff', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.5', bubble='#122570', ownBubble='#122570'),
       css=guardian_palm_css),
  dict(id='phone-wechat-mono', name='黑白信笺 · 微信', layout='wechat',
       tokens=dict(background='#ffffff', color='#0c0c0c', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.55', bubble='#f2f2f2', ownBubble='#101010'),
       css=wechat_mono_css),
  dict(id='phone-wechat-gray', name='雾灰手记 · 微信', layout='wechat',
       tokens=dict(background='#ffffff', color='#0a0a0a', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.55', bubble='#f0f0f0', ownBubble='#f0f0f0'),
       css=wechat_gray_css),
  dict(id='phone-wechat-pink', name='香芋紫 · 微信', layout='wechat',
       tokens=dict(background='#fbf8fb', color='#0a0a0a', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.55', bubble='#efe9f4', ownBubble='#ebe4ef'),
       css=wechat_lav_css),
  dict(id='phone-qq-mono', name='清雾蓝 · QQ', layout='qq',
       tokens=dict(background='#ffffff', color='#2e3033', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.55', bubble='#f1f3f6', ownBubble='#e8effb'),
       css=qq_mono_css),
  dict(id='phone-qq-noir', name='玄黑通话 · QQ', layout='qq',
       tokens=dict(background='#ffffff', color='#2b2b2e', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.55', bubble='#f2f3f5', ownBubble='#1d1d1f'),
       css=qq_noir_css),
  dict(id='phone-qq-blue', name='克莱因蓝 · QQ', layout='qq',
       tokens=dict(background='#ffffff', color='#2b2b2e', fontFamily=FONT_TOKENS, fontSize='14px', lineHeight='1.55', bubble='#f2f4f8', ownBubble='#0d45f2'),
       css=qq_blue_css),
]

for t in themes:
    css = t['css']
    assert len(css) <= 30000, (t['id'], len(css))
    assert '<' not in css and '>' not in css, (t['id'], 'angle bracket')
    assert 'expression(' not in css.lower() and 'javascript:' not in css.lower()

path = r"D:\yiyou\酒馆\MomentTheatre-Plus\src\builtin-themes.js"
src = io.open(path, encoding='utf-8').read()

for t in themes:
    id_pos = src.find('"id": "%s"' % t['id'])
    assert id_pos > 0, t['id']
    start = src.rfind('  {\n', 0, id_pos)
    end = src.find('\n  }', id_pos)
    assert start > 0 and end > 0, (t['id'], start, end)
    end += len('\n  }')
    if src[end] == ',':
        end += 1
    entry = dict(id=t['id'], name=t['name'], mode='phone', layout=t['layout'], tokens=t['tokens'], css=t['css'])
    new_text = '  ' + json.dumps(entry, ensure_ascii=False, indent=2).replace('\n', '\n  ') + ','
    src = src[:start] + new_text + src[end:]

io.open(path, 'w', encoding='utf-8', newline='\n').write(src)
print('OK - themes written:', ', '.join('%s(%d chars)' % (t['id'], len(t['css'])) for t in themes))
