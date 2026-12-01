"""Parser rules for API_Contract.md §7. Run: python -m unittest discover -s tests (from services/ocr).

All values below are made up; no real KTP data.
"""

import unittest

from app.ktp import Box, parse_ktp


def card(*lines: tuple[float, list[tuple[str, float]]]) -> list[Box]:
    """Builds boxes from (y, [(text, score), ...]) rows; boxes in a row are spaced left to right."""
    out: list[Box] = []
    for y, items in lines:
        for i, (text, score) in enumerate(items):
            out.append(Box(text=text, score=score, x=50 + i * 200, y=y, height=20))
    return out


TYPICAL = card(
    (10, [("PROVINSI DAERAH ISTIMEWA YOGYAKARTA", 0.99)]),
    (40, [("KABUPATEN SLEMAN", 0.98)]),
    (80, [("NIK", 0.99), (":", 0.9), ("3404015203740001", 0.97)]),
    (120, [("Nama", 0.99), (":", 0.9), ("SRI RAHAYU", 0.88)]),
    (150, [("Tempat/Tgl Lahir", 0.97), (":", 0.9), ("SLEMAN, 12-03-1974", 0.93)]),
    (180, [("Jenis Kelamin", 0.98), (":", 0.9), ("PEREMPUAN", 0.95)]),
)


class ParseKtp(unittest.TestCase):
    def test_typical_card(self):
        f = parse_ktp(TYPICAL)
        self.assertEqual(f.nik, "3404015203740001")
        self.assertEqual(f.name, "SRI RAHAYU")
        self.assertEqual(f.dob, "1974-03-12")
        self.assertAlmostEqual(f.conf_nik, 0.97)
        self.assertAlmostEqual(f.conf_name, 0.88)
        self.assertAlmostEqual(f.conf_dob, 0.93)
        self.assertAlmostEqual(f.overall, round((0.97 + 0.88 + 0.93) / 3, 4))

    def test_values_glued_to_labels(self):
        f = parse_ktp(card(
            (80, [("NIK : 3404015203740001", 0.95)]),
            (120, [("Nama : SRI RAHAYU", 0.9)]),
            (150, [("Tempat/Tgl Lahir : SLEMAN, 12-03-1974", 0.9)]),
        ))
        self.assertEqual((f.nik, f.name, f.dob), ("3404015203740001", "SRI RAHAYU", "1974-03-12"))

    def test_full_width_colon_from_the_model(self):
        f = parse_ktp(card((80, [("NIK\uff1a3404015203740001", 0.985)])))
        self.assertEqual(f.nik, "3404015203740001")

    def test_common_misreads_in_digits_are_fixed(self):
        f = parse_ktp(card(
            (80, [("NIK", 0.99), ("34O4 0152 O374 OOO1", 0.8)]),
            (150, [("Tempat/Tgl Lahir", 0.97), ("SLEMAN, 12-O3-1974", 0.9)]),
        ))
        self.assertEqual(f.nik, "3404015203740001")
        self.assertEqual(f.dob, "1974-03-12")

    def test_nik_must_be_16_digits(self):
        f = parse_ktp(card((80, [("NIK", 0.99), (":", 0.9), ("340401520374", 0.97)])))
        self.assertIsNone(f.nik)
        self.assertEqual(f.conf_nik, 0.0)

    def test_rows_are_grouped_by_height_not_order(self):
        boxes = list(reversed(TYPICAL))
        # Slight vertical wobble inside a row must not split it.
        boxes.append(Box(text="SRI RAHAYU", score=0.5, x=999, y=500, height=20))
        f = parse_ktp(boxes)
        self.assertEqual(f.name, "SRI RAHAYU")
        self.assertEqual(f.dob, "1974-03-12")

    def test_impossible_date_is_null(self):
        f = parse_ktp(card((150, [("Tempat/Tgl Lahir", 0.97), ("SLEMAN, 31-02-1974", 0.9)])))
        self.assertIsNone(f.dob)
        self.assertEqual(f.conf_dob, 0.0)

    def test_unreadable_card_gives_nulls_and_zero_overall(self):
        f = parse_ktp(card((10, [("blurry", 0.2)])))
        self.assertEqual((f.nik, f.name, f.dob), (None, None, None))
        self.assertEqual(f.overall, 0.0)

    def test_missing_field_lowers_overall(self):
        f = parse_ktp([b for b in TYPICAL if "RAHAYU" not in b.text])
        self.assertIsNone(f.name)
        self.assertLess(f.overall, 0.8)


if __name__ == "__main__":
    unittest.main()
