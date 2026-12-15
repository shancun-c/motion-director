"""Probe and decode standalone media with the same local input rules."""

MOVIES = "mov,matroska,mxf,avi,mpeg,mpegts,flv,asf,ogg,nut"
RECORDINGS = "wav,w64,aiff,flac,mp3,aac,caf,ac3,eac3,au,wv,ape,tta,mpc,mpc8,dsf"


def local_input(path, formats):
    # A playlist can reference files that will neither be hashed nor travel with
    # the project. Apply the same allowlist on every pass, even after probing.
    return "-protocol_whitelist", "file", "-format_whitelist", formats, "-i", path


def movie_input(path, *, mp4=False):
    return local_input(path, "mov" if mp4 else MOVIES)


def audio_input(path):
    return local_input(path, MOVIES + "," + RECORDINGS)
