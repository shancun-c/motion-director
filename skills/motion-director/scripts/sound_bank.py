"""Original synthetic voices. All times inside this module are in seconds or samples."""

from array import array
from collections import deque
from math import cos, exp, pi, sin, tau, tanh
from random import Random
from typing import NamedTuple

RATE = 48_000


class Voice(NamedTuple):
    name: str
    zh: str
    group: str
    seconds: float
    hz: float
    description: str


BANK = {
    "click": Voice("Key click", "轻触", "ui", .065, 1380, "A quick dry contact for precise selections."),
    "latch": Voice("Metal latch", "机械扣合", "ui", .19, 390, "Two stops and a sprung return for hardware."),
    "swipe": Voice("Air pass", "掠风", "transition", .76, 130, "A moving band of air with a falling core."),
    "rise": Voice("Inhale", "蓄势", "transition", 1.45, 110, "Reverse friction and a rising octave before a cut."),
    "pivot": Voice("Turning axle", "转轴", "foley", 1.24, 540, "A slowing train of resonant grains."),
    "room": Voice("Studio air", "室内底噪", "foley", 1.7, 810, "A quiet moving air bed for recorded material."),
    "paper": Voice("Paper turn", "翻纸", "foley", .55, 235, "Overlapping fibres and a page settling."),
    "ink": Voice("Ink stamp", "落印", "foley", .23, 195, "A padded knock against a desk and a dry lift."),
    "drop": Voice("Water drop", "水滴", "foley", .42, 932, "A soft impact, a rising bubble tone and two tiny returns."),
    "rail": Voice("Rail joint", "轮轨", "foley", .7, 98, "Two axles crossing a joint. Shorten the event for a faster pair."),
    "wind": Voice("Winter wind", "风声", "foley", 3.2, 185, "A low gust with a wavering, higher band of air."),
    "kick": Voice("Low impact", "低频落点", "rhythm", .54, 55, "A compact downward pressure wave."),
    "brush": Voice("Wire brush", "刷奏", "rhythm", .22, 2800, "A brushed backbeat with a soft double edge."),
    "mallet": Voice("Rosewood", "木琴", "instrument", .83, 329.63, "A tuned bar over a short wooden resonator."),
    "ceramic": Voice("Porcelain", "瓷音", "instrument", 2.1, 587.33, "A pair of beating rim modes over a hollow body."),
    "felt": Voice("Felt keys", "毡槌琴", "instrument", 2.4, 293.66, "Softly detuned hammered strings."),
    "bass": Voice("Round bass", "拨弦低音", "instrument", 1.03, 73.42, "A plucked low string with a short finger slide."),
    "pluck": Voice("Pizzicato", "木弦拨奏", "instrument", 1.26, 146.83, "A damped string with a short wooden body."),
    "pad": Voice("Cloud", "柔和铺底", "instrument", 2.95, 220, "A slow breath of drifting harmonics."),
    "bow": Voice("Rosin", "弓弦", "instrument", 3.4, 98, "A swelling bowed string with grain and vibrato."),
    "reed": Voice("Bellows", "簧风琴", "instrument", 2.1, 277.18, "Two gently detuned free reeds under changing bellows pressure."),
}


# Ratio, amplitude, ring time. Inharmonic partials put a ceramic rim, a bar and
# the sprung components of a latch in separate acoustic families.
MODES = {
    "click": [(1, 1, .004), (2.01, .49, .003), (3.7, .27, .002)],
    "latch": [(1, .55, .013), (2.41, .4, .009), (5.19, .65, .007), (9.6, .38, .005)],
    "ink": [(1, 1, .04), (1.9, .36, .02), (3.75, .24, .03)],
    "mallet": [(1, 1, .21), (4.01, .35, .049), (9.22, .14, .017), (.51, .17, .045)],
    "ceramic": [(1, .86, .48), (1.006, .37, .41), (2.42, .46, .14), (3.97, .17, .075),
                (.53, .19, .089), (6.71, .17, .026)],
    "felt": [(1, .8, .58), (1.002, .42, .44), (2.002, .54, .29), (3.009, .32, .27),
             (4.013, .14, .12), (5.029, .12, .09), (7.06, .08, .056)],
}


