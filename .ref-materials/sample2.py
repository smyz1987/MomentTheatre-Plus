from PIL import Image
import os
SRC = r"D:\yiyou\酒馆\MomentTheatre-Plus\.ref-materials\extracted"
def region(name, box, label, mode="dark"):
    im = Image.open(os.path.join(SRC, name)).convert("RGB")
    c = im.crop(box)
    pixels = list(c.getdata())
    if mode == "dark":
        pixels.sort(key=lambda p: sum(p))
        sel = pixels[:max(1,len(pixels)//50)]  # darkest 2%
    elif mode == "sat":
        pixels.sort(key=lambda p: -(max(p)-min(p)))
        sel = pixels[:max(1,len(pixels)//50)]
    else:  # median
        pixels.sort(key=lambda p: sum(p))
        sel = pixels[len(pixels)//2-20:len(pixels)//2+20]
    r = sum(p[0] for p in sel)//len(sel); g = sum(p[1] for p in sel)//len(sel); b = sum(p[2] for p in sel)//len(sel)
    print(f"{label}: #{r:02x}{g:02x}{b:02x}")
N="TempDragFile_20261118_013223.png"
region(N,(600,870,700,970),"C-blue right bubble fill","median")
region(N,(560,1020,690,1050),"C-blue quote text","dark")
region(N,(640,1098,700,1120),"C-blue yidu","dark")
region(N,(200,45,260,80),"C-blue name","sat")
region(N,(255,88,400,115),"C-blue handle","dark")
region(N,(30,50,60,95),"C-blue back arrow","sat")
region(N,(620,1570,700,1630),"C-blue smiley","sat")
region(N,(355,1585,430,1615),"C-blue input pill bg","median")
region(N,(150,1160,300,1200),"C-blue left bubble fill","median")
region(N,(148,1168,300,1196),"C-blue left bubble text","dark")
N2="TempDragFile_20261118_013217.png"
region(N2,(560,600,680,660),"C-lblue right bubble fill","median")
region(N2,(150,210,350,240),"C-lblue left bubble fill","median")
region(N2,(148,215,340,240),"C-lblue left text","dark")
region(N2,(120,248,215,278),"C-lblue quote glyph","dark")
region(N2,(630,680,690,702),"C-lblue yidu","dark")
region(N2,(300,300,500,560),"C-lblue page bg","median")
region(N2,(208,40,268,72),"C-lblue name","dark")
region(N2,(210,85,400,115),"C-lblue handle","dark")
region(N2,(620,60,690,110),"C-lblue wifi icon","dark")
region(N2,(730,55,800,110),"C-lblue gear","dark")
region(N2,(420,1560,730,1640),"C-lblue input pill bg","median")
N3="TempDragFile_20261118_013021.png"
region(N3,(420,190,700,230),"B-bw right bubble fill","median")
region(N3,(110,355,230,390),"B-bw left text","dark")
region(N3,(110,392,230,404),"B-bw left underline","dark")
region(N3,(120,430,600,500),"B-bw narration","dark")
region(N3,(130,600,500,630),"B-bw quote text","dark")
region(N3,(118,598,126,632),"B-bw quote bar","dark")
region(N3,(320,760,420,790),"B-bw time sep","dark")
region(N3,(250,40,340,75),"B-bw name","dark")
region(N3,(280,1500,500,1560),"B-bw input pill","median")
region(N3,(680,40,760,80),"B-bw phone icon","dark")
N4="TempDragFile_20261118_012947.png"
region(N4,(500,160,670,215),"A-white right bubble fill","median")
region(N4,(500,220,680,260),"A-white bubble border-top","dark")
region(N4,(150,455,380,500),"A-white left bubble fill","median")
region(N4,(575,375,685,400),"A-white yidu","dark")
region(N4,(350,1280,430,1320),"A-white time sep","dark")
region(N4,(330,30,470,70),"A-white title","dark")
region(N4,(310,75,490,105),"A-white subtitle","dark")
region(N4,(100,1050,700,1200),"A-white page bg","median")
region(N4,(95,1580,180,1620),"A-white loves text","dark")
N5="TempDragFile_20261118_012952.png"
region(N5,(500,165,680,215),"A-dark right bubble fill","median")
region(N5,(120,460,380,505),"A-dark left bubble fill","median")
region(N5,(575,380,685,405),"A-dark yidu","dark")
region(N5,(330,30,470,70),"A-dark title","dark")
region(N5,(310,80,490,110),"A-dark subtitle","dark")
N6="TempDragFile_20261118_013044.png"
region(N6,(430,190,700,235),"B-lav right bubble fill","median")
region(N6,(110,355,230,390),"B-lav left text","dark")
region(N6,(120,430,600,500),"B-lav narration","dark")
region(N6,(320,760,420,790),"B-lav time sep","dark")
region(N6,(250,40,340,75),"B-lav name","dark")
region(N6,(300,1500,520,1560),"B-lav input pill","median")
region(N6,(680,40,760,80),"B-lav phone icon","dark")
region(N6,(100,1400,600,1500),"B-lav page bg","median")
N7="TempDragFile_20261118_013031.png"
region(N7,(430,190,700,235),"B-fade right bubble fill","median")
region(N7,(110,355,230,390),"B-fade left text","dark")
region(N7,(120,430,600,500),"B-fade narration","dark")
region(N7,(320,760,420,790),"B-fade time sep","dark")
region(N7,(250,40,340,75),"B-fade name","dark")
region(N7,(300,1500,520,1560),"B-fade input pill","median")
N8="TempDragFile_20261118_012956.png"
region(N8,(500,165,680,215),"A-blue right bubble fill","median")
region(N8,(575,380,685,405),"A-blue yidu","dark")
region(N8,(330,30,470,70),"A-blue title","dark")
