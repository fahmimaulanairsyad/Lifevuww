            </div> <!-- end .main-container -->
        </main> <!-- end .app-main -->
    </div> <!-- end .app-layout -->

    <!-- Streak Nag Banner (hidden by default, shown by JS) -->
    <div id="nagBanner" class="nag-banner" style="display: none;" role="alert">
        <i class="fas fa-fire nag-icon"></i>
        <span id="nagText" class="nag-text"></span>
        <a href="habits.php" class="nag-cta" aria-label="Buka daftar kebiasaan">
            <i class="fas fa-arrow-right"></i>
        </a>
        <button id="nagClose" class="nag-close" aria-label="Tutup peringatan">
            <i class="fas fa-times"></i>
        </button>
    </div>

    <!-- Modal Pratinjau & Penjelasan Unduh Kartu Karakter -->
    <div class="modal fade" id="charCardPreviewModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content char-card-preview-content">
                <div class="modal-header">
                    <h5 class="modal-title" style="font-size: 1rem; font-weight: 600;"><i class="fas fa-id-badge me-2 text-accent"></i> Kartu Status Karakter</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button>
                </div>
                <div class="modal-body">
                    <p class="mb-3" style="font-size: 0.84rem; color: var(--text-secondary); line-height: 1.55;">
                        Kartu ini adalah ringkasan visual progres RPG-mu di Lifevuww: level, rank, HP, EXP, streak, saldo Gold, relik terpasang, dan radar 5 atribut kehidupan.
                        Gunakan sebagai wallpaper, status, atau bukti perjalanan disiplinmu, lalu bagikan ke sosmed / WhatsApp untuk memamerkan progresmu.
                    </p>
                    <div class="char-card-preview-frame">
                        <img id="charCardPreviewImg" src="" alt="Pratinjau render kartu karakter Lifevuww">
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-core btn-outline" onclick="shareCharCard()">
                        <i class="fas fa-share-alt"></i> Bagikan ke Sosmed / WA
                    </button>
                    <button type="button" class="btn-core btn-accent" onclick="downloadCharCardPng()">
                        <i class="fas fa-download me-1"></i> Simpan PNG (HD)
                    </button>
                </div>
            </div>
        </div>
    </div>

    <script>
        /* ============ Lifevuww Sound Engine (Web Audio, zero assets) ============ */
        /* Defined early: toast/death/shop blocks below depend on it. */
        const LVSound = (() => {
            let ctx = null;
            let pending = [];
            const isOn = () => localStorage.getItem('lv_sound') !== 'off';

            function ac() {
                if (!ctx) {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    if (!AC) return null;
                    ctx = new AC();
                }
                if (ctx.state === 'suspended') ctx.resume().catch(() => {});
                return ctx;
            }

            function tone(freq, delay, dur, type, vol) {
                if (!isOn()) return;
                const c = ac();
                if (!c) return;
                // Browser blocks audio before first gesture: queue and replay on interaction
                if (c.state === 'suspended') {
                    pending.push(() => tone(freq, 0, dur, type, vol));
                    return;
                }
                const t = c.currentTime + (delay || 0);
                const o = c.createOscillator();
                const g = c.createGain();
                o.type = type || 'sine';
                o.frequency.value = freq;
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.02);
                g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
                o.connect(g);
                g.connect(c.destination);
                o.start(t);
                o.stop(t + dur + 0.05);
            }

            function flush() {
                if (ctx && ctx.state === 'running' && pending.length) {
                    const q = pending;
                    pending = [];
                    q.forEach((fn) => fn());
                }
            }
            window.addEventListener('pointerdown', flush);
            window.addEventListener('keydown', flush);

            return {
                tick() { tone(2600, 0, 0.012, 'sine', 0.025); },
                fanfare() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.11)); },
                levelUp() { [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => tone(f, i * 0.09, 0.3, 'triangle', 0.13)); },
                quest() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.08, 0.2, 'triangle', 0.1)); },
                coin() { tone(988, 0, 0.08, 'square', 0.05); tone(1319, 0.08, 0.18, 'square', 0.05); },
                sad() { tone(196, 0, 0.3, 'sawtooth', 0.06); tone(146.8, 0.25, 0.5, 'sawtooth', 0.06); },
                toggle() {
                    const off = isOn();
                    localStorage.setItem('lv_sound', off ? 'off' : 'on');
                    return !off;
                },
                isOn
            };
        })();

        function fireConfetti(opts) {
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const run = () => { if (typeof confetti === 'function') confetti(opts); };
            if (typeof confetti === 'function') {
                run();
            } else {
                window.addEventListener('DOMContentLoaded', run, { once: true });
            }
        }
    </script>

    <!-- Dopamine Toast Notification -->
    <?php if (isset($_SESSION['reward_toast'])):
        $toast = $_SESSION['reward_toast'];
        unset($_SESSION['reward_toast']);
        $isBossToast = !empty($toast['is_boss']) || ($toast['type'] === 'boss');
    ?>
        <div class="dopamine-toast" id="dopamineToast" role="status">
            <div class="toast-icon">
                <i class="fas <?php echo $isBossToast ? 'fa-crown text-warning' : (($toast['type'] === 'quest') ? 'fa-scroll' : 'fa-check'); ?>"></i>
            </div>
            <div class="toast-body">
                <div class="toast-title"><?php echo htmlspecialchars($toast['name']); ?><?php echo $isBossToast ? '' : ' selesai'; ?></div>
                <div class="toast-rewards">
                    <span class="toast-reward exp">+<?php echo $toast['exp']; ?> EXP</span>
                    <span class="toast-reward gold"><i class="fas fa-coins"></i> +<?php echo $toast['gold']; ?></span>
                    <?php if ($isBossToast): ?>
                        <span class="toast-reward streak" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; border-color: rgba(245, 158, 11, 0.4);"><i class="fas fa-trophy"></i> +1 Mastery Trophy</span>
                    <?php endif; ?>
                    <?php if (isset($toast['streak']) && $toast['streak'] > 1): ?>
                        <span class="toast-reward streak"><i class="fas fa-fire"></i> <?php echo $toast['streak']; ?>x streak</span>
                    <?php endif; ?>
                </div>
            </div>
        </div>

        <script>
            // Confetti blast + celebration chime
            fireConfetti({ particleCount: <?php echo $isBossToast ? '110' : '70'; ?>, spread: 65, origin: { y: 0.82 } });
            LVSound.<?php echo $isBossToast ? 'fanfare' : (($toast['type'] === 'quest') ? 'quest' : 'fanfare'); ?>();

            // Hilangkan toast setelah 4.5 detik
            setTimeout(() => {
                const toast = document.getElementById('dopamineToast');
                if (toast) {
                    toast.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
                    toast.style.opacity = '0';
                    toast.style.transform = 'translateY(20px)';
                    setTimeout(() => toast.remove(), 400);
                }
            }, 4500);
        </script>
    <?php endif; ?>

    <!-- Level Up / Rank Up Modal -->
    <?php if (isset($_SESSION['level_up'])):
        $lvlUp = $_SESSION['level_up'];
        unset($_SESSION['level_up']);
    ?>
        <div class="modal fade show" id="levelUpModal" tabindex="-1" style="display: block; background: rgba(0,0,0,0.85);" aria-modal="true" role="dialog">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content text-center p-4" style="border: 1px solid var(--accent); background-color: var(--bg-surface); position: relative; overflow: hidden;">
                    <div style="width: 72px; height: 72px; border-radius: 50%; background-color: var(--accent-dim); border: 2px solid var(--accent); color: var(--accent); display: flex; align-items: center; justify-content: center; font-size: 2.2rem; margin: 0 auto 1.25rem auto;">
                        <i class="fas <?php echo $lvlUp['is_rank_up'] ? 'fa-crown' : 'fa-arrow-circle-up'; ?>"></i>
                    </div>
                    <span class="badge-status accent font-mono mb-2" style="font-size: 0.78rem; padding: 0.3rem 0.8rem;">
                        <?php echo $lvlUp['is_rank_up'] ? 'Rank Up' : 'Level Up'; ?>
                    </span>
                    <h2 class="mb-1" style="font-size: 1.65rem; font-weight: 500; letter-spacing: -0.02em;">
                        Level <?php echo $lvlUp['new_level']; ?> Tercapai
                    </h2>
                    <p class="text-secondary" style="font-size: 0.85rem; margin-bottom: 1.25rem;">
                        Konsistensimu menaikkan level karakter dan memberi +1 Skill Point.
                    </p>
                    
                    <?php if ($lvlUp['is_rank_up']): ?>
                        <div class="p-3 mb-4 text-center" style="background-color: var(--bg-surface-hover); border-radius: var(--radius); border: 1px solid var(--border-subtle);">
                            <div class="text-muted" style="font-size: 0.72rem; margin-bottom: 4px;">Rank baru</div>
                            <div class="font-mono text-accent" style="font-size: 1.1rem; font-weight: 500;">
                                <i class="fas fa-medal me-1"></i> <?php echo htmlspecialchars($lvlUp['new_rank']); ?>
                            </div>
                        </div>
                    <?php endif; ?>

                    <button type="button" class="btn-core btn-primary w-100 py-2" onclick="document.getElementById('levelUpModal').remove();">
                        Lanjutkan
                    </button>
                </div>
            </div>
        </div>
        <script>
            fireConfetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
            setTimeout(() => fireConfetti({ particleCount: 60, angle: 60, spread: 55, origin: { x: 0 } }), 250);
            setTimeout(() => fireConfetti({ particleCount: 60, angle: 120, spread: 55, origin: { x: 1 } }), 400);
            LVSound.levelUp();
        </script>
    <?php endif; ?>

    <!-- Game Over Modal / Alert -->
    <?php if (isset($_SESSION['game_over'])):
        $death = $_SESSION['game_over'];
        unset($_SESSION['game_over']);
    ?>
        <div class="modal fade show" id="deathModal" tabindex="-1" style="display: block; background: rgba(0,0,0,0.85);" aria-modal="true" role="dialog">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content text-center p-4" style="border: 1px solid var(--accent-danger); background-color: var(--bg-surface);">
                    <div style="width: 64px; height: 64px; border-radius: 50%; background-color: rgba(239, 68, 68, 0.15); color: var(--accent-danger); display: flex; align-items: center; justify-content: center; font-size: 2rem; margin: 0 auto 1.5rem auto;">
                        <i class="fas fa-heart"></i>
                    </div>
                    <h3 class="fw-bold mb-2">Waktunya pulih</h3>
                    <p class="text-secondary" style="font-size: 0.9rem;">
                        HP-mu habis. Ambil jeda, lalu mulai lagi dengan satu langkah kecil.
                    </p>
                    <div class="p-3 my-3" style="background-color: var(--bg-base); border-radius: 8px; border: 1px solid var(--border-dim); font-family: var(--font-mono); font-size: 0.85rem;">
                        <div class="text-accent mb-1">EXP, level, dan pencapaianmu tetap tersimpan.</div>
                        <div class="text-muted">Pemulihan ini tidak mereset streak kebiasaan lain.</div>
                    </div>
                    <p class="text-light small mb-4">
                        HP sudah dipulihkan. Pilih satu aktivitas ringan yang bisa kamu selesaikan.
                    </p>
                    <button type="button" class="btn-core btn-primary w-100 py-2" onclick="document.getElementById('deathModal').remove();">
                        Mulai Perlahan
                    </button>
                </div>
            </div>
        </div>
        <script>LVSound.sad();</script>
    <?php endif; ?>

    <script>
    window.addEventListener('load', function () {
        if (new URLSearchParams(window.location.search).get('rift') === '1' && window.openFocusRiftModal) window.openFocusRiftModal('beta');
    });
    </script>
    <!-- Shop purchase coin sound -->
    <?php if (isset($_GET['success']) && in_array($_GET['success'], ['bought', 'healed', 'frozen'], true)): ?>
        <script>window.addEventListener('DOMContentLoaded', () => LVSound.coin());</script>
    <?php endif; ?>

    <!-- Reminder scheduler data (from header nag engine) -->
    <?php $nagIncompleteJs = $nagIncomplete ?? 0; ?>
    <?php if (isset($nagIncomplete)): ?>
    <script>
        window.LV_REMINDER = {
            time: <?php echo json_encode($reminderShort ?? '20:00'); ?>,
            incomplete: <?php echo (int) $nagIncompleteJs; ?>,
            streak: <?php echo (int) ($nagMaxStreak ?? 0); ?>
        };
        // Always-on snapshot for the native shell: re-syncs (or cancels)
        // the daily scheduled nag on every page load.
        window.LV_REMINDER_ALWAYS = {
            time: <?php echo json_encode($reminderShort ?? '20:00'); ?>,
            incomplete: <?php echo (int) $nagIncompleteJs; ?>,
            streak: <?php echo (int) ($nagMaxStreak ?? 0); ?>
        };
    </script>
    <?php endif; ?>

    <!-- Streak nag flag (past reminder time) -->
    <?php if (isset($_SESSION['streak_nag'])):
        $nag = $_SESSION['streak_nag'];
        unset($_SESSION['streak_nag']);
    ?>
    <script>
        window.LV_NAG_NOW = {
            incomplete: <?php echo (int) $nag['incomplete']; ?>,
            streak: <?php echo (int) $nag['max_streak']; ?>
        };
    </script>
    <?php endif; ?>

    <!-- Linear Command Palette Modal (Ctrl+K / Cmd+K) -->
    <div class="modal fade" id="lvCommandPalette" tabindex="-1" aria-hidden="true" style="background: rgba(0,0,0,0.85); backdrop-filter: blur(8px);">
        <div class="modal-dialog modal-dialog-centered" style="max-width: 520px;">
            <div class="modal-content" style="background-color: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: calc(var(--radius) * 1.5); overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.85);">
                <div class="p-3 d-flex align-items-center gap-2" style="border-bottom: 1px solid var(--border-hairline);">
                    <i class="fas fa-search text-muted"></i>
                    <input type="text" id="cpSearchInput" class="form-control border-0 p-0 shadow-none font-sans" placeholder="Ketik perintah atau nama modul..." autocomplete="off" style="background: transparent !important; color: var(--text-primary); font-size: 0.92rem; outline: none !important;">
                    <kbd class="font-mono text-muted" style="font-size: 0.65rem; background: var(--bg-surface-hover); padding: 2px 6px; border-radius: 4px; border: 1px solid var(--border-hairline);">ESC</kbd>
                </div>
                <div id="cpResultsList" class="p-2" style="max-height: 320px; overflow-y: auto;">
                    <!-- Commands rendered dynamically via JS -->
                </div>
                <div class="p-2 px-3 d-flex justify-content-between align-items-center" style="border-top: 1px solid var(--border-hairline); background-color: var(--bg-surface-hover); font-size: 0.72rem; color: var(--text-muted);">
                    <span>Gunakan <kbd style="font-size: 0.65rem;">↑</kbd> <kbd style="font-size: 0.65rem;">↓</kbd> untuk memilih, <kbd style="font-size: 0.65rem;">Enter</kbd> untuk eksekusi</span>
                    <span class="font-mono text-accent">Lifevuww v2.0</span>
                </div>
            </div>
        </div>
    </div>

    <!-- Focus Rift (Pomodoro RPG Deep Work Raid) Modal -->
    <div class="modal fade" id="focusRiftModal" tabindex="-1" aria-hidden="true" style="background: rgba(0,0,0,0.85); backdrop-filter: blur(10px);">
        <div class="modal-dialog modal-dialog-centered" style="max-width: 500px;">
            <div class="modal-content p-4" style="background-color: var(--bg-surface); border: 1px solid var(--accent-border); border-radius: var(--radius); box-shadow: 0 25px 60px rgba(0,0,0,0.85);">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <div class="d-flex align-items-center gap-2">
                        <div style="width: 32px; height: 32px; border-radius: 50%; background: var(--accent-dim); border: 1px solid var(--accent-border); color: var(--accent); display: flex; align-items: center; justify-content: center;">
                            <i class="fas fa-hourglass-half"></i>
                        </div>
                        <div>
                            <h5 class="modal-title mb-0" style="font-size: 1rem; font-weight: 500;">Focus Rift</h5>
                            <span class="text-muted" style="font-size: 0.74rem;">Timer fokus Pomodoro berhadiah EXP &amp; Gold</span>
                        </div>
                    </div>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button>
                </div>

                <!-- Intensity Selection (Alpha, Beta, Crimson) -->
                <div class="mb-3">
                    <label class="form-label text-secondary" style="font-size: 0.78rem;">Pilih durasi</label>
                    <div class="row g-2" id="riftIntensityGroup">
                        <div class="col-4">
                            <div class="rift-intensity-card" data-key="alpha" data-seconds="900" data-exp="10" data-gold="8" style="border-color: rgba(16, 185, 129, 0.3);">
                                <div class="badge-status accent font-mono mb-1" style="font-size: 0.65rem;">15 MNT</div>
                                <div style="font-weight: 600; font-size: 0.78rem;">Alpha Rift</div>
                                <div class="text-muted" style="font-size: 0.68rem;">+10 EXP / +8 G</div>
                            </div>
                        </div>
                        <div class="col-4">
                            <div class="rift-intensity-card active" data-key="beta" data-seconds="1500" data-exp="20" data-gold="15" style="border-color: var(--accent);">
                                <div class="badge-status info font-mono mb-1" style="font-size: 0.65rem;">25 MNT</div>
                                <div style="font-weight: 600; font-size: 0.78rem;">Beta Rift</div>
                                <div class="text-muted" style="font-size: 0.68rem;">+20 EXP / +15 G</div>
                            </div>
                        </div>
                        <div class="col-4">
                            <div class="rift-intensity-card" data-key="crimson" data-seconds="2700" data-exp="40" data-gold="30" style="border-color: rgba(244, 63, 94, 0.3);">
                                <div class="badge-status danger font-mono mb-1" style="font-size: 0.65rem;">45 MNT</div>
                                <div style="font-weight: 600; font-size: 0.78rem;">Crimson Rift</div>
                                <div class="text-muted" style="font-size: 0.68rem;">+40 EXP / +30 G</div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Attribute Training Selection -->
                <div class="mb-3">
                    <label class="form-label text-secondary" style="font-size: 0.78rem;">Atribut yang dilatih</label>
                    <div class="d-flex flex-wrap gap-1" id="riftAttributeGroup">
                        <button type="button" class="rift-attr-pill active" data-attr="Intelligence"><i class="fas fa-brain"></i> Intelligence</button>
                        <button type="button" class="rift-attr-pill" data-attr="Physical"><i class="fas fa-dumbbell"></i> Physical</button>
                        <button type="button" class="rift-attr-pill" data-attr="Health"><i class="fas fa-heart"></i> Health</button>
                        <button type="button" class="rift-attr-pill" data-attr="Wealth"><i class="fas fa-coins"></i> Wealth</button>
                        <button type="button" class="rift-attr-pill" data-attr="Social"><i class="fas fa-users"></i> Social</button>
                    </div>
                </div>

                <!-- SVG Dial & Timer Display -->
                <div class="rift-dial-container">
                    <svg class="rift-svg-dial" viewBox="0 0 200 200">
                        <circle class="rift-svg-track" cx="100" cy="100" r="85"></circle>
                        <circle class="rift-svg-progress" id="riftProgressCircle" cx="100" cy="100" r="85" stroke-dasharray="534" stroke-dashoffset="0" transform="rotate(-90 100 100)"></circle>
                    </svg>
                    <div class="rift-dial-content">
                        <div class="rift-timer-display" id="riftTimerText">25:00</div>
                        <div class="text-muted font-mono" id="riftRewardText" style="font-size: 0.75rem;">+20 EXP • +15 Gold</div>
                    </div>
                </div>

                <div class="p-2 mb-3 text-center" style="background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-hairline); border-radius: var(--radius); font-size: 0.75rem; color: var(--text-secondary);" id="riftChallengeNote">
                    <i class="fas fa-clock text-accent me-1"></i> Selesaikan timer sampai habis untuk menerima reward penuh.
                </div>

                <!-- Ambient Focus Audio (procedural Web Audio, tanpa file MP3) -->
                <div class="mb-3">
                    <label for="riftAmbientSelect" class="form-label text-secondary" style="font-size: 0.78rem;">
                        Audio latar
                    </label>
                    <select class="form-select form-select-sm font-mono" id="riftAmbientSelect" style="font-size: 0.78rem;">
                        <option value="off" selected>Mati (Tanpa Suara Latar)</option>
                        <option value="brown">Brown Noise (Deep Focus)</option>
                        <option value="binaural">Binaural Drone (40Hz Flow State)</option>
                        <option value="rain">Night Rain (Hujan Lembut)</option>
                    </select>
                </div>

                <!-- Control Buttons -->
                <div class="d-flex gap-2">
                    <button type="button" class="btn-core btn-outline flex-grow-1" id="btnRiftToggle">
                        <i class="fas fa-play me-1 text-accent"></i> Mulai Fokus
                    </button>
                    <button type="button" class="btn-core btn-ghost text-muted" id="btnRiftReset" title="Reset Waktu">
                        <i class="fas fa-undo"></i>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- Reusable Dark Confirmation Modal -->
    <div class="modal fade" id="lvConfirmModal" tabindex="-1" aria-hidden="true" style="background: rgba(0,0,0,0.8);">
        <div class="modal-dialog modal-dialog-centered" style="max-width: 380px;">
            <div class="modal-content p-3" style="background-color: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius);">
                <div class="d-flex align-items-center gap-2 mb-2">
                    <div id="lvConfirmIcon" style="width: 32px; height: 32px; border-radius: 50%; background-color: var(--status-warning-dim); color: var(--status-warning); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <i class="fas fa-question-circle"></i>
                    </div>
                    <h5 class="modal-title mb-0" id="lvConfirmTitle" style="font-size: 0.95rem; font-weight: 600;">Konfirmasi</h5>
                </div>
                <p id="lvConfirmMsg" class="text-secondary mb-3" style="font-size: 0.84rem; line-height: 1.5;"></p>
                <div class="d-flex justify-content-end gap-2">
                    <button type="button" class="btn-core btn-ghost" data-bs-dismiss="modal">Batal</button>
                    <button type="button" class="btn-core btn-primary" id="lvConfirmBtn">Lanjutkan</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Mobile Bottom Sheet Drawer for More Menu (<= 768px) -->
    <div class="mobile-more-backdrop" id="mobileMoreBackdrop"></div>
    <div class="mobile-more-drawer" id="mobileMoreDrawer" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Menu Fitur">
        <div class="drawer-handle-bar">
            <div class="drawer-pill-handle"></div>
        </div>
        <div class="drawer-header">
            <div class="d-flex align-items-center gap-2">
                <div class="drawer-header-icon">
                    <i class="fas fa-th-large text-accent"></i>
                </div>
                <div>
                    <h5 class="drawer-title">Menu Lainnya</h5>
                    <span class="drawer-subtitle font-mono">Navigasi Lifevuww</span>
                </div>
            </div>
            <button type="button" class="drawer-close-btn" id="btnMobileMoreClose" aria-label="Tutup Menu">
                <i class="fas fa-times"></i>
            </button>
        </div>
        <?php $curDrawerPage = basename($_SERVER['PHP_SELF']); ?>
        <div class="drawer-grid">
            <a href="journey.php" class="drawer-card <?php echo $curDrawerPage === 'journey.php' ? 'active' : ''; ?>">
                <div class="drawer-card-icon skills"><i class="fas fa-route" aria-hidden="true"></i></div>
                <div class="drawer-card-info"><div class="drawer-card-title">Journey</div><div class="drawer-card-desc">Goal &amp; World Map</div></div>
            </a>
            <!-- 1. Dungeon -->
            <a href="dungeon.php" class="drawer-card <?php echo $curDrawerPage === 'dungeon.php' ? 'active' : ''; ?>">
                <div class="drawer-card-icon dungeon">
                    <i class="fas fa-dungeon"></i>
                </div>
                <div class="drawer-card-info">
                    <div class="drawer-card-title">Dungeon</div>
                    <div class="drawer-card-desc">Boss mingguan &amp; loot</div>
                </div>
                <?php if ($curDrawerPage === 'dungeon.php'): ?>
                    <span class="drawer-card-active-indicator"><i class="fas fa-circle"></i></span>
                <?php endif; ?>
            </a>

            <!-- 2. Jurnal -->
            <a href="journal.php" class="drawer-card <?php echo $curDrawerPage === 'journal.php' ? 'active' : ''; ?>">
                <div class="drawer-card-icon journal">
                    <i class="fas fa-feather-pointed"></i>
                </div>
                <div class="drawer-card-info">
                    <div class="drawer-card-title">Jurnal</div>
                    <div class="drawer-card-desc">Catatan, mood &amp; energi</div>
                </div>
                <?php if ($curDrawerPage === 'journal.php'): ?>
                    <span class="drawer-card-active-indicator"><i class="fas fa-circle"></i></span>
                <?php endif; ?>
            </a>

            <!-- 3. Skills & Companion -->
            <a href="skills.php" class="drawer-card <?php echo $curDrawerPage === 'skills.php' ? 'active' : ''; ?>">
                <div class="drawer-card-icon skills">
                    <i class="fas fa-book-open"></i>
                </div>
                <div class="drawer-card-info">
                    <div class="drawer-card-title">Skills &amp; Pet</div>
                    <div class="drawer-card-desc">Atribut, Skill Tree &amp; Companion</div>
                </div>
                <?php if ($curDrawerPage === 'skills.php'): ?>
                    <span class="drawer-card-active-indicator"><i class="fas fa-circle"></i></span>
                <?php endif; ?>
            </a>

            <!-- 4. Shop -->
            <a href="shop.php" class="drawer-card <?php echo $curDrawerPage === 'shop.php' ? 'active' : ''; ?>">
                <div class="drawer-card-icon shop">
                    <i class="fas fa-store"></i>
                </div>
                <div class="drawer-card-info">
                    <div class="drawer-card-title">Shop</div>
                    <div class="drawer-card-desc">Potion, Relic &amp; hadiah</div>
                </div>
                <?php if ($curDrawerPage === 'shop.php'): ?>
                    <span class="drawer-card-active-indicator"><i class="fas fa-circle"></i></span>
                <?php endif; ?>
            </a>

            <!-- 5. Riwayat -->
            <a href="history.php" class="drawer-card <?php echo $curDrawerPage === 'history.php' ? 'active' : ''; ?>">
                <div class="drawer-card-icon history">
                    <i class="fas fa-chart-line"></i>
                </div>
                <div class="drawer-card-info">
                    <div class="drawer-card-title">Riwayat</div>
                    <div class="drawer-card-desc">Heatmap &amp; log selesai</div>
                </div>
                <?php if ($curDrawerPage === 'history.php'): ?>
                    <span class="drawer-card-active-indicator"><i class="fas fa-circle"></i></span>
                <?php endif; ?>
            </a>

            <!-- 6. Profil -->
            <a href="profile.php" class="drawer-card <?php echo $curDrawerPage === 'profile.php' ? 'active' : ''; ?>">
                <div class="drawer-card-icon profile">
                    <i class="fas fa-user-circle"></i>
                </div>
                <div class="drawer-card-info">
                    <div class="drawer-card-title">Profil</div>
                    <div class="drawer-card-desc">Rank, Achievement &amp; akun</div>
                </div>
                <?php if ($curDrawerPage === 'profile.php'): ?>
                    <span class="drawer-card-active-indicator"><i class="fas fa-circle"></i></span>
                <?php endif; ?>
            </a>

            <!-- 7. Panduan Penggunaan -->
            <button type="button" class="drawer-card text-start" style="background: var(--bg-surface-hover); border: 1px solid var(--border-hairline);" onclick="window.closeMobileMoreDrawer && window.closeMobileMoreDrawer(); window.startLifevuwwTour && window.startLifevuwwTour(true);">
                <div class="drawer-card-icon skills">
                    <i class="fas fa-question-circle"></i>
                </div>
                <div class="drawer-card-info">
                    <div class="drawer-card-title">Panduan</div>
                    <div class="drawer-card-desc">Tour singkat cara pakai</div>
                </div>
            </button>
        </div>
        <div class="drawer-footer">
            <a href="../logout.php" class="drawer-logout-btn" data-confirm="Yakin ingin keluar dari akun?" data-confirm-title="Keluar Akun" data-confirm-variant="danger" data-confirm-btn="Keluar">
                <i class="fas fa-sign-out-alt me-1 text-danger"></i> Keluar dari Akun
            </a>
        </div>
    </div>

    <!-- Bootstrap JS for Modals -->
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/js/bootstrap.bundle.min.js" integrity="sha384-ka7Sk0Gln4gmtz2MlQnikT1wXgYsOg+OMhuP+IlRH9sENBO0LRn5q+8nbTov4+1p" crossorigin="anonymous"></script>

    <script>window.LV_CSRF_TOKEN = <?php echo json_encode(csrf_token()); ?>;</script>
    <script src="../assets/js/app-core.js?v=20261229_01"></script>
</body>
</html>
