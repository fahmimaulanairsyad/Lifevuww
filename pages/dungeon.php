<?php
// pages/dungeon.php - Dungeon Raid & Weekly Boss
require_once __DIR__ . '/../config/database.php';
enforce_login();

$userId = (int) $_SESSION['user_id'];

// ============ POST handlers (sebelum output) ============
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    validate_csrf();

    // Klaim reward kemenangan: EXP + Gold (+ Streak Freeze) sesuai katalog boss
    if (isset($_POST['claim_raid_reward'])) {
        $pdo->beginTransaction();
        $userLock = $pdo->prepare('SELECT user_id FROM users WHERE user_id=? FOR UPDATE');
        $userLock->execute([$userId]);
        $weekKey = date('o-W');
        $bosses = game_dungeon_bosses();
        $stmt = $pdo->prepare("SELECT raid_id, boss_key, boss_hp, boss_max_hp, reward_claimed FROM dungeon_raids WHERE user_id = ? AND week_key = ? FOR UPDATE");
        $stmt->execute([$userId, $weekKey]);
        $raid = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($raid && (int) $raid['boss_hp'] <= 0 && (int) $raid['reward_claimed'] === 0 && isset($bosses[$raid['boss_key']])) {
            $b = $bosses[$raid['boss_key']];
            try {
                $stmtUser = $pdo->prepare("SELECT exp, gold FROM users WHERE user_id = ? FOR UPDATE");
                $stmtUser->execute([$userId]);
                $u = $stmtUser->fetch(PDO::FETCH_ASSOC);
                $newExp = (int) $u['exp'] + (int) $b['reward_exp'];
                $newLvl = calculateLevel($newExp);
                $newRank = calculateRank($newLvl);
                $pdo->prepare("UPDATE users SET exp = ?, gold = gold + ?, level = ?, `rank` = ?, streak_freeze = streak_freeze + ? WHERE user_id = ?")
                    ->execute([$newExp, (int) $b['reward_gold'], $newLvl, $newRank, (int) $b['reward_freeze'], $userId]);
                $claim = $pdo->prepare("UPDATE dungeon_raids SET reward_claimed = 1 WHERE raid_id = ? AND reward_claimed = 0 AND boss_hp <= 0");
                $claim->execute([(int) $raid['raid_id']]);
                if ($claim->rowCount() !== 1) {
                    $pdo->rollBack();
                    header("Location: dungeon.php");
                    exit();
                }
                $_SESSION['reward_toast'] = [
                    'type' => 'boss',
                    'name' => "Dungeon Cleared: {$b['name']} ({$b['gate']})",
                    'exp' => (int) $b['reward_exp'],
                    'gold' => (int) $b['reward_gold'],
                    'is_boss' => true
                ];
                $pdo->commit();
            } catch (Exception $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                error_log("Raid reward error: " . $e->getMessage());
            }
        } else {
            $pdo->rollBack();
        }
        header("Location: dungeon.php");
        exit();
    }

    // Buka Gate tingkat berikutnya setelah Boss minggu ini kalah & reward diklaim
    if (isset($_POST['next_gate'])) {
        $pdo->beginTransaction();
        $userLock = $pdo->prepare('SELECT user_id FROM users WHERE user_id=? FOR UPDATE');
        $userLock->execute([$userId]);
        $weekKey = date('o-W');
        $bosses = game_dungeon_bosses();
        $keys = array_keys($bosses);
        $stmt = $pdo->prepare("SELECT raid_id, boss_key, boss_hp, reward_claimed, capacity_count FROM dungeon_raids WHERE user_id = ? AND week_key = ? FOR UPDATE");
        $stmt->execute([$userId, $weekKey]);
        $raid = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($raid && (int) $raid['boss_hp'] <= 0 && (int) $raid['reward_claimed'] === 1) {
            $idx = array_search($raid['boss_key'], $keys, true);
            $nextIdx = ($idx === false) ? 0 : min(count($keys) - 1, $idx + 1);
            if ($nextIdx !== $idx) {
                $nb = $bosses[$keys[$nextIdx]];
                $capacity = $raid['capacity_count'] !== null ? (int) $raid['capacity_count'] : game_user_weekly_completions($pdo, $userId);
                $nextHp = game_dungeon_scaled_hp((int) $nb['hp'], $capacity);
                $pdo->prepare('UPDATE dungeon_raids SET capacity_count=? WHERE raid_id=?')->execute([$capacity, (int) $raid['raid_id']]);
                $pdo->prepare("UPDATE dungeon_raids SET boss_key = ?, boss_hp = ?, boss_max_hp = ?, is_defeated = 0, reward_claimed = 0, battle_log = CONCAT(COALESCE(battle_log, ''), ?) WHERE raid_id = ? AND boss_key = ? AND boss_hp <= 0 AND reward_claimed = 1")
                    ->execute([$keys[$nextIdx], $nextHp, $nextHp, json_encode([['t' => date('Y-m-d H:i:s'), 'a' => 'Gate Opened: ' . $nb['gate'], 'd' => 0]], JSON_UNESCAPED_UNICODE), (int) $raid['raid_id'], $raid['boss_key']]);
            }
        }
        $pdo->commit();
        header("Location: dungeon.php");
        exit();
    }
}

