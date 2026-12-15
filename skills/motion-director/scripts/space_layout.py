"""Pinhole projection of selected solids for the review.py layout protocol."""
import bisect
import math


def tangent_limits(h, depth, u, v, p, q):
    """Return extrema of (h + u cos + v sin) / (depth + p cos + q sin).

    At a tangent slope t, (h - t depth)^2 = (u - t p)^2 + (v - t q)^2.
    Return no interval if any part reaches or crosses the camera plane.
    """
    if depth <= math.hypot(p, q):
        return None
    a = depth*depth - p*p - q*q
    b = h*depth - u*p - v*q
    c = h*h - u*u - v*v
    radius = math.sqrt(max(0, b*b - a*c))
    return (b-radius)/a, (b+radius)/a


def project_box(scene, packet, subject):
    """Use both end caps of each slab. Interior points cannot extend their bounds."""
    width, height = scene.plan["width"], scene.plan["height"]
    focal = height/(2*packet[11])
    axes = (packet[8:11], packet[12:15], packet[4:7])  # right, up, front
    flags = dict(id=subject, allow_overlap=True)

    def transform(x, y, z):
        return tuple(u*x + v*y + w*z for u, v, w in axes)

    def sections():
        if subject == "bead":
            pos = transform(*(packet[48+i]-packet[i] for i in range(3)))
            # Each view axis sees the sphere's circular cross section with front.
            r = scene.radius
            yield pos, (r, r, 0), (0, 0, r)
            return
        for i in range(52, len(packet), 4):
            x, cs, sn, scale = packet[i:i+4]
            major, minor = scene.major*scale, scene.minor*scale
            u = transform(0, major*cs, major*sn)
            v = transform(0, -minor*sn, minor*cs)
            for side in (-.5, .5):
                pos = transform(x + side*scene.thickness - packet[0],
                                scene.height - packet[1], -packet[2])
                yield pos, u, v

    left = bottom = math.inf
    right = top = -math.inf
    for (x, y, depth), (ux, uy, p), (vx, vy, q) in sections():
        horizontal = tangent_limits(x, depth, ux, vx, p, q)
        vertical = tangent_limits(y, depth, uy, vy, p, q)
        if horizontal is None or vertical is None:
            return dict(**flags, x=0, y=0, w=width, h=height, clipped=True)
        left, right = min(left, horizontal[0]), max(right, horizontal[1])
        bottom, top = min(bottom, vertical[0]), max(top, vertical[1])
    return dict(**flags, x=width/2 + left*focal, y=height/2 - top*focal,
                w=(right-left)*focal, h=(top-bottom)*focal)


def layout(scene):
    """Validate every frame. Emit boxes only for requested framing obligations."""
    frames = []
    for frame in range(scene.length):
        packet = scene.packet(frame)
        shot = scene.ids[bisect.bisect_right(scene.cuts, frame)-1]
        if shot in scene.framing:
            boxes = [project_box(scene, packet, name) for name in scene.framing[shot]]
            frames.append(dict(frame=frame, shot=shot, boxes=boxes))
    return dict(width=scene.plan["width"], height=scene.plan["height"], frames=frames)
