"""Prepare a fresh Field Notes project from three local MP4s.

By default only the reference files are accepted. For locally rendered copies
of these scenes, use --regenerated to validate timing, color and positions.
"""
import argparse
from fractions import Fraction
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
ORIGINALS = {
    'solar-loom.mp4':'4708ca4116f3565437204a4961401cb887822239ca0aaaa090613371e7966d63',
    'landscape.mp4':'5bdab10d2cff22de934ff969da7acc69610814118aa33183e52daf7ac81c864a',
    'portrait.mp4':'c1bca697e2cf90cf4e2c8b756b01f478f3eabd1c959a2820e40cc20479fc7419'
}


# Native geometry and decoded frame count. Both studies and Solar Loom run at 30 fps.
FORMATS = {
    'solar-loom.mp4': (1920, 1080, 600),
    'landscape.mp4': (1280, 720, 120),
    'portrait.mp4': (720, 1280, 120),
}
# Frame, red bead x/y, blue area, bright area. Measurements use a 320 x 180 proxy.
LOOM = [(12,.568,.647,.548,.077), (130,.224,.290,.237,.306),
        (172,.476,.187,.260,.227), (219,.741,.156,.272,.229),
        (420,.491,.487,.417,.000), (555,.501,.502,.212,.473)]
# Frame, normalized orange bead x/y and diameter relative to the smaller dimension.
STUDIES = {
    'landscape': [(0,.381,.551,.159), (60,.227,.564,.174), (119,.459,.541,.164)],
    'portrait': [(0,.258,.543,.186), (60,.301,.788,.168), (119,.298,.571,.187)],
}


def digest(path):
    with path.open('rb') as stream:
        h = sha256()
        for chunk in iter(lambda: stream.read(1048576), b''):
            h.update(chunk)
        return h.hexdigest()