$pageTitle = 'Dungeon';
require_once __DIR__ . '/../includes/header.php';

// ============ Data raid minggu berjalan ============
$weekKey = date('o-W');
$bosses = game_dungeon_bosses();
$stmt = $pdo->prepare("SELECT * FROM dungeon_raids WHERE user_id = ? AND week_key = ?");
$stmt->execute([$userId, $weekKey]);
$raid = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$raid) {
    $bossKey = game_dungeon_pick_boss_key($weekKey);
    $b0 = $bosses[$bossKey];
    $capacity = game_user_weekly_completions($pdo, $userId);
    $initialHp = game_dungeon_scaled_hp((int) $b0['hp'], $capacity);
    $pdo->prepare("INSERT IGNORE INTO dungeon_raids (user_id, week_key, boss_key, boss_hp, boss_max_hp, capacity_count) VALUES (?, ?, ?, ?, ?, ?)")
        ->execute([$userId, $weekKey, $bossKey, $initialHp, $initialHp, $capacity]);
    $stmt->execute([$userId, $weekKey]);
    $raid = $stmt->fetch(PDO::FETCH_ASSOC);
}
$boss = $bosses[$raid['boss_key']] ?? reset($bosses);
$bossHp = max(0, (int) $raid['boss_hp']);
$bossMax = max(1, (int) $raid['boss_max_hp']);
$hpPct = (int) round(($bossHp / $bossMax) * 100);
$totalDmg = (int) $raid['total_damage_dealt'];
$defeated = $bossHp <= 0;
$rewardClaimed = (int) $raid['reward_claimed'] === 1;
$battleLog = json_decode((string) ($raid['battle_log'] ?? '[]'), true) ?: [];
$battleLog = array_reverse($battleLog);

// Companion aktif untuk tampilan
$stmtMe = $pdo->prepare("SELECT active_companion, companion_exp FROM users WHERE user_id = ?");
$stmtMe->execute([$userId]);
$meRow = $stmtMe->fetch(PDO::FETCH_ASSOC);
$comps = game_companions();
$compKey = isset($comps[$meRow['active_companion'] ?? '']) ? $meRow['active_companion'] : 'obsidian_wolf';
$comp = $comps[$compKey];
$bond = game_companion_level((int) ($meRow['companion_exp'] ?? 0));
?>

<div class="page-header d-flex justify-content-between align-items-end flex-wrap gap-2">
    <div>
        <h1 class="page-title">Dungeon</h1>
        <p class="page-subtitle">Kalahkan Boss mingguan lewat Habit, Quest, Focus Rift, dan Jurnal yang kamu selesaikan.</p>
    </div>
    <span class="badge-status font-mono">Week <?php echo htmlspecialchars($weekKey); ?> · <?php echo htmlspecialchars($boss['gate']); ?></span>
</div>

