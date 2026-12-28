<?php
// register.php
require_once __DIR__ . '/config/database.php';
secure_session_start();

$username = '';
$email = '';

if ($_SERVER['REQUEST_METHOD'] == 'POST') {
    validate_csrf();
    $username = trim($_POST['username'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $rawPassword = $_POST['password'] ?? '';

    // Validasi server-side
    $usernameLen = mb_strlen($username);
    $emailLen = mb_strlen($email);
    $passLen = strlen($rawPassword);

    if ($usernameLen < 3) {
        $error = "Nama pengguna minimal 3 karakter.";
    } elseif ($usernameLen > 50) {
        $error = "Nama pengguna maksimal 50 karakter.";
    } elseif (strcasecmp($username, 'DemoPlayer') === 0) {
        $error = "Nama pengguna ini dicadangkan.";
    } elseif ($emailLen > 100) {
        $error = "Alamat email maksimal 100 karakter.";
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $error = "Masukkan alamat email yang valid.";
    } elseif ($passLen < 8) {
        $error = "Kata sandi minimal 8 karakter.";
    } elseif ($passLen > 72) {
        $error = "Kata sandi maksimal 72 karakter.";
    } else {
        $stmt = $pdo->prepare("SELECT 1 FROM users WHERE username = ? OR email = ?");
        $stmt->execute([$username, $email]);
        $existing_user = $stmt->fetch();

        if ($existing_user) {
            $error = "Nama pengguna atau email sudah dipakai.";
        } else {
            $password = password_hash($rawPassword, PASSWORD_DEFAULT);
            try {
                $stmt = $pdo->prepare("INSERT INTO users (username, password, email) VALUES (?, ?, ?)");
                $stmt->execute([$username, $password, $email]);
                header("Location: login.php");
                exit();
            } catch (PDOException $e) {
                if ($e->getCode() === '23000' || (isset($e->errorInfo[0]) && $e->errorInfo[0] === '23000')) {
                    $error = "Nama pengguna atau email sudah dipakai.";
                } else {
                    error_log("Registration error: " . $e->getMessage());
                    $error = "Terjadi kesalahan pada sistem. Silakan coba lagi nanti.";
                }
            }
        }
    }
}
?>

<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>Daftar - Lifevuww</title>
    <meta name="description" content="Daftarkan akun Lifevuww baru dan mulai petualangan produktivitas RPG-mu sekarang.">
    
    <!-- OpenGraph & Social Cards -->
    <meta property="og:type" content="website">
    <meta property="og:url" content="https://lifevuww.42web.io/register.php">
    <meta property="og:title" content="Daftar Lifevuww - Gamified Habit Tracker RPG">
    <meta property="og:description" content="Bangun kebiasaan positif dan naikkan level karaktermu di dunia nyata.">
    <meta property="og:image" content="assets/images/logo.svg">
    <meta name="twitter:card" content="summary">

    <!-- Favicon -->
    <link rel="icon" href="assets/images/logo.svg" type="image/svg+xml">
    <!-- PWA -->
    <link rel="manifest" href="manifest.json">
    <meta name="theme-color" content="#09090b">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
    
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet" integrity="sha384-1BmE4kWBq78iYhFldvKuhfTAU6auU8tT94WrHftjDbrCEXSU1oBoqyl2QvZ6jIW3" crossorigin="anonymous">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" integrity="sha384-3B6NwesSXE7YJlcLI9RpRqGf2p/EgVH8BgoKTaUrmKNDkHPStTQ3EyoYjCGXaOTS" crossorigin="anonymous">
    <link href="assets/css/style.css?v=20261228_01" rel="stylesheet">
    <!-- Motion Stack: GSAP + Motion -->
    <script defer src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
    <script defer src="assets/js/lv-motion.js?v=20261228_01"></script>
    <style>
        .password-field-wrapper { position: relative; display: flex; align-items: center; width: 100%; }
        .password-field-wrapper .form-control { padding-right: 2.5rem !important; }
        .btn-toggle-password { position: absolute; right: 0.6rem; top: 50%; transform: translateY(-50%); background: none !important; background-color: transparent !important; border: none !important; color: var(--text-muted, #71717a) !important; font-size: 0.85rem; cursor: pointer; padding: 0.35rem; line-height: 1; display: flex; align-items: center; justify-content: center; z-index: 2; outline: none !important; box-shadow: none !important; appearance: none; -webkit-appearance: none; }
        .btn-toggle-password:hover { color: var(--text-primary, #fafafa) !important; }
    </style>
    <script>
        (function() {
            var isCap = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
            var isMobile = isCap || window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
            var root = document.documentElement;
            if (isMobile) { root.classList.add('is-mobile'); } else { root.classList.add('is-desktop'); }
            if (isCap) { root.classList.add('is-apk'); }
        })();

        // Register Service Worker from public page for seamless install
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
                navigator.serviceWorker.register('sw.js').catch(function(err) {
                    console.warn('SW registration failed:', err);
                });
            });
        }
    </script>
</head>
<body class="lv-auth-body" style="background-color: var(--bg-base); display: flex; align-items: center; justify-content: center; min-height: 100dvh; padding: 1.5rem; position: relative;">
    
    <!-- Interactive Antigravity Canvas & Film Grain Noise Overlay -->
    <canvas id="antigravity-canvas" class="antigravity-canvas"></canvas>
    <div class="film-grain"></div>
    <div class="lv-portal-entry-veil" id="lvPortalEntryVeil" aria-hidden="true"></div>
    <script>
        (function() {
            try {
                if (sessionStorage.getItem('lvPortalTransition') === '1') {
                    sessionStorage.removeItem('lvPortalTransition');
                    var veil = document.getElementById('lvPortalEntryVeil');
                    if (veil && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                        veil.classList.add('is-entering');
                        requestAnimationFrame(function() {
                            requestAnimationFrame(function() {
                                veil.classList.remove('is-entering');
                            });
                        });
                    }
                }
            } catch (e) {}
        })();
    </script>
    <div class="cursor-dot" id="cursorDot"></div>
    <div class="cursor-ring" id="cursorRing"></div>

    <!-- Kembali ke Beranda: fixed di pojok kiri atas, di luar kartu form tengah -->
    <a href="index.php" class="auth-back-top-left">
        <i class="fas fa-arrow-left"></i> Kembali ke Beranda
    </a>

    <div class="lv-auth-shell" style="width: 100%; max-width: 380px; position: relative; z-index: 10;">
        <div class="text-center mb-4">
            <a href="index.php" title="Kembali ke Beranda">
                <img src="assets/images/logo.svg" alt="Lifevuww Logo" style="width: 44px; height: 44px; margin-bottom: 1rem;">
            </a>
            <h1 style="font-size: 1.35rem; font-weight: 600; letter-spacing: -0.02em;">Buat Karakter Baru</h1>
            <p style="color: var(--text-secondary); font-size: 0.85rem;">Daftarkan profilmu di sistem progres Lifevuww</p>
        </div>

        <div class="bento-panel spotlight-card holo-card p-4">
            <?php if (isset($_GET['account_deleted'])): ?>
                <div class="p-2 mb-3 text-center" role="status" style="background-color: var(--accent-dim); border: 1px solid var(--accent-border); color: var(--accent); border-radius: var(--radius); font-size: 0.8rem;">
                    <i class="fas fa-check-circle me-1"></i> Akun dan seluruh datamu telah dihapus secara permanen.
                </div>
            <?php endif; ?>
            <?php if (isset($error)): ?>
                <div class="p-2 mb-3 text-center" role="alert" aria-live="assertive" style="background-color: var(--status-danger-dim); border: 1px solid rgba(244, 63, 94, 0.3); color: var(--status-danger); border-radius: var(--radius); font-size: 0.8rem;">
                    <?php echo htmlspecialchars($error); ?>
                </div>
            <?php endif; ?>

            <form method="POST" id="regForm">
                <?php echo csrf_field(); ?>
                <div class="mb-3">
                    <label for="reg_username" class="form-label">Nama pengguna</label>
                    <input type="text" id="reg_username" name="username" class="form-control" required autofocus placeholder="mis., Mivuww" value="<?php echo htmlspecialchars($username); ?>">
                </div>
                <div class="mb-3">
                    <label for="reg_email" class="form-label">Alamat email</label>
                    <input type="email" id="reg_email" name="email" class="form-control" required placeholder="nama@domain.com" value="<?php echo htmlspecialchars($email); ?>">
                </div>
                <div class="mb-3">
                    <label for="reg_password" class="form-label">Kata sandi</label>
                    <div class="password-field-wrapper" style="position: relative; display: flex; align-items: center; width: 100%;">
                        <input type="password" id="reg_password" name="password" class="form-control" required placeholder="••••••••" style="padding-right: 2.5rem !important;">
                        <button type="button" class="btn-toggle-password" onclick="togglePasswordVisibility('reg_password', this)" aria-label="Tampilkan atau sembunyikan kata sandi" style="position: absolute; right: 0.6rem; top: 50%; transform: translateY(-50%); background: none !important; border: none !important; color: var(--text-muted, #71717a); cursor: pointer; padding: 0.35rem; display: flex; align-items: center; justify-content: center; z-index: 2;">
                            <i class="fas fa-eye"></i>
                        </button>
                    </div>
                    <div id="passHint" style="font-size: 0.73rem; color: var(--text-muted); margin-top: 0.35rem; transition: color 0.15s ease;">
                        <i class="fas fa-circle-notch me-1"></i> Minimal 8 karakter
                    </div>
                </div>
                <button type="submit" id="btnSubmitReg" class="btn-core btn-primary w-100 mt-2" style="padding: 0.65rem;">
                    <span class="btn-text">Buat Akun</span>
                </button>
            </form>
        </div>

        <p class="text-center mt-3" style="color: var(--text-secondary); font-size: 0.82rem;">
            Sudah terdaftar? <a href="login.php" style="color: var(--text-primary); font-weight: 500;">Masuk di sini</a>
        </p>
    </div>

    <script>
        function togglePasswordVisibility(inputId, btn) {
            const input = document.getElementById(inputId);
            const icon = btn.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                icon.className = 'fas fa-eye-slash';
            } else {
                input.type = 'password';
                icon.className = 'fas fa-eye';
            }
        }

        const passInput = document.getElementById('reg_password');
        const passHint = document.getElementById('passHint');
        passInput.addEventListener('input', function() {
            if (this.value.length >= 8) {
                passHint.style.color = 'var(--accent)';
                passHint.innerHTML = '<i class="fas fa-check-circle me-1"></i> Panjang sandi memenuhi syarat (min. 8 karakter)';
            } else {
                passHint.style.color = 'var(--text-muted)';
                passHint.innerHTML = '<i class="fas fa-circle-notch me-1"></i> Minimal 8 karakter (' + this.value.length + '/8)';
            }
        });

        document.getElementById('regForm').addEventListener('submit', function() {
            const btn = document.getElementById('btnSubmitReg');
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Memproses...';
        });

        // Antigravity particles & cursor for register page
        (function() {
            const canvas = document.getElementById('antigravity-canvas');
            if (canvas && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const ctx = canvas.getContext('2d');
                let width = canvas.width = window.innerWidth, height = canvas.height = window.innerHeight;
                window.addEventListener('resize', () => { width = canvas.width = window.innerWidth; height = canvas.height = window.innerHeight; }, { passive: true });
                const particles = Array.from({ length: 30 }, () => ({
                    x: Math.random() * width, y: Math.random() * height,
                    vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
                    radius: Math.random() * 1.4 + 0.6, alpha: Math.random() * 0.22 + 0.08,
                    color: Math.random() > 0.5 ? '245, 245, 247' : '161, 161, 170'
                }));
                let mx = -9999, my = -9999;
                window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
                function loop() {
                    ctx.clearRect(0, 0, width, height);
                    particles.forEach(p => {
                        p.x += p.vx; p.y += p.vy;
                        if (p.x < 0) p.x = width; if (p.x > width) p.x = 0;
                        if (p.y < 0) p.y = height; if (p.y > height) p.y = 0;
                        const dx = p.x - mx, dy = p.y - my, dist = Math.sqrt(dx*dx + dy*dy);
                        if (dist < 120 && dist > 0) { const f = (1 - dist / 120) * 3; p.x += (dx / dist) * f; p.y += (dy / dist) * f; }
                        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`; ctx.fill();
                    });
                    requestAnimationFrame(loop);
                }
                requestAnimationFrame(loop);
            }

            const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
            if (canHover) {
                const dot = document.getElementById('cursorDot'), ring = document.getElementById('cursorRing');
                if (dot && ring) {
                    let rx = window.innerWidth / 2, ry = window.innerHeight / 2, mx = rx, my = ry;
                    dot.style.opacity = '0';
                    ring.style.opacity = '0';
                    window.addEventListener('mousemove', e => {
                        mx = e.clientX; my = e.clientY;
                        dot.style.opacity = '1';
                        ring.style.opacity = '1';
                        dot.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;
                        const card = document.querySelector('.spotlight-card');
                        if (card) {
                            const r = card.getBoundingClientRect();
                            card.style.setProperty('--mouse-x', `${mx - r.left}px`);
                            card.style.setProperty('--mouse-y', `${my - r.top}px`);
                        }
                    }, { passive: true });
                    function animRing() {
                        rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
                        ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
                        requestAnimationFrame(animRing);
                    }
                    requestAnimationFrame(animRing);
                    document.addEventListener('pointerenter', e => {
                        const t = e.target;
                        if (t && typeof t.closest === 'function' && t.closest('.btn-core, a, button, input, .spotlight-card')) {
                            ring.classList.add('magnetic');
                        }
                    }, true);
                    document.addEventListener('pointerleave', e => {
                        const t = e.target;
                        if (t && typeof t.closest === 'function' && t.closest('.btn-core, a, button, input, .spotlight-card')) {
                            ring.classList.remove('magnetic');
                        }
                    }, true);
                }
            }
        })();
    </script>
</body>
</html>
