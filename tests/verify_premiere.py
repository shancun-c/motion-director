"""Measure the actual encoded joins, ink and pitches. Requires FFmpeg and study-requirements."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

import numpy as np

from verify_timbre import decode, note_power


def check(condition, message):
    if not condition:
        raise ValueError(message)


def frames(path, width, height, indices):
    select = "+".join(f"eq(n,{i})" for i in indices)
    raw = decode(path, "-map","0:v:0", "-vf",f"select='{select}'", "-fps_mode","passthrough",
                 "-pix_fmt","rgb24", "-f","rawvideo")
    return np.frombuffer(raw, np.uint8).reshape(len(indices),height,width,3)


def upwind(path,w,h):
    # Constrain the sample to the body of the flag, avoiding the white clouds.
    first, second = frames(path,w,h,[209,210])
    y,x = np.ogrid[:h,:w]
    band = (np.abs(y-h/2)<min(310,h*.31)) & (x>w*.08) & (x<w*.92)
    masks = [band & (img[:,:,1]>146) & (img[:,:,0]>157) for img in (first,second)]
    a,b=masks
    check(min(a.sum(),b.sum())>w*h*.03,"Missing the cream mark or the yacht")
    overlap = (a&b).sum()/(a|b).sum()
    centers = np.array([np.argwhere(mask).mean(axis=0) for mask in masks])
    dy,dx = np.abs(centers[1]-centers[0]) / [h,w]
    print(f"  Mark to hull · overlap {overlap:.3f}, centre travel {dx:.3%} × {dy:.3%}")
    check(max(dx,dy)<.01 and overlap>.80,"Inspect the mast and hull across 209 → 210")


def homeward(path,w,h):
    # Inspect only the characters and stamp. The outer rings continue moving.
    tall=w<h
    full=frames(path,w,h,[309,342,368,399,422,451,479])
    box=(114,246,236,438) if tall else (253,151,485,252)
    dx,dy,bw,bh=box
    x,y=w//2-dx,h//2-dy
    dark=full[:,y:y+bh,x:x+bw,1]<94
    pixels=dark.sum(axis=(1,2))
    check(pixels[-1]>bw*bh*.05,"Missing hand lettering")
    ratios=pixels/pixels[-1]
    sx,sy=(w//2-145,h//2+141) if tall else (w//2+268,h//2+53)
    seal=full[:,sy-28:sy+28,sx-24:sx+24,:]
    red=((seal[:,:,:,0]>153)&(seal[:,:,:,1]<100)).sum(axis=(1,2))
    held=dark[-3:].all(axis=0).sum()/dark[-3:].any(axis=0).sum()
    print(f"  Written ink · {ratios.round(3).tolist()}, seal {red.tolist()}, held {held:.3f}")
    check(ratios[0]<.01 and .14<ratios[1]<ratios[2]<.97 and min(ratios[3:])>.96,
          "Inspect the two writing gestures")
    check(max(red[:3])<10 and min(red[4:])>440 and held>.93,"Inspect the final title and seal")


def phrase(pcm):
    # Detect the strongest of four possible pitches during the first 100 ms of each note.
    notes={105:293.665,126:440,150:329.628,177:493.883}
    mono=pcm.mean(axis=1).tolist()
    for offset in (0,210):
        for at in notes:
            chunk=mono[(at+offset)*1600:(at+offset+3)*1600]
            levels={k:note_power(chunk,f) for k,f in notes.items()}
            check(max(levels,key=levels.get)==at,f"Unexpected pitch at {at+offset}, {levels}")
    take=pcm[90*1600:211*1600].reshape(121,-1)
    peaks=np.abs(take).max(axis=1)
    check(max(peaks)>.01,"No audible waveform")
    return np.sqrt(peaks/peaks.max())


def signal(path,w,h,pcm):
    expected=phrase(pcm)
    indices=[210,211,228,297]
    for f,image in zip(indices,frames(path,w,h,indices)):
        tall=w<h
        if f<=211:
            unit=w*(.87 if tall else .88)/1656
            span,size,base=1464*unit,279*unit,5*unit
        else:
            span,size,base=w-(154 if tall else 266),(435 if tall else 231)*1.35,8
        reference=expected[14:114] if f==297 else expected
        cols=len(reference)
        margin=4 if f==228 else 0  # The handles overlap the ends of this frame.
        xs=((w-span)/2+(np.arange(cols)+.5)*(span/cols)).astype(int)
        reach=int((size+base)/2)+6
        strip=image[h//2-reach:h//2+reach,xs,:].astype(np.int16)
        r,g,b=strip.transpose(2,0,1)
        ink=(r>137)&(r-b>38)&(r>g+11)
        heights=ink.sum(axis=0)
        visible=(heights-base)/size
        diff=np.abs(visible-reference)[margin:cols-margin]
        attacks=np.where(np.diff(visible)>.37)[0]+1
        times=[int(i)+(104 if f==297 else 90) for i in attacks if margin<i<cols-margin]
        print(f"  F{f} · {len(diff)} bars, accents {times}, error mean {diff.mean():.4f}, max {diff.max():.4f}")
        check(times==[105,126,150,177] and diff.mean()<.025 and diff.max()<.08,
              f"Waveform differs from decoded take at F{f}")


def verify(root):
    for name,count in (("upwind",450),("homeward",480),("signal",540)):
        hashes=set()
        for shape,w,h in (("wide",1920,1080),("tall",1080,1920)):
            folder=root/name/shape
            path=folder/"master.mp4"
            report=json.loads((folder/"review/report.json").read_bytes())
            check((report["width"],report["height"],report["frames"])==(w,h,count),"Unexpected cut")
            check(report["technical_pass"] and sha256(path.read_bytes()).hexdigest()==report["evidence"]["sha256"],
                  f"Wrong movie for this review at {path}")
            sound=decode(path,"-map","0:a:0","-ar","48000","-ac","2","-f","f32le")
            hashes.add(sha256(sound).hexdigest())
            print(name,shape)
            if name=="signal":
                signal(path,w,h,np.frombuffer(sound,dtype="<f4").reshape(-1,2))
            else:
                (homeward if name=="homeward" else upwind)(path,w,h)
        check(len(hashes)==1, f"{name} has different audio in the two formats")


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("films",type=Path,help="Path to the films directory in the screening room")
    verify(p.parse_args().films)
