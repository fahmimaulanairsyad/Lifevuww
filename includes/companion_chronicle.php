<?php
// Read-only panel. Requires authenticated user and existing PDO connection.
$chronicleStmt=$pdo->prepare('SELECT companion_key,event_key,stage,bond_exp,created_at FROM companion_chronicle WHERE user_id=? ORDER BY event_id DESC LIMIT 12');
$chronicleStmt->execute([(int)$_SESSION['user_id']]);
$chronicleEvents=$chronicleStmt->fetchAll(PDO::FETCH_ASSOC);
$chronicleCatalog=game_companions();
?>
<section class="bento-panel mb-4" aria-labelledby="companion-chronicle-title">
    <h2 class="panel-title mb-3" id="companion-chronicle-title">Companion Log</h2>
    <p class="text-muted small">Bond EXP bertambah dari damage yang masuk ke Dungeon Boss dan tetap tersimpan saat kamu berganti Companion.</p>
    <?php if (!$chronicleEvents): ?>
        <p class="small text-muted">Belum ada catatan. Selesaikan Habit atau Quest untuk mulai melatih Companion.</p>
    <?php else: ?>
        <ol class="companion-chronicle">
            <?php foreach ($chronicleEvents as $event):
                $eventComp=$chronicleCatalog[$event['companion_key']]??null;
                if (!$eventComp) continue;
                $stageSuffix=['Hatchling'=>'hatchling','Awakened'=>'awakened','Sovereign'=>'sovereign'][$event['stage']]??'hatchling';
                $eventImage='assets/images/companions/'.$event['companion_key'].'_'.$stageSuffix.'.png';
                if (!is_file(__DIR__.'/../'.$eventImage)) $eventImage=$eventComp['image'];
            ?>
            <li>
                <img src="../<?php echo htmlspecialchars($eventImage,ENT_QUOTES,'UTF-8'); ?>" width="48" height="48" alt="<?php echo htmlspecialchars($eventComp['name'].' '.$event['stage'],ENT_QUOTES,'UTF-8'); ?>">
                <div><strong><?php echo htmlspecialchars($eventComp['name']); ?></strong><p><?php echo $event['event_key']==='first_record'?'Mulai aktif di stage':'Berevolusi ke stage'; ?> <?php echo htmlspecialchars($event['stage']); ?> · <?php echo (int)$event['bond_exp']; ?> Bond EXP</p><time datetime="<?php echo htmlspecialchars(str_replace(' ','T',$event['created_at']).'+07:00'); ?>"><?php echo htmlspecialchars(indo_short_date($event['created_at'],true)); ?> WIB</time></div>
            </li>
            <?php endforeach; ?>
        </ol>
    <?php endif; ?>
</section>