<div class="bento-panel mb-4">
    <div class="row g-4 align-items-center">
        <div class="col-md-5 text-center">
            <?php $hasBossImg = !empty($boss['image']) && file_exists(__DIR__ . '/../' . $boss['image']); ?>
            <?php if ($hasBossImg): ?>
                <div class="mb-2 position-relative d-inline-block">
                    <img src="../<?php echo htmlspecialchars($boss['image']); ?>" alt="<?php echo htmlspecialchars($boss['name']); ?>" class="boss-img-display" style="width: 120px; height: 120px; max-width: 120px; max-height: 120px; object-fit: contain; border-radius: 12px; border: 1px solid var(--border-hairline); background: var(--bg-surface-hover); <?php echo $defeated ? 'opacity: 0.35; filter: grayscale(1);' : ''; ?>">
                </div>
            <?php else: ?>
                <svg width="160" height="160" viewBox="0 0 170 170" style="overflow: visible;">
                    <circle cx="85" cy="85" r="70" fill="none" stroke="<?php echo $boss['color']; ?>" stroke-opacity="<?php echo $defeated ? 0.15 : 0.45; ?>" stroke-width="3" stroke-dasharray="10 6"/>
                    <circle cx="85" cy="85" r="52" fill="<?php echo $defeated ? 'rgba(16,185,129,0.10)' : $boss['color']; ?>" fill-opacity="<?php echo $defeated ? 0.4 : 0.16; ?>" stroke="<?php echo $defeated ? 'var(--accent)' : $boss['color']; ?>" stroke-width="2"/>
                    <circle cx="70" cy="80" r="5" fill="#fafafa"/>
                    <circle cx="100" cy="80" r="5" fill="#fafafa"/>
                    <path d="M 74 100 Q 85 110 96 100" stroke="<?php echo $defeated ? '#10b981' : '#fafafa'; ?>" stroke-width="3" fill="none" stroke-linecap="round"/>
                    <path d="M 62 58 L 74 66 M 108 58 L 96 66" stroke="<?php echo $boss['color']; ?>" stroke-width="3.5" stroke-linecap="round"/>
                </svg>
            <?php endif; ?>
            <h2 style="font-size: 1.15rem; font-weight: 500; margin: 0.5rem 0 0.25rem;"><?php echo htmlspecialchars($boss['name']); ?></h2>
            <div class="d-inline-flex align-items-center gap-2 mb-2">
                <span class="badge-status danger font-mono"><?php echo htmlspecialchars($boss['gate']); ?> Boss</span>
                <?php if ($defeated): ?>
                    <span class="badge-status accent font-mono">Defeated</span>
                <?php endif; ?>
            </div>
            <?php if ($raid['capacity_count'] !== null): ?>
                <p class="small text-muted mb-0" style="font-size: 0.74rem;">HP Boss disesuaikan dengan ritme 7 hari terakhirmu (<?php echo (int) $raid['capacity_count']; ?> aktivitas).</p>
            <?php endif; ?>
        </div>
        <div class="col-md-7">
            <div class="d-flex justify-content-between font-mono mb-1" style="font-size: 0.78rem;">
                <span class="text-danger">Boss HP</span>
                <span><?php echo number_format($bossHp); ?> / <?php echo number_format($bossMax); ?> (<?php echo $hpPct; ?>%)</span>
            </div>
            <div class="vitals-track" style="height: 12px; border-radius: 6px; background: rgba(255,255,255,0.06);">
                <div class="vitals-fill" style="width: <?php echo $hpPct; ?>%; background: var(--status-danger); border-radius: 6px;"></div>
            </div>
            <div class="d-flex flex-wrap gap-3 mt-3 font-mono" style="font-size: 0.76rem;">
                <span class="text-accent">Total damage: <?php echo number_format($totalDmg); ?></span>
                <span class="d-inline-flex align-items-center gap-1 text-secondary">
                    <?php if (!empty($comp['image']) && file_exists(__DIR__ . '/../' . $comp['image'])): ?>
                        <img src="../<?php echo htmlspecialchars($comp['image']); ?>" alt="" style="width: 16px; height: 16px; object-fit: contain; border-radius: 3px;">
                    <?php else: ?>
                        <i class="fas <?php echo $comp['icon']; ?> me-1" style="color: <?php echo $comp['accent']; ?>;"></i>
                    <?php endif; ?>
                    <?php echo htmlspecialchars($comp['name']); ?> · <?php echo $bond['stage']; ?> Lv.<?php echo $bond['bond_level']; ?> (x<?php echo number_format($bond['bonus_scale'], 2); ?>)
                </span>
            </div>

            <div class="d-flex flex-wrap gap-2 mt-3">
                <?php if ($defeated && !$rewardClaimed): ?>
                    <form method="POST" action="dungeon.php" style="margin: 0;">
                        <?php echo csrf_field(); ?>
                        <input type="hidden" name="claim_raid_reward" value="1">
                        <button type="submit" class="btn-core btn-accent" style="padding: 0.55rem 1.1rem;">
                            Klaim Reward (+<?php echo (int) $boss['reward_exp']; ?> EXP, +<?php echo (int) $boss['reward_gold']; ?> Gold<?php echo $boss['reward_freeze'] > 0 ? ', +' . (int) $boss['reward_freeze'] . ' Streak Freeze' : ''; ?>)
                        </button>
                    </form>
                <?php elseif ($defeated && $rewardClaimed): ?>
                    <form method="POST" action="dungeon.php" style="margin: 0;">
                        <?php echo csrf_field(); ?>
                        <input type="hidden" name="next_gate" value="1">
                        <button type="submit" class="btn-core btn-primary" style="padding: 0.55rem 1.1rem;">
                            Buka Gate Berikutnya
                        </button>
                    </form>
                <?php else: ?>
                    <div class="text-muted" style="font-size: 0.78rem;">
                        Damage masuk otomatis saat menyelesaikan <strong>Habit</strong> (+20-35 DMG), <strong>Quest</strong> (+60-120 DMG), <strong>Focus Rift</strong> (+40-90 DMG), dan <strong>Jurnal</strong> (+25 DMG).
                    </div>
                <?php endif; ?>
            </div>
        </div>
    </div>
