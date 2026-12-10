"""Narration: its length before any audio exists (the voice itself comes later)."""
import re


def count_words(text):
    """Words of a spoken line; a hyphenated number counts for each of its parts."""
    return len(re.findall(r"[^\W_]+(?:'[^\W_]+)?", text))


def estimate_scenes(scenes, words_per_minute):
    """
    Length of each scene from reading speed: the words of the spoken form
    (`tts`) at `words_per_minute`, plus the pause after each line.

    Returns one dict per scene: `id`, `title`, `words`, `seconds`, `target_s`.
    """
    rows = []
    for scene_id, scene in scenes.items():
        words = sum(count_words(line["tts"]) for line in scene["lines"])
        pauses = sum(line["pauseAfterMs"] for line in scene["lines"]) / 1000
        rows.append({
            "id": scene_id,
            "title": scene.get("title", scene_id),
            "words": words,
            "seconds": words * 60 / words_per_minute + pauses,
            "target_s": scene.get("target_s"),
        })
    return rows


def format_clock(seconds):
    return f"{int(seconds // 60)}:{int(round(seconds % 60)):02d}"
