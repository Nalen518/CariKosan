-- Reference data (SRD OI-5): areas around UGM and the UGM faculties/schools used for distance
-- filters (LST-01 campusId, LST-04 nearbyCampuses). Launch scope is the UGM area only.
--
-- Campus points come from OpenStreetMap (© OpenStreetMap contributors, ODbL). Where OSM has no
-- point for the faculty itself, the nearest feature clearly belonging to it was used
-- (FIB: its bus stop; Pertanian: its bus stop; Psikologi: its prayer room; SPs: Gedung
-- Pascasarjana). Accuracy is roughly 50–100 m, fine for "km to campus".
--
-- Idempotent: re-running only refreshes names and points.

insert into public.campuses (id, name, short_name, location) values
  ('ugm-bio',       'Fakultas Biologi UGM',                                         'Biologi UGM',   'SRID=4326;POINT(110.37650 -7.76595)'),
  ('ugm-feb',       'Fakultas Ekonomika dan Bisnis UGM',                            'FEB UGM',       'SRID=4326;POINT(110.37940 -7.77059)'),
  ('ugm-farmasi',   'Fakultas Farmasi UGM',                                         'Farmasi UGM',   'SRID=4326;POINT(110.37671 -7.76876)'),
  ('ugm-filsafat',  'Fakultas Filsafat UGM',                                        'Filsafat UGM',  'SRID=4326;POINT(110.38074 -7.77141)'),
  ('ugm-geo',       'Fakultas Geografi UGM',                                        'Geografi UGM',  'SRID=4326;POINT(110.37749 -7.76628)'),
  ('ugm-hukum',     'Fakultas Hukum UGM',                                           'FH UGM',        'SRID=4326;POINT(110.38078 -7.77010)'),
  ('ugm-fib',       'Fakultas Ilmu Budaya UGM',                                     'FIB UGM',       'SRID=4326;POINT(110.37951 -7.77145)'),
  ('ugm-fisipol',   'Fakultas Ilmu Sosial dan Ilmu Politik UGM',                    'Fisipol UGM',   'SRID=4326;POINT(110.37961 -7.76953)'),
  ('ugm-fkg',       'Fakultas Kedokteran Gigi UGM',                                 'FKG UGM',       'SRID=4326;POINT(110.37418 -7.77042)'),
  ('ugm-fkkmk',     'Fakultas Kedokteran, Kesehatan Masyarakat, dan Keperawatan UGM', 'FK-KMK UGM',  'SRID=4326;POINT(110.37500 -7.76882)'),
  ('ugm-fkh',       'Fakultas Kedokteran Hewan UGM',                                'FKH UGM',       'SRID=4326;POINT(110.38412 -7.76759)'),
  ('ugm-kehutanan', 'Fakultas Kehutanan UGM',                                       'Kehutanan UGM', 'SRID=4326;POINT(110.38053 -7.76715)'),
  ('ugm-mipa',      'Fakultas Matematika dan Ilmu Pengetahuan Alam UGM',            'FMIPA UGM',     'SRID=4326;POINT(110.37655 -7.76736)'),
  ('ugm-faperta',   'Fakultas Pertanian UGM',                                       'Faperta UGM',   'SRID=4326;POINT(110.38105 -7.76944)'),
  ('ugm-fapet',     'Fakultas Peternakan UGM',                                      'Fapet UGM',     'SRID=4326;POINT(110.38630 -7.76826)'),
  ('ugm-psikologi', 'Fakultas Psikologi UGM',                                       'Psikologi UGM', 'SRID=4326;POINT(110.37982 -7.77167)'),
  ('ugm-ft',        'Fakultas Teknik UGM',                                          'FT UGM',        'SRID=4326;POINT(110.37265 -7.76525)'),
  ('ugm-ftp',       'Fakultas Teknologi Pertanian UGM',                             'FTP UGM',       'SRID=4326;POINT(110.37993 -7.76888)'),
  ('ugm-sv',        'Sekolah Vokasi UGM',                                           'SV UGM',        'SRID=4326;POINT(110.37398 -7.77464)'),
  ('ugm-sps',       'Sekolah Pascasarjana UGM',                                     'SPs UGM',       'SRID=4326;POINT(110.37827 -7.76500)')
on conflict (id) do update
  set name = excluded.name, short_name = excluded.short_name, location = excluded.location;

-- Kos neighbourhoods within ~3 km of the UGM campus, as students and owners name them.
insert into public.areas (name) values
  ('Pogung'), ('Sendowo'), ('Sekip'), ('Karangmalang'), ('Klebengan'), ('Sagan'),
  ('Karangwuni'), ('Blimbingsari'), ('Terban'), ('Kuningan'), ('Barek'), ('Samirono'),
  ('Gejayan'), ('Jakal'), ('Kocoran'), ('Condongcatur')
on conflict (name) do nothing;