def ring(out, offset, hz, modes, level, stretch=1.):
    """Excite exponentially damped resonances without a per-sample exp or sin."""
    for ratio, volume, decay in modes:
        if hz * ratio > RATE * .46:
            continue
        angle = tau * hz * ratio / RATE
        lifetime = RATE * decay * stretch
        radius = exp(-1 / lifetime)
        a, b = 2 * radius * cos(angle), -radius * radius
        last, current = 0, level * volume * sin(angle)
        for i in range(offset, min(len(out), offset + round(9 * lifetime))):
            out[i] += current
            last, current = current, a * current + b * last


def grain(out, rng, offset, length, level, cutoff):
    """Short filtered noise packet with a rounded leading edge."""
    low, body = 0., 0.
    coeff = 1 - exp(-tau * cutoff / RATE)
    for i in range(min(length, len(out) - offset)):
        low += coeff * (rng.uniform(-1, 1) - low)
        body += .18 * coeff * (low - body)
        u = i / length
        out[offset + i] += level * (low - body) * sin(pi * u) * (1 - u)


def contacts(out, sound, hz, rng):
    n = len(out)
    if sound in MODES:
        ring(out, 0, hz, MODES[sound], 1, n / (RATE * BANK[sound].seconds))
        if sound == "latch":
            for delay, size, depth in [(0., 1., 1.), (.21, .8, .74), (.31, .26, 1.3)]:
                pos = round(n * delay)
                if pos:
                    ring(out, pos, hz * depth, MODES[sound], size)
                ring(out, pos, hz * .35, MODES["ink"], .57 * size, .52)
                grain(out, rng, pos, round(.011 * RATE), size * 2.1, hz * 17)
        elif sound == "ink":
            grain(out, rng, 0, round(.026 * RATE), 1.4, 2900)
            grain(out, rng, round(n * .45), round(n * .39), .40, 2200)
        else:
            level = 1.5 if sound == "click" else .46
            grain(out, rng, 0, round(.008 * RATE), level, 4500)
            if sound in ("mallet", "felt"):
                ring(out, 0, 132, MODES["ink"], .22, .65)
    elif sound == "brush":
        for start, length, level in [(0, .44, 1), (.12, .88, .36)]:
            grain(out, rng, round(n * start), round(n * length), level, hz * 2)
    elif sound == "paper":
        grain(out, rng, 0, n, .47, hz * 3.7)
        grain(out, rng, round(n * .36), round(n * .56), .64, hz * 1.8)
        for _ in range(27):
            pos = round(n * rng.triangular(0, .72, .27))
            grain(out, rng, pos, rng.randint(740, 2380), rng.uniform(.12, .45), hz * rng.uniform(3, 10))
        ring(out, round(n * .74), hz * .64, MODES["ink"], .12, .71)
        grain(out, rng, round(n * .71), round(n * .22), .54, hz * 3.2)
    elif sound == "pivot":  # Each tooth has its own clearance and pitch.
        grain(out, rng, 0, n, .36, hz * 2)
        teeth = max(3, round(n / RATE * 23))
        for i in range(teeth):
            u = (i + rng.random() * .24) / teeth
            pos = round(n * (.29 * u + .67 * u * u))
            level = rng.uniform(.35, 1) * (1 - .67 * u)
            grain(out, rng, pos, rng.randint(260, 675), level, hz * 4.6)
            ring(out, pos, hz * rng.uniform(.84, 1.2), MODES["click"], level * .26, 2.5)
    else:
        raise ValueError(f"Unknown contact sound: {sound}")


def air(out, sound, hz, rng):
    low, air_band, phase = 0., 0., 0.
    if sound == "room":
        cutoff = 1 - exp(-tau * hz / RATE)
        for i in range(len(out)):
            low += cutoff * (rng.uniform(-1, 1) - low)
            air_band += .007 * (low - air_band)
            env = min(1, i / 3000, (len(out) - i) / 4500)
            out[i] = (low - air_band) * env * (.85 + .15 * sin(i * tau * .27 / RATE))
        return
    for i in range(len(out)):
        u = i / len(out)
        if sound == "rise":
            env = u * u
            pitch = hz * (1 + u * u)
            tone = .24 * sin(phase) + .14 * sin(2.01 * phase) + .1 * sin(4.98 * phase)
        else:
            env = 1 / (1 + ((u - .48) * 7) ** 2)
            pitch = hz * (1.15 - .33 * tanh((u - .48) * 10))
            tone = .12 * sin(phase)
        phase += tau * pitch / RATE
        low += (.025 + .34 * env) * (rng.uniform(-1, 1) - low)
        air_band += .038 * (low - air_band)
        out[i] = env * (tone + low - air_band)