def probe(path):
    w, h, count = FORMATS[path.name]
    fields = ('stream=width,height,time_base,duration,avg_frame_rate,r_frame_rate:'
              'stream_side_data=rotation:frame=best_effort_timestamp,width,height')
    command = ['ffprobe', '-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov',
               '-select_streams', 'v', '-show_entries', fields, '-of', 'json', str(path)]
    data = json.loads(subprocess.check_output(command))
    if len(data.get('streams', [])) != 1:
        raise ValueError(f'{path.name} needs one video stream')
    stream = data['streams'][0]
    frames = data.get('frames', [])
    if (stream['width'], stream['height']) != (w, h) or any(
            (f['width'], f['height']) != (w, h) for f in frames):
        raise ValueError(f'{path.name} needs {w} x {h} pixels throughout')
    if any(s.get('rotation', 0) % 360 for s in stream.get('side_data_list', [])):
        raise ValueError(f'Render {path.name} at native orientation without rotation metadata')
    if any(Fraction(stream[k]) != 30 for k in ('avg_frame_rate', 'r_frame_rate')):
        raise ValueError(f'{path.name} needs 30 fps')
    if len(frames) != count or abs(float(stream['duration'])-count/30) > .001:
        raise ValueError(f'{path.name} needs {count} frames in {count//30} seconds')
    tick = Fraction(stream['time_base'])
    for i, f in enumerate(frames):
        timestamp = f['best_effort_timestamp'] * tick
        if abs(timestamp - Fraction(i, 30)) > Fraction(1, 1000):
            raise ValueError(f'{path.name} has an unexpected timestamp at frame {i}')
    return dict(width=w, height=h, frames=count, fps=30, seconds=count//30)


def loom_samples(path):
    select = '+'.join(f'eq(n,{n})' for n,*_ in LOOM)
    filters = f"select='{select}',scale=320:180:flags=area"
    command = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-protocol_whitelist', 'file',
               '-f', 'mov', '-i', str(path), '-an', '-map', '0:v:0', '-vf', filters,
               '-pix_fmt', 'rgb24', '-fps_mode', 'passthrough', '-f', 'rawvideo', 'pipe:1']
    raw = subprocess.check_output(command)
    area = 320 * 180
    if len(raw) != len(LOOM)*area*3:
        raise ValueError('Incomplete Solar Loom frames')
    samples = []
    for i, (n, x, y, blue, bright) in enumerate(LOOM):
        pixels = raw[i*area*3:(i+1)*area*3]
        red = []
        cool = light = 0
        for j in range(0, len(pixels), 3):
            r, g, b = pixels[j:j+3]
            if r>108 and r-g>50 and r-b>50 and g-b<16:
                red.append(j//3)
            if b>60 and b-r>30 and b-g>18:
                cool += 1
            if min(r, g, b)>175:
                light += 1
        if len(red)<15 or abs(cool/area-blue)>.085 or abs(light/area-bright)>.085:
            raise ValueError(f'{path.name} has unexpected colors or lighting at frame {n}')
        cx = (sum(j%320 for j in red)/len(red)+.5)/320
        cy = (sum(j//320 for j in red)/len(red)+.5)/180
        if math.hypot(cx-x, cy-y)>.04:
            raise ValueError(f'{path.name} has an unexpected red bead at frame {n}')
        samples.append(dict(frame=n, red=[round(cx,5),round(cy,5)],
                            blue=round(cool/area,5), bright=round(light/area,5)))
    return samples


def feature(pixels, w, h, frame):
    # Find the largest contiguous orange area. Gold trim and highlights are not the ball.
    orange = set()
    sx = sy = count = 0
    for offset in range(0, len(pixels), 3):
        r, g, b = pixels[offset], pixels[offset+1], pixels[offset+2]
        if r > 114 and r > g+30 and g > b+8 and (r-g) > .56*(g-b):
            orange.add(offset//3)
        if g > r+16 and g > b+6:
            i = offset//3
            sx += i%w+.5
            sy += i//w+.5
            count += 1
    largest = []
    while orange:
        part = [orange.pop()]
        for i in part:
            for j in (i-1,i+1,i-w,i+w):
                if j in orange and abs(i%w-j%w)<=1:
                    orange.remove(j)
                    part.append(j)
        if len(part) > len(largest):
            largest = part
    if len(largest)<120 or count<500:
        raise ValueError(f'No reliable orange ball and green area on frame {frame}')
    # Ignore thin orange reflections at the ends of both distributions.
    # For a filled circle the central 98 percent spans about 93.4 percent of its width.
    xs, ys = sorted(i%w for i in largest), sorted(i//w for i in largest)
    k = len(largest)//100
    cx, cy = (xs[k]+xs[-1-k]+1)/2, (ys[k]+ys[-1-k]+1)/2
    diameter = (xs[-1-k]-xs[k]+ys[-1-k]-ys[k]+2)/(2*.93433)
    return [frame, *[round(v,6) for v in (cx/w,cy/h,diameter/min(w,h),sx/count/w,sy/count/h)]]

def observe(path,w,h):
    cmd = ['ffmpeg','-nostdin','-v','error','-xerror','-protocol_whitelist','file','-f','mov','-i',str(path),
           '-an','-map','0:v:0','-vf',f'scale={w}:{h}:flags=lanczos','-pix_fmt','rgb24',
           '-fps_mode','passthrough','-frames:v','120','-f','rawvideo','pipe:1']
    raw = subprocess.check_output(cmd)
    stride = w*h*3
    if len(raw) != 120*stride:
        raise ValueError(f'Expected 120 frames from {path.name}')
    poses = [feature(raw[i*stride:(i+1)*stride],w,h,i) for i in range(120)]
    # Symmetric five-frame smoothing softens one-pixel mask jitter without a time delay.
    # Keep the green centroid measurements. Only the circle and its size need filtering.
    def stabilize(i,axis):
        return round(sum(poses[min(119,max(0,i+j-2))][axis]*q
                         for j,q in enumerate((1,4,6,4,1)))/16,6)
    poses = [[i,stabilize(i,1),stabilize(i,2),stabilize(i,3),gx,gy]
             for i,_,_,_,gx,gy in poses]
    # Angles are image-space directions toward green pixels, not physical camera angles.
    angles = [round(math.degrees(math.atan2((y-v)*h,(u-x)*w)),2) for _,x,y,_,u,v in poses]
    anchors = []
    for n,x,y,diameter in STUDIES[path.stem]:
        _,cx,cy,d,*_ = poses[n]
        if math.hypot(cx-x,cy-y)>.035 or abs(d-diameter)>.035:
            raise ValueError(f'{path.name} has an unexpected orange bead at frame {n}')
        anchors.append(dict(frame=n, orange=[cx,cy], diameter=d))
    low,high = (0,25) if path.stem=='landscape' else (45,75)
    if not all(low<=a<=high for a in angles[40:90]):
        raise ValueError(f'{path.name} no longer supports the direction in the caption')
    return poses,dict(file=path.name,size=[w,h],count=len(poses),anchors=anchors,degrees=angles)


def prepare(folder, regenerated):
    media = ROOT/'media'
    signals = ROOT/'signals.js'
    if any(p.exists() or p.is_symlink() for p in (media, signals)):
        raise ValueError('Use a fresh project copy without media/ or signals.js')
    report = dict(mode='regenerated' if regenerated else 'reference', originals={},
                  streams={}, tracks={})
    # Inspect the same staged bytes that will be used by the edit. Publish only
    # after checking all three movies. Exclusive paths preserve previous projects.
    with tempfile.TemporaryDirectory(prefix='.prepare-', dir=ROOT) as scratch:
        staged = Path(scratch)
        for name,expected in ORIGINALS.items():
            src = folder/name
            if not src.is_file():
                raise ValueError(f'Missing movie: {name}')
            copied = staged/name
            shutil.copyfile(src, copied)
            actual = digest(copied)
            if not regenerated and actual!=expected:
                raise ValueError(f'Unexpected SHA-256 for {name}. For local scene renders use --regenerated.')
            report['originals'][name] = actual
            report['streams'][name] = probe(copied)
        report['solar_samples'] = loom_samples(staged/'solar-loom.mp4')
        tracks = {}
        for key,w,h in [('landscape',640,360),('portrait',360,640)]:
            tracks[key], report['tracks'][key] = observe(staged/(key+'.mp4'),w,h)
        code = 'globalThis.FIELD_TRACKS='+json.dumps(tracks,separators=(',',':'))+';\n'
        (staged/'signals.js').write_text(code, encoding='utf-8')
        (staged/'measurements.json').write_text(json.dumps(report,indent=2)+'\n', encoding='utf-8')
        media.mkdir()
        for name in (*ORIGINALS,'measurements.json'):
            os.link(staged/name, media/name)
        os.link(staged/'signals.js', signals)
    print(f"Verified three local movies ({report['mode']}). Measured 120 frames in each study.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, help='Folder containing all three MP4s')
    parser.add_argument('--regenerated', action='store_true',
                        help='Accept new renders of the same scenes after timing and visual checks')
    args = parser.parse_args()
    try:
        prepare(args.folder.resolve(), args.regenerated)
    except (OSError, ValueError, KeyError, ZeroDivisionError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))


if __name__=='__main__':
    main()
