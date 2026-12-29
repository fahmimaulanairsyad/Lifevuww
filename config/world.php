<?php
// Katalog label tampilan dan peta wilayah Lifevuww (Hybrid Natural: UI Indonesia santai + istilah RPG Inggris).
// Muat dengan $world = require __DIR__ . '/world.php'; tanpa koneksi database.
return [
    'title' => 'Lifevuww World Map',
    'intro' => 'Lima pulau di peta ini mewakili lima atribut utamamu. Setiap Habit atau Quest yang selesai di sebuah atribut akan menumbuhkan pulaunya secara bertahap.',
    'regions' => [
        'aksarimba' => [
            'label' => 'Archive Spire',
            'attribute' => 'Intelligence',
            'purpose' => 'Belajar, membaca, menulis, dan memecahkan masalah.',
        ],
        'lintasura' => [
            'label' => 'Iron Peak',
            'attribute' => 'Physical',
            'purpose' => 'Olahraga, latihan fisik, dan menjaga stamina tubuh.',
        ],
        'teduhara' => [
            'label' => 'Vitality Spring',
            'attribute' => 'Health',
            'purpose' => 'Tidur cukup, hidrasi, nutrisi, dan pemulihan harian.',
        ],
        'bekalara' => [
            'label' => 'Harvest Mill',
            'attribute' => 'Wealth',
            'purpose' => 'Kerja fokus, catatan keuangan, tabungan, dan pengelolaan aset.',
        ],
        'temuraya' => [
            'label' => 'Guild Plaza',
            'attribute' => 'Social',
            'purpose' => 'Relasi keluarga, teman, komunikasi, dan kontribusi sosial.',
        ],
    ],
    'terms' => [
        'habit' => 'Habit',
        'quest' => 'Quest',
        'goal' => 'Goal',
        'milestone' => 'Milestone',
        'focus_rift' => 'Focus Rift',
        'dungeon' => 'Dungeon',
        'boss' => 'Boss',
        'companion' => 'Companion',
        'recovery' => 'Recovery',
        'planned_break' => 'Planned Break',
    ],
    'ranks' => [
        'F-Rank Novice' => 'F-Rank Novice',
        'E-Rank Rookie' => 'E-Rank Rookie',
        'D-Rank Explorer' => 'D-Rank Explorer',
        'C-Rank Vanguard' => 'C-Rank Vanguard',
        'B-Rank Elite' => 'B-Rank Elite',
        'A-Rank Master' => 'A-Rank Master',
        'S-Rank Sovereign' => 'S-Rank Sovereign',
    ],
    'specializations' => [
        'Obsidian Vanguard' => 'Obsidian Vanguard',
        'Arcane Scholar' => 'Arcane Scholar',
        'Crimson Striker' => 'Crimson Striker',
        'Solar Sovereign' => 'Solar Sovereign',
        'Abyssal Archon' => 'Abyssal Archon',
    ],
    'companions' => [
        'obsidian_wolf' => 'Shadow Fang Wolf',
        'chrono_owl' => 'Chrono Starlight Owl',
        'crimson_drake' => 'Crimson Ember Drake',
        'auric_griffin' => 'Auric Sovereign Griffin',
        'aegis_tortoise' => 'Aegis Spirit Tortoise',
    ],
    'companion_stages' => [
        'Hatchling' => 'Hatchling',
        'Awakened' => 'Awakened',
        'Sovereign' => 'Sovereign',
    ],
    'bosses' => [
        'gate_e_crawler' => 'Ironhide Crawler',
        'gate_c_lich' => 'Frostveil Archmage',
        'gate_b_colossus' => 'Obsidian Colossus',
        'gate_a_valkyrie' => 'Crimson Valkyrie',
        'gate_s_monarch' => 'Sovereign of the Abyss',
    ],
    'focus_rifts' => [
        'alpha' => 'Alpha Rift',
        'beta' => 'Beta Rift',
        'crimson' => 'Crimson Rift',
    ],
];