def pluck(out, hz, rng):
    """Fractional-delay string. A short pick comb removes its own harmonics."""
    delay = RATE / hz - .5  # The two-tap damping filter contributes half a sample.
    length, weight = int(delay), delay % 1
    noise, value = [], 0.
    for _ in range(length + 1):
        value += .24 * (rng.uniform(-1, 1) - value)
        noise.append(value)
    pick = round(length * .23)
    line = deque(maxlen=length + 1)
    for i, x in enumerate(noise):
        shape = i / pick if i < pick else (length + 1 - i) / (length + 1 - pick)
        line.append(.36 * (x - noise[i - pick]) + 1.7 * (shape - .5))
    feedback = exp(-4.8 * RATE / (len(out) * hz))
    previous = 0.
    for i in range(len(out)):
        current = line[1] + weight * (line[0] - line[1])
        line.append(.5 * feedback * (current + previous))
        out[i] = previous = current
    ring(out, 0, 139, MODES["ink"], .14)
    grain(out, rng, 0, 650, .26, 2600)


def strings(out, sound, hz, rng):
    n = len(out)
    duration = n / RATE
    filtered = 0.
    for i in range(n):
        t = i / RATE
        u, p = t / duration, tau * hz * t
        if sound == "kick":
            phase = p + tau * 3.3 * (1 - exp(-t * 52))
            out[i] = tanh(1.45 * sin(phase)) * exp(-6 * u)
        elif sound == "bass":
            phase = p + .8 * (1 - exp(-t * 27))
            out[i] = exp(-3.3 * u) * (sin(phase) + .52 * sin(2 * phase)
                                      + .41 * exp(-17 * u) * (sin(3 * phase) + .32 * sin(5 * phase)))
        elif sound == "pad":
            env = min(1, u * 4) * min(1, (1 - u) * 2)
            out[i] = env * (sin(p) + .49 * sin(p * 1.004 + .4 * sin(tau * .42 * t))
                            + .38 * sin(2 * p - .32 * sin(tau * .24 * t))
                            + .22 * sin(3.005 * p) + .12 * sin(pi * u) * sin(5.011 * p))
        else:  # Bow friction opens up the overtones as pressure builds.
            env = sin(pi * u) ** .74
            filtered += .16 * (rng.uniform(-1, 1) - filtered)
            phase = p + .17 * sin(29.8 * t + .65 * sin(3.4 * t)) * env + .028 * filtered
            core = sin(phase) + .67 * sin(2 * phase) + .4 * sin(3 * phase)
            edge = sin(4 * phase) + .74 * sin(5 * phase) + .56 * sin(7 * phase)
            out[i] = env * (core + .34 * env * edge + .22 * filtered + .18 * sin(phase * .994))
    if sound == "bass":
        grain(out, rng, 0, 725, .37, 2900)


def rail(out, hz, rng):
    """Two wheel strikes excite both the carriage and the steel."""
    n = len(out)
    grain(out, rng, 0, n, 1.04, min(1400, hz * 1.6))
    body = [(1, .75, .024), (.52, .91, .081), (1.76, .27, .047), (2.72, .39, .017)]
    steel = [(5.82, .21, .069), (9.71, .22, .048), (14.3, .35, .025),
             (24.7, .27, .021), (36.1, .17, .037), (57.8, .095, .044)]
    for offset, force in [(0, 1), (round(n * rng.uniform(.185, .208)), rng.uniform(.6, .92))]:
        ring(out, offset, hz * rng.uniform(.93, 1.06), body, force)
        ring(out, offset, hz * rng.uniform(.985, 1.014), steel, force)
        grain(out, rng, offset, round(.014 * RATE), force * 2.5, 8650)
        grain(out, rng, offset, round(.059 * RATE), force * 3.4, 760)
        ring(out, offset + round(.023 * RATE), hz * .85, body, force * .72, 1.1)


