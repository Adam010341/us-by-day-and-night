#!/usr/bin/env python3
"""把繪本做成可以改字的簡報檔：python3 slides.py 輸出.pptx   上傳到 Google 雲端硬碟，用 Google 簡報開啟。
圖是投影片背景（不會被拖動），字是文字框，內容和位置取自 book.py 的 TEXT。
"""
import io, os, sys, zipfile
from PIL import Image
from xml.sax.saxutils import escape
from book import TEXT, IMG
E = 6350 # 1920 像素寬的畫面，1 像素 = 6350 EMU（13.333 吋寬）
NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'; CT = 'application/vnd.openxmlformats-officedocument.presentationml'; HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'

def box(n, i, x, y, a, col, s):
    lines = s.split('\n'); quote = s.startswith('「') and s.endswith('」'); P = []; h = 0; w = 0
    for l in lines:
        px = 30 if a == 's' else 56 if quote or (l.startswith('「') and l.endswith('」')) else 46; lh = {30: 1.7, 46: 1.68, 56: 1.6}[px]; h += px * lh; w = max(w, len(l) * px * 1.05)
        rpr = f'lang="zh-TW" sz="{px * 50}" b="1" spc="{0 if px == 30 else 60}"'; font = f'<a:solidFill><a:srgbClr val="{col[1:].upper()}"/></a:solidFill>' + ''.join(f'<a:{t} typeface="Noto Serif TC"/>' for t in ('latin', 'ea', 'cs'))
        run = f'<a:r><a:rPr {rpr}>{font}</a:rPr><a:t>{escape(l)}</a:t></a:r>' if l else f'<a:endParaRPr {rpr}>{font}</a:endParaRPr>'
        P.append(f'<a:p><a:pPr algn="{dict(c="ctr", r="r").get(a, "l")}" marL="0" indent="0"><a:lnSpc><a:spcPct val="{round(lh / 1.448 * 100000)}"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/></a:pPr>{run}</a:p>')
    W = 1800 if a == 'c' else max(700, w * 1.25); L = x - 900 if a == 'c' else x - W if a == 'r' else x; L = max(20, L); W = min(W, 1900 - L)
    return f'<p:sp><p:nvSpPr><p:cNvPr id="{i + 2}" name="字 {n}-{i + 1}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="{round(L * E)}" y="{round(y * E)}"/><a:ext cx="{round(W * E)}" cy="{round((h + 12) * E)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>{"".join(P)}</p:txBody></p:sp>'

def rels(items): return HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + ''.join(f'<Relationship Id="{i}" Type="{R}/{t}" Target="{g}"/>' for i, t, g in items) + '</Relationships>'
def main(out):
    N = range(1, 25); fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'; ln = f'<a:ln w="9525">{fill}</a:ln>'; clr = ''.join(f'<a:{k}><a:srgbClr val="{v}"/></a:{k}>' for k, v in dict(dk1='33202F', lt1='EDE2CF', dk2='33202F', lt2='EDE2CF', accent1='E0B36A', accent2='33202F', accent3='CDBFAE', accent4='8D7470', accent5='B59F95', accent6='D3C3B0', hlink='33202F', folHlink='33202F').items()); fnt = '<a:latin typeface="Noto Serif TC"/><a:ea typeface="Noto Serif TC"/><a:cs typeface=""/>'
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        w = lambda p, s: z.writestr(p, s)
        w('[Content_Types].xml', HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/>' + f'<Override PartName="/ppt/presentation.xml" ContentType="{CT}.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="{CT}.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="{CT}.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' + ''.join(f'<Override PartName="/ppt/slides/slide{n}.xml" ContentType="{CT}.slide+xml"/>' for n in N) + '</Types>')
        w('_rels/.rels', rels([('rId1', 'officeDocument', 'ppt/presentation.xml')]))
        w('ppt/presentation.xml', HEAD + f'<p:presentation {NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + ''.join(f'<p:sldId id="{255 + n}" r:id="rId{n + 1}"/>' for n in N) + '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>')
        w('ppt/_rels/presentation.xml.rels', rels([('rId1', 'slideMaster', 'slideMasters/slideMaster1.xml')] + [(f'rId{n + 1}', 'slide', f'slides/slide{n}.xml') for n in N] + [('rId30', 'theme', 'theme/theme1.xml')]))
        w('ppt/theme/theme1.xml', HEAD + f'<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="book"><a:themeElements><a:clrScheme name="book">{clr}</a:clrScheme><a:fontScheme name="book"><a:majorFont>{fnt}</a:majorFont><a:minorFont>{fnt}</a:minorFont></a:fontScheme><a:fmtScheme name="book"><a:fillStyleLst>{fill * 3}</a:fillStyleLst><a:lnStyleLst>{ln * 3}</a:lnStyleLst><a:effectStyleLst>{"<a:effectStyle><a:effectLst/></a:effectStyle>" * 3}</a:effectStyleLst><a:bgFillStyleLst>{fill * 3}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>')
        w('ppt/slideMasters/slideMaster1.xml', HEAD + f'<p:sldMaster {NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="EDE2CF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>{TREE}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>')
        w('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([('rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'), ('rId2', 'theme', '../theme/theme1.xml')]))
        w('ppt/slideLayouts/slideLayout1.xml', HEAD + f'<p:sldLayout {NS} type="blank"><p:cSld name="Blank"><p:spTree>{TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>')
        w('ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([('rId1', 'slideMaster', '../slideMasters/slideMaster1.xml')]))
        for n in N:
            w(f'ppt/slides/slide{n}.xml', HEAD + f'<p:sld {NS}><p:cSld><p:bg><p:bgPr><a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="rId2"/><a:srcRect/><a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg><p:spTree>{TREE}{"".join(box(n, i, *b) for i, b in enumerate(TEXT.get(n, [])))}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>')
            w(f'ppt/slides/_rels/slide{n}.xml.rels', rels([('rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'), ('rId2', 'image', f'../media/p{n:02d}.jpg')]))
            b = io.BytesIO(); Image.open(os.path.join(IMG, f'{n:02d}.jpg')).convert('RGB').resize((1920, 1080), Image.LANCZOS).save(b, 'JPEG', quality=84); z.writestr(f'ppt/media/p{n:02d}.jpg', b.getvalue(), zipfile.ZIP_STORED) # 縮小一點，上傳比較快
    print('ok', out, round(os.path.getsize(out) / 1e6, 1), 'MB')
if __name__ == '__main__': main(sys.argv[1])
