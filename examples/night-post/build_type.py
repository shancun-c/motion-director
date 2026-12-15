"""Draw the Night Post titles from original contours. No source font is read."""
import argparse
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

# Coordinates are in thousandths of an em, measured down from the top of the type body.
def outline(*segments, counter=False):
    edges=[]
    current=segments[0]
    for seg in segments[1:]:
        point=seg[-2:]
        edges.append((current,seg[:-2],point))
        current=point
    if current!=segments[0]:
        edges.append((current,(),segments[0]))
    sign=sum(x*v-u*y for (x,y),_,(u,v) in edges)
    if (sign<0)!=counter:
        edges=[(v,c,u) for u,c,v in reversed(edges)]
    return edges


def box(x,y,r,b,corner=0):
    if not corner:
        return outline((x,y),(r,y),(r,b),(x,b))
    t=corner
    return outline((x+t,y),(r,y),(r,b-t),(r-t,b),(x,b),(x,y+t))


def night():
    return [
        # The falling roof mark and a rail that rises into its right hand terminal.
        outline((398,22),(523,43,589,101),(534,179),(490,173),(466,99,391,40)),
        outline((47,165),(776,165),(835,99),(952,179),(944,213),(61,213)),
        # A sickle-shaped opening to the left of the long stem.
        outline((261,209),(383,269),(352,284),(240,505,41,637),(27,611),(190,413,261,218)),
        outline((180,468),(266,386),(286,399),(286,920),(250,958),(179,967)),
        # Branch of the second radical, a sharp turn and a descending counterstroke.
        outline((489,207),(622,265),(588,283),(506,464,317,610),(298,591),(433,409,489,217)),
        outline((511,348),(770,348),(825,297),(943,377),(904,407),
                (740,855,317,965),(306,938),(651,767,774,395),(492,395)),
        outline((546,444),(645,469,687,530),(651,592),(604,578),(593,513,536,461)),
        outline((452,461),(521,666,733,772),(844,829,975,839),(970,862),
                (893,875,866,953),(693,889,592,781),(487,668,423,478))]


def post():
    return [
        # An open heel on the stamp block, with a tall slit over the crosspiece.
        outline((42,207),(148,254),(148,878),(111,904),(42,909)),
        outline((83,250),(433,250),(477,201),(575,268),(544,302),
                (544,846),(504,879),(447,883),(447,299),(88,299)),
        outline((230,40),(369,61),(341,91),(341,833),(232,833)),
        box(107,521,507,567),
        box(91,789,519,839),
        # The right-hand pouch grows out of the angled fold.
        outline((617,81),(733,134),(733,928),(693,956),(617,965)),
        outline((675,126),(829,126),(872,74),(981,148),(948,174),(815,443),
                (969,542,969,688),(969,824,785,831),(782,775,728,753),
                (731,722),(860,746,860,661),(860,556,766,450),(833,176),(680,176))]


def oval(x,y,w,h,r,inner=False):
    return outline((x+r,y),(x+w-r,y),(x+w,y,x+w,y+r),(x+w,y+h-r),
                   (x+w,y+h,x+w-r,y+h),(x+r,y+h),(x,y+h,x,y+h-r),(x,y+r),
                   (x,y,x+r,y),counter=inner)


def alphabet():
    # Tall caps echo the door posts and the rounded roof of the carriage.
    return {
        ".notdef":(540,[oval(38,132,464,716,20),oval(98,192,344,596,10,True)]),
        "space":(222,[]),
        "uni591C":(1000,night()),
        "uni90AE":(1000,post()),
        "N":(597,[box(48,132,158,880),box(443,132,549,880),
                  outline((48,132),(175,132),(546,880),(421,880))]),
        "I":(252,[box(58,132,194,880)]),
        "G":(588,[outline((536,366),(412,366),(412,313),(412,226,293,226),
                  (165,226,165,363),(165,659),(165,784,293,784),(360,784,412,757),
                  (412,583),(300,583),(300,480),(538,480),(538,831),(427,891,283,891),
                  (36,891,36,646),(36,363),(36,120,293,120),(536,120,536,313))]),
        "H":(584,[box(48,132,175,880),box(409,132,536,880),box(151,437,436,549)]),
        "T":(487,[box(14,132,473,243),box(179,190,308,880)]),
        "P":(550,[box(48,132,177,880),outline((80,132),(283,132),(521,132,521,346),
                  (521,402),(521,610,283,610),(83,610),(83,505),(280,505),
                  (396,505,396,391),(396,346),(396,237,280,237),(80,237))]),
        "O":(590,[oval(36,120,518,771,241),oval(165,227,260,557,128,True)]),
        "S":(538,[outline((493,347),(369,347),(369,313),(369,223,269,223),
                  (171,223,171,305),(171,360,251,411),(377,490),(502,568,502,679),
                  (502,891,261,891),(33,891,33,697),(33,655),(156,655),(156,695),
                  (156,786,262,786),(371,786,371,696),(371,637,293,587),(162,505),
                  (43,428,43,313),(43,120,270,120),(493,120,493,311))]),
        "periodcentered":(294,[oval(62,398,170,170,85)]),
        "two":(548,[outline((41,361),(41,324),(41,120,271,120),(505,120,505,326),
                    (505,454,399,572),(214,770),(511,770),(511,880),(35,880),
                    (35,782),(286,500),(375,402,375,321),(375,227,271,227),
                    (165,227,165,329),(165,361))]),
        "four":(585,[outline((315,132),(427,132),(158,587),(560,587),(560,694),
                     (25,694),(25,592)),box(342,132,466,880)])}


def glyph(strokes):
    pen=TTGlyphPen(None)
    def p(x,y):
        return (x,880-y)
    for contour in strokes:
        pen.moveTo(p(*contour[0][0]))
        for _,control,end in contour:
            if control:
                pen.qCurveTo(p(*control),p(*end))
            else:
                pen.lineTo(p(*end))
        pen.closePath()
    return pen.glyph()


def build(path):
    drawings=alphabet()
    cmap={ord(k):k for k in drawings if len(k)==1}
    cmap.update({32:"space",0x591C:"uni591C",0x90AE:"uni90AE",183:"periodcentered",
                 50:"two",52:"four"})
    font=FontBuilder(1000,isTTF=True)
    font.setupGlyphOrder(list(drawings))
    font.setupCharacterMap(cmap)
    glyphs={name:glyph(strokes) for name,(_,strokes) in drawings.items()}
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics({name:(width,getattr(glyphs[name],"xMin",0))
                                 for name,(width,_) in drawings.items()})
    font.setupHorizontalHeader(ascent=900,descent=-100)
    font.setupNameTable({"familyName":"Night Post Display","styleName":"Regular",
                         "fullName":"Night Post Display","psName":"NightPostDisplay-Regular",
                         "uniqueFontIdentifier":"Night Post Display 1.0",
                         "copyright":"Copyright (c) 2026 shancun-c",
                         "licenseDescription":"MIT. See the accompanying license text."})
    font.setupOS2(sTypoAscender=900,sTypoDescender=-100,usWinAscent=900,usWinDescent=100,
                  usWeightClass=400,fsType=0,fsSelection=0x40)
    font.setupPost()
    stamp=3850070400
    font.font["head"].created=stamp
    font.font["head"].modified=stamp
    with path.open("xb") as output:
        font.save(output)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out",type=Path,help="New TTF path")
    build(parser.parse_args().out)
