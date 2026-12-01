"""Turns OCR text boxes from a KTP photo into NIK, name and date of birth (API_Contract.md §7).

Pure functions only (no OCR engine, no I/O) so the rules can be unit-tested.
Never log what these functions return: the fields are personal data (NFR-SEC-04).
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Box:
    """One recognised text line: its text, recognition score (0..1) and centre point."""

    text: str
    score: float
    x: float
    y: float
    height: float


@dataclass(frozen=True)
class KtpFields:
    nik: str | None
    name: str | None
    dob: str | None  # YYYY-MM-DD
    conf_nik: float
    conf_name: float
    conf_dob: float

    @property
    def overall(self) -> float:
        # A field that could not be read counts as 0, so missing fields pull the score down and
        # the Next.js side marks the submission low_confidence (FR-VER-03).
        return round((self.conf_nik + self.conf_name + self.conf_dob) / 3, 4)


# Characters OCR often confuses with digits inside the NIK.
_DIGIT_FIXES = str.maketrans({"O": "0", "o": "0", "D": "0", "Q": "0", "I": "1", "l": "1",
                              "i": "1", "|": "1", "L": "1", "Z": "2", "z": "2", "S": "5",
                              "s": "5", "B": "8", "b": "6", "G": "6", "T": "7", "?": "7"})

_LABELS = ("PROVINSI", "KABUPATEN", "KOTA", "NIK", "NAMA", "TEMPAT", "TGL", "LAHIR", "JENIS",
           "KELAMIN", "GOL", "DARAH", "ALAMAT", "RT/RW", "RTRW", "KEL/DESA", "KELDESA",
           "KECAMATAN", "AGAMA", "STATUS", "PERKAWINAN", "PEKERJAAN", "KEWARGANEGARAAN",
           "BERLAKU", "HINGGA")

# dd-mm-yyyy, tolerating letters OCR confuses with digits (fixed in _date_in).
_D = r"[0-9OoIlSB]"
_DATE = re.compile(rf"(?<![0-9])({_D}{{1,2}})\s*[-./]\s*({_D}{{1,2}})\s*[-./]\s*({_D}{{4}})(?![0-9])")


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def _key(text: str) -> str:
    """Upper-case letters only, for label matching ("Nama :" → "NAMA")."""
    return re.sub(r"[^A-Z]", "", text.upper())


def rows(boxes: list[Box]) -> list[list[Box]]:
    """Groups boxes into visual rows (same line on the card), each sorted left to right."""
    ordered = sorted(boxes, key=lambda b: b.y)
    out: list[list[Box]] = []
    for b in ordered:
        if out:
            last = out[-1]
            ref = sum(x.y for x in last) / len(last)
            tol = max(8.0, 0.6 * max(x.height for x in last))
            if abs(b.y - ref) <= tol:
                last.append(b)
                continue
        out.append([b])
    return [sorted(r, key=lambda b: b.x) for r in out]


def _after_label(row: list[Box], label_keys: tuple[str, ...]) -> list[Box] | None:
    """The boxes to the right of a label in this row, with the label and ':' stripped."""
    for i, b in enumerate(row):
        if not any(_key(b.text).startswith(lk) for lk in label_keys):
            continue
        rest: list[Box] = []
        # Value glued to the label in the same box: "Nama : SRI RAHAYU" or "Nama SRI RAHAYU".
        if ":" in b.text or ";" in b.text:
            glued = re.split(r"[:;]", b.text, maxsplit=1)[1].strip()
        else:
            glued = b.text.strip().split(" ", 1)[1].strip() if " " in b.text.strip() else ""
        if glued:
            rest.append(Box(glued, b.score, b.x, b.y, b.height))
        for nb in row[i + 1:]:
            t = re.sub(r"^\s*[:;]\s*", "", nb.text).strip()
            if t:
                rest.append(Box(t, nb.score, nb.x, nb.y, nb.height))
        return rest
    return None


def find_nik(all_rows: list[list[Box]]) -> tuple[str | None, float]:
    """A 16-digit NIK (§7: anything else → null with confidence 0). Prefers the 'NIK' row."""

    def candidates(row: list[Box]) -> list[tuple[str, float]]:
        found: list[tuple[str, float]] = []
        for b in row:
            raw = re.sub(r"^.*?NIK\s*[:;]?", "", b.text, flags=re.IGNORECASE)
            digits = re.sub(r"[\s:;.\-]", "", raw).translate(_DIGIT_FIXES)
            if re.fullmatch(r"\d{16}", digits):
                found.append((digits, b.score))
        return found

    nik_rows = [r for r in all_rows if any(_key(b.text).startswith("NIK") for b in r)]
    for r in nik_rows + all_rows:
        c = candidates(r)
        if c:
            nik, score = max(c, key=lambda t: t[1])
            return nik, round(float(score), 4)
    return None, 0.0


def find_name(all_rows: list[list[Box]]) -> tuple[str | None, float]:
    for r in all_rows:
        rest = _after_label(r, ("NAMA",))
        if not rest:
            continue
        text = _norm(" ".join(b.text for b in rest))
        # Keep letters and the punctuation names use; drop stray label words OCR may merge in.
        text = re.sub(r"[^A-Za-z .,'\-]", "", text).strip(" .,-")
        if len(text) < 2 or _key(text) in _LABELS:
            continue
        score = sum(b.score for b in rest) / len(rest)
        return text.upper(), round(float(score), 4)
    return None, 0.0


def _to_iso(d: str, m: str, y: str) -> str | None:
    try:
        parsed = date(int(y), int(m), int(d))
    except ValueError:
        return None
    if not (1900 <= parsed.year <= date.today().year):
        return None
    return parsed.isoformat()


def _date_in(text: str) -> str | None:
    for m in _DATE.finditer(text):
        iso = _to_iso(*(g.translate(_DIGIT_FIXES) for g in m.groups()))
        if iso:
            return iso
    return None


def find_dob(all_rows: list[list[Box]]) -> tuple[str | None, float]:
    """Date from the 'Tempat/Tgl Lahir' row (e.g. 'SLEMAN, 12-03-1974') as YYYY-MM-DD."""
    lahir_rows = [r for r in all_rows if any("LAHIR" in _key(b.text) for b in r)]
    for r in lahir_rows:
        for b in r:
            iso = _date_in(b.text)
            if iso:
                return iso, round(float(b.score), 4)
        iso = _date_in(" ".join(b.text for b in r))
        if iso:
            return iso, round(float(sum(b.score for b in r) / len(r)), 4)
    return None, 0.0


def parse_ktp(boxes: list[Box]) -> KtpFields:
    # NFKC turns full-width punctuation the model sometimes emits ("NIK：3404…") into ASCII.
    clean = [
        Box(unicodedata.normalize("NFKC", b.text), b.score, b.x, b.y, b.height)
        for b in boxes
        if b.text and b.text.strip()
    ]
    all_rows = rows(clean)
    nik, c_nik = find_nik(all_rows)
    name, c_name = find_name(all_rows)
    dob, c_dob = find_dob(all_rows)
    return KtpFields(nik, name, dob, c_nik, c_name, c_dob)