def wind(out, hz, rng):
    """Take the band-pass outputs of two moving state-variable filters."""
    low = edge = body = hiss = flutter = 0.
    base = tau * hz / RATE
    phase = rng.uniform(0, tau)
    for i in range(len(out)):
        u, t = i / len(out), i / RATE
        noise = rng.uniform(-1, 1)
        flutter += .00023 * (noise - flutter)
        gust = .68 + .22 * sin(4.2 * t + phase) + .1 * sin(8.4 * t + 1.9)
        cutoff = base * (.7 + .39 * gust + flutter * 2.8)
        body += cutoff * .4 * (noise - low - .83 * body)
        low += cutoff * .4 * body
        hiss += cutoff * (noise - edge - .29 * hiss)
        edge += cutoff * hiss
        out[i] = sin(pi * u) ** 1.3 * gust * (body + .14 * hiss)


def drop(out, hz, rng):
    """Water displaces a small pocket of air. Its short ring rises as the pocket closes."""
    grain(out, rng, 0, round(.016 * RATE), .66, min(hz * 5, 9200))
    ring(out, 0, hz, [(.24, .65, .014), (.47, .28, .009)], .68)
    for start, ratio, level, decay in ((.009, 1., 1., .024), (.078, 1.78, .16, .016),
                                       (.149, 2.25, .054, .009)):
        position = round(start * RATE * rng.uniform(.94, 1.06))
        tone = min(hz * ratio, RATE * .35)
        for i in range(min(len(out) - position, round(8 * decay * RATE))):
            t = i / RATE
            phase = tau * tone * (t - .0026 * (1 - exp(-t * 47)))
            envelope = min(1, 610 * t) * exp(-t / decay)
            out[position + i] += level * envelope * sin(phase)


def reed(out, hz, rng):
    """Pressure bends pitch slightly as the reed starts speaking."""
    phase, twin, air = 0., rng.uniform(.1, .8), 0.
    step = tau * hz / RATE
    beat = rng.uniform(1.0022, 1.0044)
    drift = rng.uniform(0, tau)
    for i in range(len(out)):
        t, u = i / RATE, i / len(out)
        env = min(1, u * 6, t * 12) * min(1, (1 - u) * 4)
        pressure = (.72 + .28 * sin(pi * u)) * (.95 + .05 * sin(t * 17 + drift))
        air += .23 * (rng.uniform(-1, 1) - air)
        bend = 1 - .011 * exp(-t * 28) + .0016 * sin(31 * t + drift) * env + .001 * air
        phase += step * bend
        twin += step * bend * beat
        tone = sin(phase) + .52 * sin(twin) + .41 * sin(2 * phase - .48) + .14 * sin(3 * twin)
        edge = (.28 * sin(3 * phase) + .23 * sin(4 * phase - .6)
                + .17 * sin(5 * twin) + .12 * sin(6 * phase))
        out[i] = env * pressure * (tone + pressure * edge + .093 * air)


def synth(sound, hz, samples, seed):
    """Make a mono, peak-normalized voice with an attack and a clean tail."""
    out = array("f", [0]) * samples
    rng = Random(seed)
    if sound == "pluck":
        pluck(out, hz, rng)
    elif sound == "drop":
        drop(out, hz, rng)
    elif sound == "rail":
        rail(out, hz, rng)
    elif sound == "wind":
        wind(out, hz, rng)
    elif sound == "reed":
        reed(out, hz, rng)
    elif sound in ("swipe", "rise", "room"):
        air(out, sound, hz, rng)
    elif sound in ("kick", "bass", "pad", "bow"):
        strings(out, sound, hz, rng)
    else:
        contacts(out, sound, hz, rng)
    attack = min(samples // 4, 18 if sound in ("click", "latch", "ink") else 108)
    release = min(samples // 6, round(.035 * RATE))
    for i in range(attack):
        out[i] *= .5 - .5 * cos(pi * i / attack)
    for i in range(release):
        out[-i-1] *= .5 - .5 * cos(pi * i / release)
    peak = max(map(abs, out))
    if not peak:
        raise ValueError(f"Silent voice: {sound}")
    return array("f", (x / peak for x in out))
