"""Detect energy attacks and fit one constant-tempo grid. No online model or codec."""

from math import ceil, sqrt

RATE = 12_000
HOP = RATE // 100


def attacks(samples):
    """Favor attacks over sustained tones using energy and first-difference energy."""
    envelope, treble, rises = [], [], []
    prev = 0.
    for i in range(0, len(samples), HOP):
        full = high = 0.
        for x in samples[i:i + HOP]:
            full += x * x
            high += (x - prev) ** 2
            prev = x
        level = sqrt(full / HOP)
        edge = sqrt(high / HOP)
        low_rise = max(0, level - 1.22 * max(envelope[-6:], default=0))
        high_rise = max(0, edge - 1.22 * max(treble[-6:], default=0))
        rises.append(low_rise + .75 * high_rise)
        envelope.append(level)
        treble.append(edge)
    strongest = max(rises, default=0)
    floor = max(.0005, strongest * .045, .025 * max(envelope, default=0))
    hits = []
    for i, value in enumerate(rises):
        if value >= floor and value == max(rises[max(0, i - 6):i + 7]):
            if not hits or i - hits[-1][0] > 6:
                hits.append((i, value / strongest))
    return hits


def fit(hits, bpm):
    """Score support in both directions so a dense grid cannot win by construction."""
    period = 6000 / bpm  # ticks of 10 ms
    bins = round(period)
    support = [0.] * bins
    for tick, weight in hits:
        support[round(tick / period * bins) % bins] += weight
    # Use a circular histogram so the first and last bin can share an accent.
    phase = max(range(bins), key=lambda j: support[j] + .82 * (support[j - 1] + support[(j + 1) % bins])
                + .42 * (support[j - 2] + support[(j + 2) % bins])) * period / bins
    aligned, energy, occupied = 0., 0., {}
    for tick, weight in hits:
        energy += weight
        index = round((tick - phase) / period)
        error = abs(tick - phase - index * period)
        if error > 4.5:
            continue
        quality = max(0., 1 - (error / 5) ** 2)
        aligned += weight * quality
        occupied[index] = max(occupied.get(index, 0), quality)
    span = max(1, round((hits[-1][0] - hits[0][0]) / period) + 1)
    precision = aligned / energy
    coverage = min(1., sum(occupied.values()) / span)
    score = 2 * precision * coverage / max(.01, precision + coverage)
    return score, bpm, phase, occupied


def candidates(hits):
    # A coarse search on the busiest 20 seconds prevents a tiny BPM rounding
    # error from smearing a long recording across the whole phase histogram.
    windows = {}
    for hit in hits:
        bucket = (hit[0] - hits[0][0]) // 1000
        for index in (bucket - 1, bucket):
            windows.setdefault(index, []).append(hit)
    section = max(windows.values(), key=lambda items: sum(w for _, w in items))
    if len(section) < 5:
        return []
    coarse = [fit(section, k / 4) for k in range(200, 801)]
    choices = []
    for _, bpm, _, _ in sorted(coarse, reverse=True):
        if all(abs(bpm - other) > 2 for other in choices):
            choices.append(bpm)
            if len(choices) == 6:
                break
    span = hits[-1][0] - hits[0][0]
    steps = max(8, ceil(span / 180))
    results = []
    for center in choices:
        tests = (center + .5 * i / steps for i in range(-steps, steps + 1))
        results.append(max(fit(hits, bpm) for bpm in tests if 50 <= bpm <= 200))
    return sorted(results, reverse=True)


def analyze_audio(samples, fps):
    """Input is mono at 12 kHz. The onset envelope and inferred grid stay separate."""
    hits = attacks(samples)
    length = len(samples) / RATE

    def stamp(tick):
        seconds = tick / 100
        frame = min(ceil(length * fps) - 1, round(seconds * fps))
        return dict(seconds=round(seconds, 5), frame=frame)

    result = dict(seconds=round(length, 6), fps=str(fps), hopMs=10,
                  onsets=[dict(**stamp(i), strength=round(w, 4)) for i, w in hits],
                  bpm=None, fit=None, beats=[], alternatives=[])
    if len(hits) < 5 or hits[-1][0] - hits[0][0] < 180:
        result["status"] = "insufficient_attacks"
        return result
    fits = candidates(hits)
    # Coincidental matches are common in very short, irregular sequences.
    if not fits or fits[0][0] < .5 + 1.6 / len(hits) or len(fits[0][3]) < 5:
        result["status"] = "no_stable_grid"
        return result
    score, bpm, phase, matched = fits[0]
    result.update(bpm=round(bpm, 3), fit=round(score, 3), status="estimated")
    for index in range(min(matched), max(matched) + 1):
        tick = phase + index * 6000 / bpm
        if -1 < tick < length * 100:
            result["beats"].append(stamp(max(0, tick)))
    for quality, other, _, _ in fits[1:]:
        if quality >= score - .13:
            result["alternatives"].append(dict(bpm=round(other, 3), fit=round(quality, 3)))
    return result
