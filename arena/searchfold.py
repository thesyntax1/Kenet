"""Case folding for search, with Turkish in mind.

`str.lower()` is not enough here. "İ".lower() is two code points ("i" plus a
combining dot), and "I".lower() is a plain "i" while Turkish expects a dotless
"ı" - so a user who types "istanbul" finds neither "İstanbul" nor "ISTANBUL".

Folding replaces İ and ı with i *before* lowering, one character for one
character, which keeps a folded string the same length as its original. Search
results quote a slice of the original text by offset, so that property matters.
"""


def fold(text: object) -> str:
    """Lowercase for comparison; İ, I and ı all become i."""
    return str(text or "").replace("\u0130", "i").lower().replace("\u0131", "i")
