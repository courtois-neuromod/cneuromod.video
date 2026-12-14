"""The opening sound: an fMRI scanner running the EPI sequence of CNeuroMod.

A scanner sings because its gradient coils move with the current in them, so its sound is,
roughly, the gradient waveform coloured by the mechanical resonances of the coil and the bore.
Here the readout of an EPI train (a trapezoid flipping sign every echo: the buzz) is laid out
shot by shot as in the BOLD protocol of CNeuroMod (several shots a TR: the rattle), then passed
through a few damped resonances. The echo spacing and the resonances are plausible values, not
measured ones: the sound is schematic. With `intro.recording`, a recording of the scanner
running the sequence (CC0, by the CNeuroMod team) is cut into its shots and laid on the same
clock, its share of the sound going from `intro.recorded[0]` to `intro.recorded[1]` at the
apex. A low-pass that opens and closes once a TR, wider TR by
TR, a sub knock on each TR and a short echo make the wobble that leads to the drop.

With `intro.plain` (`plain_intro`), none of that: the recording alone, played as it is, low
under the voice and opening up when the voice stops, then faded out at the apex.

Nothing is typed in seconds of the video: the TR is the length of the opening divided by the
whole number of TRs nearest `intro.tr_s`, so the last TR ends on the drop.
"""
import numpy as np

from analysis.voice import RATE


def _trapezoids(n, lobe_s, ramp_s):
    """`n` lobes of alternating sign, each `lobe_s` long with linear ramps of `ramp_s`."""
    m, r = round(lobe_s * RATE), max(1, round(ramp_s * RATE))
    lobe = np.ones(m)
    lobe[:r] = np.linspace(0, 1, r)
    lobe[-r:] = np.linspace(1, 0, r)
    return np.concatenate([lobe * (1 if k % 2 == 0 else -1) for k in range(n)])


def _shot(length_s, esp_s, n_echo):
    """One excitation: slice select, readout prephaser, the readout train, a spoiler."""
    g = np.zeros(round(length_s * RATE))
    at = round(0.004 * RATE)
    for amp, wave, gap in ((0.7, _trapezoids(1, 2.5e-3, 0.3e-3), 0.002),
                           (-1.0, _trapezoids(1, 1.2e-3, 0.25e-3), 0.010),
                           (1.0, _trapezoids(n_echo, esp_s, 0.12e-3), 0.002),
                           (0.9, _trapezoids(1, 4e-3, 0.5e-3), 0.0)):
        g[at:at + wave.size] += amp * wave[:max(0, g.size - at)]
        at += wave.size + round(gap * RATE)
    return g


def _coil(rng):
    """Impulse response: damped modes of the coil, and a short noisy ring of the bore."""
    t = np.arange(round(0.25 * RATE)) / RATE
    modes = [(580, 0.030, 0.8), (1050, 0.020, 1.0), (1720, 0.012, 0.6),
             (2600, 0.008, 0.4), (3900, 0.004, 0.25)]
    h = sum(a * np.exp(-t / tau) * np.sin(2 * np.pi * f * t) for f, tau, a in modes)
    bore = rng.standard_normal(t.size) * np.exp(-t / 0.06) * 0.15
    return h + np.convolve(bore, h[:400], mode="same") * 0.3


