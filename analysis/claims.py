"""Check the narration against the claims ledger (notes/claims.md)."""
import re

NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?")


def numbers_in(text):
    """Numbers written in digits in `text`, without thousands separators."""
    return {m.group().replace(",", "").rstrip(".") for m in NUMBER.finditer(text)}


def missing_numbers(scenes, ledger_text):
    """
    Numbers said in the storyboard that the ledger does not hold.

    A number counts as held when it is written in digits in the "Said" column
    of a ledger row (the first cell of a table row). Returns `[(scene_id,
    number, line text)]`.
    """
    said = set()
    for row in ledger_text.splitlines():
        if row.startswith("|"):
            said |= numbers_in(row.split("|")[1])
    missing = []
    for scene_id, scene in scenes.items():
        for line in scene["lines"]:
            for number in sorted(numbers_in(line["text"]) - said):
                missing.append((scene_id, number, line["text"]))
    return missing
