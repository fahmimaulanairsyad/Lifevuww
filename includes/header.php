<?php
require_once __DIR__ . '/../config/database.php';
secure_session_start();

// Server-to-Client Aura Theme Synchronization
$serverAura = null;
if (isset($_SESSION['user_id'])) {
    if (!empty($_SESSION['user_specialization'])) {
        $specs = game_specializations();
        $specName = $_SESSION['user_specialization'];
        if (isset($specs[$specName])) {
            $serverAura = $specs[$specName]['aura'];
        }
    } else {
        try {
            $stmtSpec = $pdo->prepare("SELECT specialization FROM users WHERE user_id = ?");
            $stmtSpec->execute([$_SESSION['user_id']]);
            $specDb = $stmtSpec->fetchColumn();
            if ($specDb) {
                $_SESSION['user_specialization'] = $specDb;
                $specs = game_specializations();
                if (isset($specs[$specDb])) {
                    $serverAura = $specs[$specDb]['aura'];
                }
            }
        } catch (Exception $e) {}
    }
}
$activeHtmlAura = $serverAura ?: 'emerald';
?>
<!DOCTYPE html>
<html lang="id" data-aura="<?php echo htmlspecialchars($activeHtmlAura); ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title><?php echo isset($pageTitle) ? htmlspecialchars($pageTitle) . ' - Lifevuww' : 'Lifevuww'; ?></title>
    <!-- Favicon -->
    <link rel="icon" href="../assets/images/logo.svg" type="image/svg+xml">
    <!-- PWA -->
    <link rel="manifest" href="../manifest.json">
    <meta name="theme-color" content="#09090b">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="Lifevuww">
    <link rel="apple-touch-icon" href="../assets/icons/apple-touch-icon.png">

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-1BmE4kWBq78iYhFldvKuhfTAU6auU8tT94WrHftjDbrCEXSU1oBoqyl2QvZ6jIW3" crossorigin="anonymous">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" integrity="sha384-3B6NwesSXE7YJlcLI9RpRqGf2p/EgVH8BgoKTaUrmKNDkHPStTQ3EyoYjCGXaOTS" crossorigin="anonymous">
    <!-- Unified Stylesheet (desktop + mobile + APK via media queries) -->
    <link href="../assets/css/style.css?v=20261229_01" rel="stylesheet">
    <!-- Cache-proof mobile v3 fix: inline di head agar tidak pernah tertahan
         cache CSS eksternal di WebView APK / browser HP -->
    <style id="lv-mobile-v3-fix">
        @media (max-width: 768px) {
            #floatingDock .dock-item.dock-mobile-secondary { display: none !important; }
            #floatingDock .dock-item.dock-more-btn { display: inline-flex !important; }
            .top-navbar .nav-hide-mobile, .hud-nav-links .nav-hide-mobile { display: none !important; }
            .week-schedule-grid { grid-template-columns: 1fr !important; min-width: 0 !important; }
            .modal.show { display: flex !important; align-items: flex-end !important; justify-content: center !important; padding: 0 !important; }
            .modal .modal-dialog { width: 100% !important; max-width: 100% !important; margin: 0 auto !important; }
            .modal .modal-content, .custom-modal, .custom-modal-box { width: 100% !important; max-width: 100% !important; margin: 0 auto !important; border-radius: 22px 22px 0 0 !important; }
            .rift-dial-container { width: 190px !important; height: 190px !important; margin: 0.6rem auto !important; position: relative !important; display: flex !important; align-items: center !important; justify-content: center !important; }
            .rift-svg-dial { width: 100% !important; height: 100% !important; top: 0 !important; left: 0 !important; transform: none !important; }
            .rift-dial-content { position: relative !important; z-index: 2 !important; display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; text-align: center !important; gap: 2px !important; }
            .rift-timer-display { font-size: 2.45rem !important; line-height: 1 !important; margin-bottom: 0 !important; }
            #riftRewardText { font-size: 0.72rem !important; margin-top: 2px !important; }
        }
        @media (min-width: 769px) {
            #floatingDock .dock-item.dock-more-btn, #mobileMoreDrawer, #mobileMoreBackdrop { display: none !important; }
        }
    </style>
    <!-- Motion Stack: GSAP + ScrollTrigger + Lenis + Motion -->
    <script defer src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
    <script defer src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js"></script>
    <script defer src="https://cdn.jsdelivr.net/npm/lenis@1.3.32/dist/lenis.min.js"></script>
    <script defer src="../assets/js/lv-motion.js?v=20261229_01"></script>
    <style>
        /* Scoped resilience styles for filters & heatmap */
        .filter-pills-category { display: flex; gap: 0.5rem; overflow-x: auto; padding-bottom: 0.4rem; margin-bottom: 1.25rem; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
        .filter-pills-category::-webkit-scrollbar { display: none; }
        .btn-filter-pill { appearance: none !important; -webkit-appearance: none !important; background-color: var(--bg-surface-hover) !important; border: 1px solid var(--border-hairline) !important; color: var(--text-secondary) !important; font-size: 0.78rem !important; font-family: var(--font-sans) !important; padding: 0.35rem 0.85rem !important; border-radius: 9999px !important; cursor: pointer; white-space: nowrap; transition: all 0.15s ease; display: inline-flex; align-items: center; gap: 0.4rem; outline: none !important; box-shadow: none !important; line-height: 1.2; }
        .btn-filter-pill:hover { color: var(--text-primary) !important; border-color: var(--border-subtle) !important; background-color: var(--bg-surface-hover) !important; }
        .btn-filter-pill.active { background-color: var(--accent-dim) !important; color: var(--accent) !important; border-color: var(--accent) !important; font-weight: 600; }
        .heatmap-track { display: flex !important; flex-wrap: wrap !important; gap: 6px !important; align-items: center !important; max-width: 100% !important; }
        .heatmap-cell { display: inline-block !important; width: 16px !important; height: 16px !important; border-radius: 3px !important; flex-shrink: 0 !important; }
    </style>
    <!-- Aura Theme Engine Initializer (Server Sync + Client Storage) -->
    <script>
        (function() {
            var serverAura = <?php echo json_encode($serverAura); ?>;
            if (serverAura) {
                localStorage.setItem('lv_aura_theme', serverAura);
                document.documentElement.setAttribute('data-aura', serverAura);
            } else {
                var saved = localStorage.getItem('lv_aura_theme') || 'emerald';
                document.documentElement.setAttribute('data-aura', saved);
            }
        })();
    </script>
    <!-- Platform Tagging (Desktop vs Mobile vs APK) -->
    <script>
        (function() {
            var isCap = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
            var isMobile = isCap || window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
            var root = document.documentElement;
            if (isMobile) { root.classList.add('is-mobile'); } else { root.classList.add('is-desktop'); }
            if (isCap) { root.classList.add('is-apk'); }
        })();
    </script>
    <!-- Confetti library for Dopamine feedback -->
    <script defer src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.6.0/dist/confetti.browser.min.js" integrity="sha384-HAH79XdRvHr6axVGh4xQWVCp14kcd32bNk4Xu0sHDHtFQ42n6BAM8ykvB47dGz6D" crossorigin="anonymous"></script>
</head>
<body>
    <div class="app-layout">
        <?php 
        if(isset($_SESSION['user_id'])): 
            // Daily rollover sudah dijalankan di enforce_login() sebelum handler halaman.

            $stmt = $pdo->prepare("SELECT hp, max_hp, gold, exp, streak_freeze, last_daily_check, reminder_time, specialization FROM users WHERE user_id = ?");
            $stmt->execute([$_SESSION['user_id']]);
            $navUser = $stmt->fetch(PDO::FETCH_ASSOC);

            // Sync user specialization to session
            if (!empty($navUser['specialization'])) {
                $_SESSION['user_specialization'] = $navUser['specialization'];
            }

            // ==========================================
            // Pemulihan menjaga progres karakter yang telah diperoleh.
            // ==========================================
            if (($navUser['hp'] ?? 100) <= 0) {
                $recovery = game_recovery_state($navUser);
                $recoverStmt = $pdo->prepare("UPDATE users SET hp = GREATEST(1, max_hp) WHERE user_id = ? AND hp <= 0");
                $recoverStmt->execute([$_SESSION['user_id']]);
                if ($recoverStmt->rowCount() > 0) {
                    $_SESSION['game_over'] = ['recovered' => true];
                }
                $navUser = $recovery['user'];
            }

            // ==========================================
            // STREAK NAG ENGINE (Duolingo-style reminder)
            // Dihitung sekali per request. Dirender sebagai banner
            // + browser Notification di footer.php.
            // ==========================================
            $nagIncomplete = 0;
            $nagMaxStreak = 0;
            try {
                $stmtNag = $pdo->prepare("SELECT COUNT(*) FROM habits WHERE user_id = ? AND completed_today = 0");
                $stmtNag->execute([$_SESSION['user_id']]);
                $nagIncomplete = (int) $stmtNag->fetchColumn();

                $stmtStreak = $pdo->prepare("SELECT COALESCE(MAX(streak), 0) FROM habits WHERE user_id = ?");
                $stmtStreak->execute([$_SESSION['user_id']]);
                $nagMaxStreak = (int) $stmtStreak->fetchColumn();
            } catch (Exception $e) {
                error_log("Nag engine error: " . $e->getMessage());
            }

            $reminderTime = $navUser['reminder_time'] ?? '20:00:00';
            $reminderShort = substr($reminderTime, 0, 5); // HH:MM
            $nowShort = date('H:i');
            // Tampilkan nag hanya jika jam pengingat sudah lewat DAN masih ada habit belum selesai
            if ($nagIncomplete > 0 && $nowShort >= $reminderShort) {
                $_SESSION['streak_nag'] = [
                    'incomplete' => $nagIncomplete,
                    'max_streak' => $nagMaxStreak,
                    'reminder' => $reminderShort
                ];
            }
            // Data level & EXP untuk HUD dan mobile header
            $navExp = (int) ($navUser['exp'] ?? 0);
            $navLevel = calculateLevel($navExp);
            $navNextExp = $navLevel * 100;
            $navCurBase = ($navLevel - 1) * 100;
            $navExpPct = min(100, max(0, (($navExp - $navCurBase) / max(1, ($navNextExp - $navCurBase))) * 100));
            $userRankTitle = calculateRank($navLevel);
        ?>
        <!-- Top Vignette Blur Shield for HUD -->
        <div class="top-vignette-shield"></div>

        <!-- Top Telemetry Cockpit HUD -->
        <header class="telemetry-hud top-navbar">
            <div class="hud-inner">
                <!-- Brand & Rank Title -->
                <a href="dashboard.php" class="hud-brand">
                    <img src="../assets/images/logo.svg" alt="Logo" class="hud-logo">
                    <span class="hud-title">Lifevuww</span>
                    <span class="hud-rank-pill font-mono d-none d-sm-inline-block">
                        <?php echo htmlspecialchars($userRankTitle); ?>
                    </span>
                </a>

                <!-- Telemetry Control Center (Right) -->
                <?php 
                $currentPage = basename($_SERVER['PHP_SELF']); 
                $isMoreActive = in_array($currentPage, ['journey.php', 'dungeon.php', 'journal.php', 'skills.php', 'shop.php', 'history.php', 'profile.php'], true);
                ?>
                <div class="hud-telemetry">
                    <!-- Unified Status Capsule -->
                    <div class="hud-unified-capsule" data-tour-target="hud-vitals">
                        <div class="hud-cap-item text-danger" title="Health Points (HP)">
                            <i class="fas fa-heart"></i>
                            <span class="font-mono" id="hudHpVal"><?php echo $navUser['hp'] ?? 100; ?></span>
                        </div>
                        <div class="hud-cap-divider"></div>
                        <div class="hud-cap-item text-accent" title="Level <?php echo $navLevel; ?> (<?php echo $navExp; ?>/<?php echo $navNextExp; ?> EXP)">
                            <i class="fas fa-bolt"></i>
                            <span class="font-mono" id="hudLevelVal">Lv.<?php echo $navLevel; ?></span>
                            <span class="hud-cap-sub d-none d-md-inline font-mono"><?php echo $navExp; ?>/<?php echo $navNextExp; ?></span>
                        </div>
                        <div class="hud-cap-divider"></div>
                        <div class="hud-cap-item text-warning" title="Saldo Gold">
                            <i class="fas fa-coins"></i>
                            <span class="font-mono" id="hudGoldVal"><?php echo number_format($navUser['gold'] ?? 0); ?></span>
                        </div>
                    </div>

                    <!-- Kalender Pintasan Cepat (Desktop only in top nav) -->
                    <a href="calendar.php" class="hud-cmd-trigger d-none-mobile nav-hide-mobile <?php echo $currentPage == 'calendar.php' ? 'active' : ''; ?>" title="Kalender & Time-Block">
                        <i class="fas fa-calendar-alt text-accent"></i>
                        <span class="font-mono d-none d-lg-inline ms-1" style="font-size: 0.72rem;">Kalender</span>
                    </a>

                    <!-- Focus Rift Timer Trigger (Always visible on mobile & desktop) -->
                    <button type="button" class="hud-cmd-trigger" data-tour-target="hud-focus" onclick="window.openFocusRiftModal && window.openFocusRiftModal();" title="Focus Rift - Timer Fokus">
                        <i class="fas fa-hourglass-half text-accent"></i>
                        <span class="font-mono d-none d-lg-inline ms-1" style="font-size: 0.72rem;">Focus</span>
                    </button>

                    <!-- Quick Command Trigger [Ctrl+K] -->
                    <button type="button" class="hud-cmd-trigger d-none-mobile nav-hide-mobile" onclick="window.openCommandPalette && window.openCommandPalette();" title="Pencarian Cepat (Ctrl+K)">
                        <i class="fas fa-search"></i>
                        <kbd class="font-mono d-none d-md-inline ms-1 cmd-shortcut-kbd">Ctrl+K</kbd>
                    </button>

                    <!-- Interactive Guide / Tour Trigger -->
                    <button type="button" class="hud-btn-icon" id="btnStartGuideTour" onclick="window.startLifevuwwTour && window.startLifevuwwTour(true);" aria-label="Panduan penggunaan" title="Panduan Penggunaan">
                        <i class="fas fa-question-circle"></i>
                    </button>

                    <!-- Sound Toggle -->
                    <button type="button" class="btn-sound-toggle hud-btn-icon d-none-mobile nav-hide-mobile" aria-label="Nyalakan atau matikan suara" title="Audio">
                        <i class="fas fa-volume-up"></i>
                    </button>

                    <!-- Profile Avatar -->
                    <a href="profile.php" class="hud-profile-btn nav-hide-mobile <?php echo $currentPage == 'profile.php' ? 'active' : ''; ?>" title="Profil" aria-label="Profil Pengguna">
                        <i class="fas fa-user-circle"></i>
                    </a>

                    <!-- Logout Quick Action -->
                    <a href="../logout.php" class="hud-btn-icon text-muted" title="Keluar dari akun" aria-label="Keluar dari akun" data-confirm="Yakin ingin keluar dari akun?" data-confirm-title="Keluar Akun" data-confirm-variant="danger" data-confirm-btn="Keluar">
                        <i class="fas fa-sign-out-alt"></i>
                    </a>
                </div>
            </div>
        </header>

        <!-- Floating Navigation Dock -->
        <nav class="floating-magnetic-dock" id="floatingDock" data-tour-target="floating-dock">
            <div class="dock-container">
                <!-- 1. Dashboard -->
                <a href="dashboard.php" class="dock-item <?php echo $currentPage == 'dashboard.php' ? 'active' : ''; ?>" data-tooltip="Dashboard">
                    <i class="fas fa-home"></i>
                    <span class="dock-label">Dashboard</span>
                </a>
                <!-- 2. Habit -->
                <a href="habits.php" class="dock-item <?php echo $currentPage == 'habits.php' ? 'active' : ''; ?>" data-tooltip="Habit">
                    <i class="fas fa-check-square"></i>
                    <span class="dock-label">Habit</span>
                </a>
                <!-- 3. Quest -->
                <a href="quests.php" class="dock-item <?php echo $currentPage == 'quests.php' ? 'active' : ''; ?>" data-tooltip="Quest">
                    <i class="fas fa-map-signs"></i>
                    <span class="dock-label">Quest</span>
                </a>
                <!-- 4. Kalender -->
                <a href="calendar.php" class="dock-item <?php echo $currentPage == 'calendar.php' ? 'active' : ''; ?>" data-tooltip="Kalender">
                    <i class="fas fa-calendar-alt"></i>
                    <span class="dock-label">Kalender</span>
                </a>

                <!-- 5. Menu Extra Drawer Trigger (Mobile Only <= 768px) -->
                <button type="button" class="dock-item dock-more-trigger dock-more-btn dock-mobile-only <?php echo $isMoreActive ? 'active' : ''; ?>" id="btnMobileMoreDrawer" data-tooltip="Menu" aria-label="Menu Tambahan">
                    <i class="fas fa-th-large"></i>
                    <span class="dock-label">Menu</span>
                </button>

                <!-- Desktop items remain inside the mobile drawer at small sizes. -->
                <a href="journey.php" class="dock-item dock-desktop-only dock-mobile-secondary <?php echo $currentPage == 'journey.php' ? 'active' : ''; ?>" data-tooltip="Journey">
                    <i class="fas fa-route"></i>
                    <span class="dock-label">Journey</span>
                </a>
                <a href="dungeon.php" class="dock-item dock-desktop-only dock-mobile-secondary <?php echo $currentPage == 'dungeon.php' ? 'active' : ''; ?>" data-tooltip="Dungeon">
                    <i class="fas fa-dungeon"></i>
                    <span class="dock-label">Dungeon</span>
                </a>
                <a href="journal.php" class="dock-item dock-desktop-only dock-mobile-secondary <?php echo $currentPage == 'journal.php' ? 'active' : ''; ?>" data-tooltip="Jurnal">
                    <i class="fas fa-feather-pointed"></i>
                    <span class="dock-label">Jurnal</span>
                </a>
                <a href="skills.php" class="dock-item dock-desktop-only dock-mobile-secondary <?php echo $currentPage == 'skills.php' ? 'active' : ''; ?>" data-tooltip="Skills">
                    <i class="fas fa-book-open"></i>
                    <span class="dock-label">Skills</span>
                </a>
                <a href="shop.php" class="dock-item dock-desktop-only dock-mobile-secondary <?php echo $currentPage == 'shop.php' ? 'active' : ''; ?>" data-tooltip="Shop">
                    <i class="fas fa-store"></i>
                    <span class="dock-label">Shop</span>
                </a>
                <a href="history.php" class="dock-item dock-desktop-only dock-mobile-secondary <?php echo $currentPage == 'history.php' ? 'active' : ''; ?>" data-tooltip="Riwayat">
                    <i class="fas fa-history"></i>
                    <span class="dock-label">Riwayat</span>
                </a>
                <a href="profile.php" class="dock-item dock-desktop-only dock-mobile-secondary <?php echo $currentPage == 'profile.php' ? 'active' : ''; ?>" data-tooltip="Profil">
                    <i class="fas fa-user-circle"></i>
                    <span class="dock-label">Profil</span>
                </a>
            </div>
        </nav>

        <!-- Bottom Vignette Gradient Behind Floating Dock -->
        <div class="dock-backdrop-fade"></div>
        <?php endif; ?>

        <main class="app-main">
            <div class="main-container">
