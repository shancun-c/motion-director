"""Limit movie review to standalone media, including when a playlist has a video suffix."""


def movie_input(path, *, mp4=False):
    # AVFormat tests the demuxer before opening referenced segments. Reapply
    # these options to every probe and decode, including the separate QC passes.
    formats = "mov" if mp4 else "mov,matroska,mxf,avi,mpeg,mpegts,flv,asf,ogg,nut"
    return "-protocol_whitelist", "file", "-format_whitelist", formats, "-i", path