</div>

<div class="bento-panel mb-4">
    <div class="panel-header">
        <h3 class="panel-title">Battle Log</h3>
        <span class="text-muted font-mono" style="font-size: 0.72rem;">15 serangan terakhir</span>
    </div>
    <?php if (empty($battleLog)): ?>
        <div class="text-center py-4 text-muted">
            <p class="mb-0">Belum ada serangan minggu ini. Selesaikan Habit atau Quest untuk mulai menyerang Boss.</p>
        </div>
    <?php else: ?>
        <div class="data-list">
            <?php foreach ($battleLog as $entry): ?>
                <div class="data-row" style="padding: 0.6rem 0;">
                    <div class="data-main">
                        <div style="width: 28px; height: 28px; border-radius: var(--radius); background: var(--status-danger-dim); border: 1px solid rgba(244,63,94,0.22); color: var(--status-danger); display: flex; align-items: center; justify-content: center; font-size: 0.72rem; flex-shrink: 0;">
                            <i class="fas fa-khanda"></i>
                        </div>
                        <div>
                            <div class="data-title" style="font-size: 0.84rem;"><?php echo htmlspecialchars((string) ($entry['a'] ?? 'Serangan')); ?></div>
                            <div class="data-meta font-mono" style="font-size: 0.7rem;"><?php echo htmlspecialchars((string) ($entry['t'] ?? '')); ?></div>
                        </div>
                    </div>
                    <div class="data-actions">
                        <?php $d = (int) ($entry['d'] ?? 0); ?>
                        <span class="font-mono <?php echo $d > 0 ? 'text-danger' : 'text-muted'; ?>" style="font-size: 0.8rem; font-weight: 500;">
                            <?php echo $d > 0 ? '-' . number_format($d) . ' HP' : 'Gate'; ?>
                        </span>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>
</div>

<?php require_once("../includes/footer.php"); ?>