def _recorded_shots(path, tr_s, shots):
    """
    The shots of a recording of the sequence at RATE, in order: cut every `tr_s / shots`
    seconds, where the sound, folded on that period, is quietest (the gap between two shots).
    """
    import wave

    with wave.open(str(path)) as f:
        if f.getframerate() != RATE or f.getsampwidth() != 2:
            raise RuntimeError(f"{path}: expected 16-bit samples at {RATE} Hz.")
        x = np.frombuffer(f.readframes(f.getnframes()), "<i2").reshape(-1, f.getnchannels())
    x = x.mean(axis=1) / 32768
    period = tr_s / shots * RATE
    env = np.convolve(np.abs(x), np.ones(96) / 96, "same")
    k = np.arange(int(x.size // period) - 1) * period
    start = np.argmin([env[(o + k).astype(int)].mean() for o in range(int(period))])
    cuts = (start + np.arange(int((x.size - start) // period) + 1) * period).round().astype(int)
    return [x[a:b] for a, b in zip(cuts[:-1], cuts[1:])]


def _fftconv(x, h):
    n = 1 << int(np.ceil(np.log2(x.size + h.size)))
    return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:x.size]


def _lowpass(x, cutoff_hz):
    """One-pole low-pass whose cutoff moves (an array of Hz, one per sample)."""
    a = np.exp(-2 * np.pi * cutoff_hz / RATE)
    y = np.empty_like(x)
    s = 0.0
    for i in range(x.size):
        s = a[i] * s + (1 - a[i]) * x[i]
        y[i] = s
    return y


def intro_phase(duration_s, intro, n=None):
    """
    Where the opening is in its sequence, in TRs, at each of `n` samples (default: the whole
    `duration_s`): the TR starts at about `intro.tr_s` and shortens to `1/intro.speedup` of
    that at the apex, faster and faster (the rate grows with the square of the time). The rate
    is set so a whole number of TRs ends on the apex.
    """
    n = round(duration_s * RATE) if n is None else n
    u = np.arange(n) / RATE / duration_s
    k = intro["speedup"] - 1
    n_tr = max(1, round(duration_s / intro["tr_s"] * (1 + k / 3)))
    return n_tr * (u + k * u ** 3 / 3) / (1 + k / 3)


def plain_intro(duration_s, intro, open_s, ramp_s):
    """
    The opening sound with `intro.plain`: the recording of the scanner (`intro.recording`)
    played as it is, from the first gap between two of its shots, and faded out over
    `intro.tail_s` from `duration_s`. No speed-up, no synthesis, no wobble, no echo. Its level,
    `intro.level_db` = `[start, under, open]` in dB: from `start` to `under` at `open_s` (when
    the voice stops), rising with the square of the time, so it stays low under the words; then
    up to `open` in `ramp_s`, as the music opens in a pause, and held there. Returns
    `(sound, level_db)` as `mri_intro` does.
    """
    if not intro.get("recording"):
        raise RuntimeError("music.intro.plain needs music.intro.recording.")
    cuts = _recorded_shots(intro["recording"], intro["tr_s"], intro["shots"])
    rec = np.concatenate(cuts)
    n, tail = round(duration_s * RATE), round(intro["tail_s"] * RATE)
    if rec.size < n + tail:
        raise RuntimeError(f"{intro['recording']}: {rec.size / RATE:.2f} s of shots, the opening "
                           f"needs {(n + tail) / RATE:.2f} s.")
    sound = rec[:n + tail].copy()
    sound[n:] *= np.linspace(1, 0, tail)
    if len(intro["level_db"]) != 3:
        raise RuntimeError("music.intro.level_db: with `plain`, give [start, under, open].")
    lo, under, hi = intro["level_db"]
    if not 0 < open_s < duration_s:
        raise RuntimeError(f"music.intro: the voice stops at {open_s:.2f} s, not before the apex.")
    t = np.arange(n + tail) / RATE
    rise = lo + (under - lo) * np.clip(t / open_s, 0, 1) ** 2
    jump = np.clip((t - open_s) / max(ramp_s, 1e-6), 0, 1)
    level = rise + (hi - under) * jump
    return (sound / np.abs(sound).max()).astype(np.float32), level


def mri_intro(duration_s, intro, seed=0):
    """
    The opening sound: its apex at `duration_s`, where it stops; then the echo of its last
    TRs dies away over `intro.tail_s`. Returns `(sound, level_db)`: mono float32 samples at
    RATE, `duration_s + tail_s` long, and the level to play them at along the way, in dB (from
    `intro.level_db[0]` to the last value of `intro.level_db` at the apex, rising faster and
    faster; a middle value, used by `plain_intro`, is ignored).

    `intro` holds `tr_s`, `speedup` (see `intro_phase`), `shots` (excitations a TR), `esp_ms`
    (echo spacing), `n_echo` (echoes in a readout train) and `cutoff_hz` (`[closed, open]`:
    the low-pass of the wobble, closed at each TR, open at mid-TR at the apex). With
    `recording` (a WAV file of the scanner running the sequence, its TR `tr_s`), its shots
    are laid in their order on the shots of the opening, each cut to its interval, and make a
    share of the sound that goes from `recorded[0]` to `recorded[1]` at the apex (linearly).
    """
    rng = np.random.default_rng(seed)
    n = round(duration_s * RATE)
    phase = intro_phase(duration_s, intro, n)
    t = np.arange(n) / RATE

    # The shots, where the phase passes each 1/shots of a TR, each cut to its interval.
    onsets = np.interp(np.arange(0, phase[-1] * intro["shots"]) / intro["shots"], phase, t)
    first = onsets[1] - onsets[0] if onsets.size > 1 else duration_s
    shot = _shot(first * 0.94, intro["esp_ms"] / 1000, intro["n_echo"])
    g = np.zeros(n)
    for a, b in zip(onsets, np.append(onsets[1:], duration_s)):
        i, m = round(a * RATE), min(shot.size, round((b - a) * 0.94 * RATE))
        g[i:i + m] += (1 + 0.04 * rng.standard_normal()) * shot[:min(m, n - i)]
    raw = _fftconv(g, _coil(rng)) + 0.01 * rng.standard_normal(n)
    u = t / duration_s
    if intro.get("recording"):
        rec = np.zeros(n)
        cuts = _recorded_shots(intro["recording"], intro["tr_s"], intro["shots"])
        fade = round(0.002 * RATE)
        for k, (a, b) in enumerate(zip(onsets, np.append(onsets[1:], duration_s))):
            i = round(a * RATE)
            piece = cuts[k % len(cuts)][:min(round((b - a) * RATE), n - i)].copy()
            piece[-fade:] *= np.linspace(1, 0, min(fade, piece.size))
            rec[i:i + piece.size] += piece
        share = np.interp(u, [0, 1], intro["recorded"])
        rms = lambda y: np.sqrt(np.mean(y ** 2)) or 1.0
        raw = (1 - share) * raw / rms(raw) + share * rec / rms(rec)

    # The wobble: a low-pass opening and closing once a TR, wider TR by TR.
    cyc = phase % 1
    closed, opened = intro["cutoff_hz"]
    cutoff = closed + (2 * closed + (opened - 3 * closed) * u ** 1.5) * \
        (0.5 - 0.5 * np.cos(2 * np.pi * cyc))
    wob = _lowpass(_lowpass(raw, cutoff), cutoff)
    # A sub knock on each TR.
    knocks = np.interp(np.arange(np.ceil(phase[-1]) + 1), phase, t)
    since = t - knocks[np.floor(phase).astype(int)]
    sub = np.sin(2 * np.pi * 55 * since * (1 - 0.3 * since)) * np.exp(-since / 0.18)
    dry = wob / np.abs(wob).max() + 0.35 * sub * (0.3 + 0.7 * u)
    lo, hi = intro["level_db"][0], intro["level_db"][-1]
    level = lo + (hi - lo) * u ** 3
    dry *= np.clip((duration_s - t) / 0.03, 0, 1)

    # The stop, then the echo: a delay of a quarter of the first TR, fed back.
    tail = round(intro["tail_s"] * RATE)
    d = round(intro["tr_s"] / 4 * RATE)
    sound = np.concatenate([dry, np.zeros(tail)])
    for k in range(1, (n + tail) // d):
        m = min(n, n + tail - k * d)
        sound[k * d:k * d + m] += 0.4 ** k * dry[:m]
    sound *= np.clip(1 - (np.arange(n + tail) / RATE - duration_s) / intro["tail_s"], 0, 1)
    level = np.concatenate([level, np.full(tail, hi)])
    return (sound / np.abs(sound).max()).astype(np.float32), level
