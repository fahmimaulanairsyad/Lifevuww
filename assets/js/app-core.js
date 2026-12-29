/**
 * Lifevuww Core App Runtime (extracted from includes/footer.php for browser & SW caching)
 */
        /* ============ Teleport all .modal elements directly to document.body ============ */
        (function teleportModalsToBody() {
            function moveModals() {
                document.querySelectorAll('.modal').forEach(function(modalEl) {
                    if (modalEl.parentElement !== document.body) {
                        document.body.appendChild(modalEl);
                    }
                });
            }
            moveModals();
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', moveModals);
            }
            document.addEventListener('show.bs.modal', function(e) {
                if (e.target && e.target.parentElement !== document.body) {
                    document.body.appendChild(e.target);
                }
            }, true);
        })();

        /* ============ Mobile More Drawer Controller ============ */
        (function() {
            const trigger = document.getElementById('btnMobileMoreDrawer');
            const drawer = document.getElementById('mobileMoreDrawer');
            const backdrop = document.getElementById('mobileMoreBackdrop');
            const closeBtn = document.getElementById('btnMobileMoreClose');
            if (!trigger || !drawer) return;

            function openDrawer() {
                drawer.classList.add('show');
                if (backdrop) backdrop.classList.add('show');
                drawer.setAttribute('aria-hidden', 'false');
                document.body.classList.add('drawer-open');
                if (window.lvHaptic) window.lvHaptic(14);

                try {
                    history.pushState({ lv_drawer_open: true }, '');
                } catch (e) {}
            }

            function closeDrawer(fromPopState) {
                if (!drawer.classList.contains('show')) return;
                drawer.classList.remove('show');
                if (backdrop) backdrop.classList.remove('show');
                drawer.setAttribute('aria-hidden', 'true');
                document.body.classList.remove('drawer-open');

                if (!fromPopState && history.state && history.state.lv_drawer_open) {
                    try {
                        history.back();
                    } catch (e) {}
                }
            }
            window.closeMobileMoreDrawer = function() { closeDrawer(false); };

            trigger.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (drawer.classList.contains('show')) {
                    closeDrawer(false);
                } else {
                    openDrawer();
                }
            });

            if (closeBtn) {
                closeBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    closeDrawer(false);
                });
            }

            if (backdrop) {
                backdrop.addEventListener('click', function(e) {
                    e.preventDefault();
                    closeDrawer(false);
                });
            }

            window.addEventListener('popstate', function(e) {
                if (drawer.classList.contains('show')) {
                    closeDrawer(true);
                }
            });

            document.addEventListener('keydown', function(e) {
                if (e.key === 'Escape' && drawer.classList.contains('show')) {
                    closeDrawer(false);
                }
            });
        })();

        /* ============ Sound toggles (sidebar + profile) ============ */
        (function () {
            const render = (btn) => {
                const on = LVSound.isOn();
                const icon = btn.querySelector('i');
                if (icon) icon.className = on ? 'fas fa-volume-up' : 'fas fa-volume-mute';
                const span = btn.querySelector('span');
                if (span) span.textContent = on ? 'Suara nyala' : 'Senyap';
            };
            document.querySelectorAll('.btn-sound-toggle').forEach((btn) => {
                render(btn);
                btn.addEventListener('click', () => {
                    LVSound.toggle();
                    document.querySelectorAll('.btn-sound-toggle').forEach(render);
                });
            });
        })();

        /* ============ Native shell (Capacitor APK): scheduled daily nag ============
           Fires even with the app fully closed. No-op on plain browsers. */
        const LVNative = (() => {
            const plugin = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) || null;

            async function ensurePerm() {
                if (!plugin) return false;
                try {
                    const st = await plugin.checkPermissions();
                    if (st.display === 'granted') return true;
                    const req = await plugin.requestPermissions();
                    return req.display === 'granted';
                } catch (e) { return false; }
            }

            async function scheduleDaily(hour, minute, incomplete, streak) {
                if (!plugin) return;
                try {
                    await plugin.cancel({ notifications: [{ id: 1001 }] });
                    if (!incomplete) return; // nothing open: no nag needed
                    const threat = streak > 0 ? ` Streak ${streak} harimu terancam.` : '';
                    await plugin.schedule({
                        notifications: [{
                            id: 1001,
                            title: 'Streak terancam!',
                            body: `${incomplete} rutinitas masih terbuka.${threat}`,
                            schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
                            sound: null,
                            smallIcon: 'ic_stat_notify',
                            autoCancel: true
                        }]
                    });
                } catch (e) {
                    console.warn('Daily nag schedule failed:', (e && e.message) || e);
                }
            }

            return { plugin, ensurePerm, scheduleDaily };
        })();

        // (Re)sync the daily native schedule on every page load
        (function () {
            const R = window.LV_REMINDER_ALWAYS;
            if (!R || !LVNative.plugin) return;
            const parts = String(R.time).split(':');
            LVNative.scheduleDaily(parseInt(parts[0], 10), parseInt(parts[1], 10), R.incomplete, R.streak);
        })();

        /* ============ Android Home Screen Widget Sync Bridge (Capacitor) ============ */
        window.lvSyncWidgetSnapshot = async function () {
            const plugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LvWidget;
            if (!plugin || typeof plugin.saveSnapshot !== 'function') return;
            try {
                const isAuthPage = /\/(login|register)\.php$/i.test(window.location.pathname);
                if (isAuthPage) {
                    if (typeof plugin.clearSnapshot === 'function') await plugin.clearSnapshot();
                    return;
                }
                const inPages = window.location.pathname.indexOf('/pages/') !== -1;
                if (typeof plugin.consumePendingMutations === 'function') {
                    const pendingRes = await plugin.consumePendingMutations();
                    const muts = (pendingRes && Array.isArray(pendingRes.mutations)) ? pendingRes.mutations : [];
                    const csrf = document.querySelector('input[name="csrf_token"]')?.value || '';
                    if (muts.length > 0 && csrf) {
                        for (const m of muts) {
                            const fd = new FormData();
                            fd.append('csrf_token', csrf);
                            const isUndo = (m.action === 'undo');
                            if (m.kind === 'habit') {
                                fd.append('habit_id', String(m.id));
                                fd.append(isUndo ? 'decrement_habit' : 'increment_habit', '1');
                                await fetch(inPages ? 'habits.php' : 'pages/habits.php', {
                                    method: 'POST',
                                    body: fd,
                                    credentials: 'same-origin',
                                    headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }
                                });
                            } else if (m.kind === 'quest') {
                                fd.append('quest_id', String(m.id));
                                fd.append(isUndo ? 'undo_quest' : 'complete_quest', '1');
                                await fetch(inPages ? 'quests.php' : 'pages/quests.php', {
                                    method: 'POST',
                                    body: fd,
                                    credentials: 'same-origin',
                                    headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }
                                });
                            }
                        }
                    }
                }
                const endpoint = inPages
                    ? 'widget_snapshot.php'
                    : 'pages/widget_snapshot.php';
                const res = await fetch(endpoint, {
                    method: 'GET',
                    credentials: 'same-origin',
                    headers: { 'Accept': 'application/json' }
                });
                if (!res.ok) return;
                const text = await res.text();
                if (text && text.trim().startsWith('{')) {
                    await plugin.saveSnapshot({ json: text });
                }
            } catch (e) {
                console.warn('Widget snapshot sync failed:', (e && e.message) || e);
            }
        };
        document.addEventListener('DOMContentLoaded', function () {
            if (window.lvSyncWidgetSnapshot) window.lvSyncWidgetSnapshot();
        });

        /* ============ PWA: service worker + install prompt ============ */
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('../sw.js').catch((err) => {
                    console.warn('SW registration failed:', err);
                });
            });
        }

        let lvDeferredPrompt = null;
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            lvDeferredPrompt = e;
            const btn = document.getElementById('btn-install-app');
            if (btn) btn.style.display = '';
        });
        (function () {
            const btn = document.getElementById('btn-install-app');
            if (!btn) return;
            btn.addEventListener('click', async () => {
                if (!lvDeferredPrompt) return;
                lvDeferredPrompt.prompt();
                await lvDeferredPrompt.userChoice;
                lvDeferredPrompt = null;
                btn.style.display = 'none';
            });
        })();

        /* ============ Browser notifications + nag banner ============ */
        function nagMessage(incomplete, streak) {
            const threat = streak > 0
                ? ` Streak ${streak} harimu terancam.`
                : '';
            return `${incomplete} rutinitas masih terbuka.${threat}`;
        }

        function showNagBanner(incomplete, streak) {
            if (sessionStorage.getItem('lv_nag_dismissed')) return;
            if (window.location.pathname.endsWith('habits.php')) return;
            const bar = document.getElementById('nagBanner');
            const txt = document.getElementById('nagText');
            if (!bar || !txt) return;
            txt.textContent = nagMessage(incomplete, streak);
            bar.style.display = 'flex';
            document.getElementById('nagClose').addEventListener('click', () => {
                bar.style.display = 'none';
                sessionStorage.setItem('lv_nag_dismissed', '1');
            }, { once: true });
        }

        async function fireNagNotification(incomplete, streak, tag) {
            if (!('Notification' in window) || Notification.permission !== 'granted') return;
            const title = 'Streak terancam!';
            const options = {
                body: nagMessage(incomplete, streak),
                icon: '../assets/icons/icon-192.png',
                tag: tag || 'lv-nag'
            };
            // Android (Chrome/Brave) does NOT support `new Notification()` from a
            // page at all - it must go through the service worker. Desktop
            // supports both, so try SW first, fall back to constructor.
            try {
                if ('serviceWorker' in navigator) {
                    const reg = await navigator.serviceWorker.ready;
                    if (reg && reg.showNotification) {
                        await reg.showNotification(title, options);
                        return;
                    }
                }
            } catch (e) {
                console.warn('SW notification failed, trying constructor:', (e && e.message) || e);
            }
            try {
                new Notification(title, options);
            } catch (e) {
                console.warn('Web notification failed:', (e && e.message) || e);
            }
        }

        // Immediate nag (past reminder hour, computed server-side)
        if (window.LV_NAG_NOW) {
            showNagBanner(window.LV_NAG_NOW.incomplete, window.LV_NAG_NOW.streak);
            fireNagNotification(window.LV_NAG_NOW.incomplete, window.LV_NAG_NOW.streak);
        }

        // Scheduled nag (reminder hour still ahead today, tab stays open)
        (function () {
            const R = window.LV_REMINDER;
            if (!R || !R.incomplete || window.LV_NAG_NOW) return;
            const parts = String(R.time).split(':');
            const target = new Date();
            target.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
            const ms = target - Date.now();
            if (ms > 0 && ms < 12 * 60 * 60 * 1000) {
                setTimeout(() => {
                    showNagBanner(R.incomplete, R.streak);
                    fireNagNotification(R.incomplete, R.streak);
                }, ms);
            }
        })();

        /* ============ Reusable Dark Confirmation Dialog ============ */
        window.showConfirmDialog = function(title, message, onConfirm, opts = {}) {
            const modalEl = document.getElementById('lvConfirmModal');
            if (!modalEl || typeof bootstrap === 'undefined') {
                if (confirm(message)) onConfirm();
                return;
            }
            document.getElementById('lvConfirmTitle').textContent = title || 'Konfirmasi';
            document.getElementById('lvConfirmMsg').textContent = message || 'Apakah kamu yakin?';
            const btn = document.getElementById('lvConfirmBtn');
            const iconEl = document.getElementById('lvConfirmIcon');

            const variant = opts.variant || (opts.danger ? 'danger' : 'primary');
            if (variant === 'danger') {
                btn.className = 'btn-core';
                btn.style.backgroundColor = 'var(--status-danger)';
                btn.style.borderColor = 'var(--status-danger)';
                btn.style.color = '#ffffff';
                iconEl.style.backgroundColor = 'var(--status-danger-dim)';
                iconEl.style.color = 'var(--status-danger)';
                iconEl.innerHTML = '<i class="fas fa-trash-alt"></i>';
            } else if (variant === 'gold' || variant === 'warning') {
                btn.className = 'btn-core font-mono';
                btn.style.backgroundColor = 'var(--status-warning)';
                btn.style.borderColor = 'var(--status-warning)';
                btn.style.color = '#000000';
                iconEl.style.backgroundColor = 'var(--status-warning-dim)';
                iconEl.style.color = 'var(--status-warning)';
                iconEl.innerHTML = '<i class="fas fa-coins"></i>';
            } else {
                btn.className = 'btn-core btn-primary';
                btn.style.backgroundColor = '';
                btn.style.borderColor = '';
                btn.style.color = '';
                iconEl.style.backgroundColor = 'var(--accent-dim)';
                iconEl.style.color = 'var(--accent)';
                iconEl.innerHTML = '<i class="fas fa-question-circle"></i>';
            }
            btn.textContent = opts.confirmText || (variant === 'danger' ? 'Hapus' : (variant === 'gold' ? 'Beli Sekarang' : 'Lanjutkan'));

            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);

            const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
            newBtn.addEventListener('click', function() {
                bsModal.hide();
                onConfirm();
            });
            bsModal.show();
        };

        // Declarative data-confirm interceptor
        document.addEventListener('click', function(e) {
            const target = e.target.closest('[data-confirm]');
            if (!target) return;
            const form = target.closest('form');
            if (!form) return;
            // Never intercept forms inside modals (such as add/edit habit, quest, reward)
            if (form.closest('.modal')) return;
            if (target.dataset.confirmed) return;

            e.preventDefault();
            e.stopPropagation();

            const msg = target.getAttribute('data-confirm');
            const title = target.getAttribute('data-confirm-title') || 'Konfirmasi Tindakan';
            const variant = target.getAttribute('data-confirm-variant') || 
                (target.classList.contains('text-danger') || (target.name && target.name.indexOf('delete') !== -1) ? 'danger' : 
                ((target.name && (target.name.indexOf('buy') !== -1 || target.name.indexOf('potion') !== -1)) ? 'gold' : 'primary'));
            const confirmText = target.getAttribute('data-confirm-btn');

            window.showConfirmDialog(title, msg, function() {
                target.dataset.confirmed = '1';
                if (target.name) {
                    let hidden = form.querySelector(`input[type="hidden"][name="${target.name}"]`);
                    if (!hidden) {
                        hidden = document.createElement('input');
                        hidden.type = 'hidden';
                        hidden.name = target.name;
                        form.appendChild(hidden);
                    }
                    hidden.value = target.value || '1';
                }
                if (form.classList.contains('ajax-shop-form') || form.dataset.ajax) {
                    form.dispatchEvent(new CustomEvent('shop:ajax-submit', { detail: { triggerButton: target } }));
                    return;
                }
                form.submit();
            }, { variant, confirmText });
        }, true);

        // Keyboard Shortcut: Escape to close confirmation modal
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' || e.key === 'Esc') {
                const modalEl = document.getElementById('lvConfirmModal');
                if (modalEl && modalEl.classList.contains('show') && typeof bootstrap !== 'undefined') {
                    const bsModal = bootstrap.Modal.getInstance(modalEl);
                    if (bsModal) bsModal.hide();
                }
            }
        });

        /* ============ Floating RPG Combat/Reward Numbers ============ */
        window.spawnFloatingReward = function(x, y, textHtml) {
            const el = document.createElement('div');
            el.className = 'floating-combat-text';
            el.innerHTML = textHtml;
            el.style.left = (x || (window.innerWidth / 2)) + 'px';
            el.style.top = (y || (window.innerHeight / 2)) + 'px';
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 900);
        };

        /* ============ Dynamic Floating Toast Notification ============ */
        window.showToast = function(title, message, icon = 'fa-check', type = 'accent') {
            const existing = document.getElementById('dopamineToast');
            if (existing) existing.remove();

            const safeIcon = /^fa-[a-z0-9-]+$/.test(icon) ? icon : 'fa-check';
            const safeType = /^[a-z-]+$/.test(type) ? type : 'accent';

            const toast = document.createElement('div');
            toast.className = 'dopamine-toast';
            toast.id = 'dopamineToast';
            toast.setAttribute('role', 'status');

            const iconBox = document.createElement('div');
            iconBox.className = 'toast-icon';
            const iconEl = document.createElement('i');
            iconEl.className = 'fas ' + safeIcon;
            iconBox.appendChild(iconEl);

            const bodyBox = document.createElement('div');
            bodyBox.className = 'toast-body';

            const titleEl = document.createElement('div');
            titleEl.className = 'toast-title';
            titleEl.textContent = title;

            const rewardsBox = document.createElement('div');
            rewardsBox.className = 'toast-rewards';

            const rewardSpan = document.createElement('span');
            rewardSpan.className = 'toast-reward ' + safeType;
            rewardSpan.textContent = message;

            rewardsBox.appendChild(rewardSpan);
            bodyBox.appendChild(titleEl);
            bodyBox.appendChild(rewardsBox);

            toast.appendChild(iconBox);
            toast.appendChild(bodyBox);
            document.body.appendChild(toast);

            setTimeout(() => {
                toast.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(20px)';
                setTimeout(() => toast.remove(), 400);
            }, 4000);
        };

        // Capture clicks on completion buttons
        document.addEventListener('click', function(e) {
            const btn = e.target.closest('button[name="complete_habit"], button[name="complete_quest"], .btn-cal-checkin-habit, .btn-cal-checkin-quest');
            if (btn) {
                if (window.lvHaptic) window.lvHaptic(18);
                const rect = btn.getBoundingClientRect();
                const x = rect.left + rect.width / 2;
                const y = rect.top;
                const row = btn.closest('.data-row');
                const isBoss = row && (row.dataset.isBoss === '1' || row.querySelector('.badge-status.danger'));
                if (btn.name === 'complete_quest' && isBoss) {
                    window.spawnFloatingReward(x, y, `<span class="text-warning fw-bold"><i class="fas fa-crown text-warning me-1"></i>Boss Quest selesai (+1 Trophy)</span>`);
                    if (typeof LVSound !== 'undefined') LVSound.fanfare();
                } else {
                    const expVal = row && row.dataset.exp ? `+${row.dataset.exp} EXP` : '+EXP';
                    window.spawnFloatingReward(x, y, `<i class="fas fa-bolt text-accent"></i> ${expVal}`);
                    if (typeof LVSound !== 'undefined') LVSound.coin();
                }
            }
        });

        // Shake Boss HP Bar on subtask toggle (Attacking only)
        document.addEventListener('change', function(e) {
            if (e.target.closest('.subtask-row')) {
                const box = e.target.closest('.boss-card-container');
                // Only shake when checked (attacking boss), never on uncheck (healing/reverting)
                if (box && e.target.checked && !e.target.classList.contains('subtask-checkbox')) {
                    box.classList.add('boss-hit-anim', 'boss-hit-shake');
                    setTimeout(() => box.classList.remove('boss-hit-anim', 'boss-hit-shake'), 300);
                }
            }
        });

        /* ============ Fast Client-Side Sorting (Habits & Quests) with Pinned Priority & LocalStorage ============ */
        function sortDataList(list, mode, isQuest) {
            if (!list) return;
            const rows = Array.from(list.querySelectorAll(':scope > .data-row'));
            rows.sort((a, b) => {
                // Always prioritize pinned items at the very top
                const pinDiff = (parseInt(b.dataset.pinned) || 0) - (parseInt(a.dataset.pinned) || 0);
                if (pinDiff !== 0) return pinDiff;

                if (isQuest) {
                    if (mode === 'deadline') {
                        return (parseInt(a.dataset.deadline) || 9999) - (parseInt(b.dataset.deadline) || 9999);
                    } else if (mode === 'exp-desc') {
                        return (parseInt(b.dataset.exp) || 0) - (parseInt(a.dataset.exp) || 0);
                    } else if (mode === 'newest') {
                        return (parseInt(b.dataset.id) || 0) - (parseInt(a.dataset.id) || 0);
                    }
                    // 'default' / 'custom' -> sort by custom sort_order, then id DESC
                    const ordDiff = (parseInt(a.dataset.order) || 0) - (parseInt(b.dataset.order) || 0);
                    if (ordDiff !== 0) return ordDiff;
                    return (parseInt(b.dataset.id) || 0) - (parseInt(a.dataset.id) || 0);
                } else {
                    if (mode === 'streak-desc') {
                        return (parseInt(b.dataset.streak) || 0) - (parseInt(a.dataset.streak) || 0);
                    } else if (mode === 'exp-desc') {
                        return (parseInt(b.dataset.exp) || 0) - (parseInt(a.dataset.exp) || 0);
                    } else if (mode === 'newest') {
                        return (parseInt(b.dataset.id) || 0) - (parseInt(a.dataset.id) || 0);
                    }
                    // 'default' / 'custom' -> sort by custom sort_order, then id ASC
                    const ordDiff = (parseInt(a.dataset.order) || 0) - (parseInt(b.dataset.order) || 0);
                    if (ordDiff !== 0) return ordDiff;
                    return (parseInt(a.dataset.id) || 0) - (parseInt(b.dataset.id) || 0);
                }
            });
            rows.forEach(r => list.appendChild(r));
        }

        document.addEventListener('change', function(e) {
            if (e.target.id === 'sortQuests') {
                const val = e.target.value;
                localStorage.setItem('lv_quests_sort', val);
                const panel = e.target.closest('.bento-panel') || document;
                const list = panel.querySelector('.data-list[data-reorder-endpoint]') || panel.querySelector('.data-list');
                sortDataList(list, val, true);
            }

            if (e.target.id === 'sortHabits') {
                const val = e.target.value;
                localStorage.setItem('lv_habits_sort', val);
                const panel = e.target.closest('.bento-panel') || document;
                const list = panel.querySelector('.data-list[data-reorder-endpoint]') || panel.querySelector('.data-list');
                sortDataList(list, val, false);
            }
        });

        /* ============ Pin to Top (📌) & Pointer Drag-and-Drop Reordering (⋮⋮) ============ */
        (function initPinAndDragOrder() {
            function getCsrfToken() {
                const input = document.querySelector('input[name="csrf_token"]');
                return input ? input.value : '';
            }

            async function persistListOrder(list) {
                if (!list) return;
                const endpoint = list.getAttribute('data-reorder-endpoint');
                if (!endpoint) return;
                const rows = Array.from(list.querySelectorAll(':scope > .data-row'));
                const orderedIds = rows.map((r, idx) => {
                    r.dataset.order = String(idx);
                    return parseInt(r.dataset.id, 10) || 0;
                }).filter(Boolean);

                const fd = new FormData();
                fd.append('csrf_token', getCsrfToken());
                fd.append('reorder_items', '1');
                fd.append('ordered_ids', JSON.stringify(orderedIds));

                try {
                    await fetch(endpoint, {
                        method: 'POST',
                        body: fd,
                        headers: {
                            'X-Requested-With': 'XMLHttpRequest',
                            'Accept': 'application/json'
                        }
                    });
                    if (window.lvSyncWidgetSnapshot) window.lvSyncWidgetSnapshot();
                } catch (err) {
                    console.warn('Reorder save failed:', err);
                }
            }

            // 1. Pin / Unpin Button Click Handler
            document.addEventListener('click', async function(e) {
                const btn = e.target.closest('.btn-pin-item');
                if (!btn || btn.disabled) return;
                e.preventDefault();
                e.stopPropagation();

                const row = btn.closest('.data-row');
                const list = btn.closest('.data-list');
                const endpoint = btn.getAttribute('data-endpoint') || (list && list.getAttribute('data-reorder-endpoint'));
                const idField = btn.getAttribute('data-id-field') || 'habit_id';
                const itemId = btn.getAttribute('data-id');
                if (!row || !endpoint || !itemId) return;

                btn.disabled = true;
                const fd = new FormData();
                fd.append('csrf_token', getCsrfToken());
                fd.append('toggle_pin', '1');
                fd.append(idField, itemId);

                try {
                    const res = await fetch(endpoint, {
                        method: 'POST',
                        body: fd,
                        headers: {
                            'X-Requested-With': 'XMLHttpRequest',
                            'Accept': 'application/json'
                        }
                    });
                    const data = await res.json();
                    if (res.ok && data && data.success) {
                        const isPinned = Number(data.is_pinned) === 1;
                        row.dataset.pinned = isPinned ? '1' : '0';
                        row.classList.toggle('is-pinned-card', isPinned);
                        btn.classList.toggle('active', isPinned);
                        btn.title = isPinned ? 'Lepas sematan prioritas' : 'Sematkan ke urutan teratas';

                        const pinBadge = row.querySelector('.pin-badge');
                        if (pinBadge) {
                            pinBadge.classList.toggle('d-none', !isPinned);
                        }

                        const rect = btn.getBoundingClientRect();
                        if (window.spawnFloatingReward) {
                            window.spawnFloatingReward(
                                rect.left + rect.width / 2,
                                rect.top,
                                `<span class="${isPinned ? 'text-accent' : 'text-muted'} fw-bold">${data.floating_text || (isPinned ? '📌 Disematkan!' : '📌 Sematan Dilepas')}</span>`
                            );
                        }
                        if (typeof LVSound !== 'undefined') LVSound.tick();

                        const isQuest = endpoint.indexOf('quests.php') !== -1;
                        const sortSel = document.getElementById(isQuest ? 'sortQuests' : 'sortHabits');
                        const mode = sortSel ? sortSel.value : 'default';
                        sortDataList(list, mode, isQuest);
                        if (window.lvSyncWidgetSnapshot) window.lvSyncWidgetSnapshot();
                    }
                } catch (err) {
                    console.error('Pin toggle error:', err);
                } finally {
                    btn.disabled = false;
                }
            });

            // 2. Pointer-Event Drag-and-Drop via .drag-handle (Mobile & Desktop Safe)
            //    Baris terangkat mengikuti pointer via transform GPU; slot placeholder
            //    hanya berpindah saat target berubah (cegah FLIP ulang 60fps); auto-scroll
            //    instan (tanpa scroll-behavior: smooth) di zona aman di bawah HUD & di atas dock.
            let drag = null;
            let dragFinishing = false;

            const dragReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const FLIP_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

            function dragVisibleDataRows(list) {
                return Array.from(list.querySelectorAll(':scope > .data-row')).filter(el => el.style.display !== 'none');
            }

            function isPlaceholderBefore(ph, targetRef) {
                let node = ph.nextElementSibling;
                while (node) {
                    if (node.classList.contains('data-row') && node.style.display !== 'none') {
                        return node === targetRef;
                    }
                    node = node.nextElementSibling;
                }
                return targetRef === null;
            }

            function movePlaceholderTo(targetRef) {
                if (!drag) return;
                const ph = drag.placeholder;
                if (isPlaceholderBefore(ph, targetRef)) return;

                const rows = dragVisibleDataRows(drag.list);
                if (!dragReduced) {
                    rows.forEach(r => {
                        const cs = getComputedStyle(r);
                        if (cs.transform && cs.transform !== 'none') {
                            try {
                                const m = new DOMMatrixReadOnly(cs.transform);
                                r.style.transition = 'none';
                                r.style.transform = 'translate3d(0, ' + m.m42 + 'px, 0)';
                            } catch (_) {}
                        }
                        r.dataset.flipFirst = String(r.getBoundingClientRect().top);
                    });
                }

                if (targetRef) drag.list.insertBefore(ph, targetRef);
                else drag.list.appendChild(ph);

                if (!dragReduced) {
                    rows.forEach(r => { r.style.transform = ''; });
                    rows.forEach(r => {
                        const first = parseFloat(r.dataset.flipFirst || '0');
                        delete r.dataset.flipFirst;
                        const delta = first - r.getBoundingClientRect().top;
                        if (Math.abs(delta) < 1) return;
                        r.style.transition = 'none';
                        r.style.transform = 'translate3d(0, ' + delta + 'px, 0)';
                        requestAnimationFrame(() => {
                            r.style.transition = 'transform 160ms ' + FLIP_EASE;
                            r.style.transform = '';
                        });
                        if (!r.dataset.flipBound) {
                            r.dataset.flipBound = '1';
                            r.addEventListener('transitionend', function te(ev) {
                                if (ev.propertyName !== 'transform') return;
                                r.style.transition = '';
                            });
                        }
                    });
                }
                if (navigator.vibrate) { try { navigator.vibrate(4); } catch (_) {} }
            }

            // Gunakan offsetTop agar titik tengah baris tidak terganggu animasi transform FLIP
            function targetRefFor(clientY) {
                const rows = dragVisibleDataRows(drag.list);
                const listRect = drag.list.getBoundingClientRect();
                const listTop = listRect.top + drag.list.clientTop;
                for (let i = 0; i < rows.length; i++) {
                    const r = rows[i];
                    const rowTop = (r.offsetParent === drag.list)
                        ? (listTop + r.offsetTop)
                        : r.getBoundingClientRect().top;
                    if (clientY < rowTop + r.offsetHeight / 2) return r;
                }
                return null;
            }

            function computeAutoScrollDelta(clientY, dtFactor) {
                const vh = window.innerHeight || document.documentElement.clientHeight || 800;
                const hud = document.querySelector('.telemetry-hud');
                const dock = document.querySelector('.floating-magnetic-dock');
                const hudBottom = hud ? Math.max(0, Math.min(vh * 0.25, hud.getBoundingClientRect().bottom)) : 0;
                const dockTop = dock ? Math.max(vh * 0.72, Math.min(vh, dock.getBoundingClientRect().top)) : vh;

                // Zona pemicu dimulai ~72px di dalam area list terlihat; kecepatan penuh tercapai tepat di tepi HUD / dock
                const topTrigger = Math.min(vh * 0.32, hudBottom + 72);
                const bottomTrigger = Math.max(vh * 0.68, dockTop - 72);

                let ratio = 0;
                let dir = 0;
                if (clientY < topTrigger) {
                    const fullAt = Math.max(12, hudBottom);
                    ratio = Math.min(1, Math.max(0, (topTrigger - clientY) / Math.max(40, topTrigger - fullAt)));
                    dir = -1;
                } else if (clientY > bottomTrigger) {
                    const fullAt = Math.min(vh - 12, dockTop);
                    ratio = Math.min(1, Math.max(0, (clientY - bottomTrigger) / Math.max(40, fullAt - bottomTrigger)));
                    dir = 1;
                }

                if (!dir || ratio <= 0) return 0;
                const pxPerFrame = 5 + 31 * (ratio * ratio);
                return Math.round(dir * pxPerFrame * dtFactor);
            }

            // Loop rAF: baris mengikuti pointer + auto-scroll instan di zona aman atas & bawah
            function dragFrame(now) {
                if (!drag) return;
                const dtFactor = drag.lastFrameTs
                    ? Math.min(2.5, Math.max(0.4, (now - drag.lastFrameTs) / 16.667))
                    : 1;
                drag.lastFrameTs = now;

                const dy = drag.lastClientY - drag.startClientY;
                drag.row.style.transform = 'translate3d(0, ' + dy + 'px, 0) scale(1.02)';

                const scrollDelta = computeAutoScrollDelta(drag.lastClientY, dtFactor);
                if (scrollDelta) {
                    try {
                        window.scrollBy({ top: scrollDelta, left: 0, behavior: 'instant' });
                    } catch (_) {
                        window.scrollBy(0, scrollDelta);
                    }
                }

                const targetRef = targetRefFor(drag.lastClientY);
                movePlaceholderTo(targetRef);

                drag.rafId = requestAnimationFrame(dragFrame);
            }

            document.addEventListener('touchmove', function(e) {
                if (drag) e.preventDefault();
            }, { passive: false });

            document.addEventListener('pointerdown', function(e) {
                if (drag || dragFinishing) return;
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                const handle = e.target.closest('.drag-handle');
                if (!handle) return;
                const row = handle.closest('.data-row');
                const list = handle.closest('.data-list[data-reorder-endpoint]');
                if (!row || !list || dragVisibleDataRows(list).length < 2) return;

                e.preventDefault();

                const rect = row.getBoundingClientRect();
                const placeholder = document.createElement('div');
                placeholder.className = 'reorder-placeholder';
                placeholder.style.height = rect.height + 'px';

                drag = {
                    row, list, placeholder, handle,
                    pointerId: e.pointerId,
                    startClientY: e.clientY,
                    lastClientY: e.clientY,
                    initialTop: rect.top,
                    lastFrameTs: 0,
                    rafId: null
                };

                // Angkat baris lalu pasang pointer capture agar perpindahan node DOM tidak memutus capture
                list.insertBefore(placeholder, row.nextSibling);
                document.body.appendChild(row);
                try { handle.setPointerCapture(e.pointerId); } catch (_) {}

                row.classList.add('is-dragging');
                row.style.position = 'fixed';
                row.style.top = rect.top + 'px';
                row.style.left = rect.left + 'px';
                row.style.width = rect.width + 'px';
                row.style.zIndex = '1099';
                row.style.pointerEvents = 'none';
                row.style.transform = 'translate3d(0, 0, 0) scale(1.02)';
                document.documentElement.classList.add('is-reordering-active');
                document.body.classList.add('is-reordering-active');
                if (typeof LVSound !== 'undefined') LVSound.tick();
                if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }

                drag.rafId = requestAnimationFrame(dragFrame);
            });

            document.addEventListener('pointermove', function(e) {
                if (!drag || e.pointerId !== drag.pointerId) return;
                e.preventDefault();
                drag.lastClientY = e.clientY;
            }, { passive: false });

            async function finishDrag(e) {
                if (!drag) return;
                if (e && e.pointerId !== undefined && e.pointerId !== null && e.pointerId !== drag.pointerId) return;

                const state = drag;
                drag = null;
                dragFinishing = true;
                if (state.rafId) cancelAnimationFrame(state.rafId);

                const row = state.row;
                const list = state.list;
                const placeholder = state.placeholder;

                try {
                    if (state.handle && state.handle.hasPointerCapture && state.handle.hasPointerCapture(state.pointerId)) {
                        state.handle.releasePointerCapture(state.pointerId);
                    }
                } catch (_) {}

                // Animasi mendarat akurat dari posisi visual saat ini ke slot placeholder
                const targetTop = placeholder.getBoundingClientRect().top;
                const landingDy = targetTop - state.initialTop;

                if (!dragReduced) {
                    row.style.transition = 'transform 140ms ' + FLIP_EASE;
                    row.style.transform = 'translate3d(0, ' + landingDy + 'px, 0) scale(1)';
                    await new Promise(r => setTimeout(r, 140));
                }

                // Kembalikan baris ke list pada slot placeholder, rapikan style
                list.insertBefore(row, placeholder);
                placeholder.remove();
                dragVisibleDataRows(list).forEach(r => {
                    r.style.transition = '';
                    r.style.transform = '';
                });
                ['position', 'top', 'left', 'width', 'zIndex', 'pointerEvents', 'transform', 'transition']
                    .forEach(prop => { row.style[prop] = ''; });
                row.classList.remove('is-dragging');
                document.documentElement.classList.remove('is-reordering-active');
                document.body.classList.remove('is-reordering-active');
                dragFinishing = false;

                // Switch dropdown to Custom Priority mode so user sees their custom order retained
                const isQuest = (list.getAttribute('data-reorder-endpoint') || '').indexOf('quests.php') !== -1;
                const sortSel = document.getElementById(isQuest ? 'sortQuests' : 'sortHabits');
                if (sortSel && sortSel.value !== 'default') {
                    sortSel.value = 'default';
                    localStorage.setItem(isQuest ? 'lv_quests_sort' : 'lv_habits_sort', 'default');
                }

                if (typeof LVSound !== 'undefined') LVSound.tick();
                if (navigator.vibrate) { try { navigator.vibrate(6); } catch (_) {} }
                await persistListOrder(list);
            }

            document.addEventListener('pointerup', finishDrag);
            document.addEventListener('pointercancel', finishDrag);
            window.addEventListener('blur', () => finishDrag());
        })();

        /* ============ Quick Attribute Filter Pills with LocalStorage ============ */
        document.addEventListener('click', function(e) {
            const pill = e.target.closest('.btn-filter-pill');
            if (!pill) return;
            const container = pill.closest('.filter-pills-category');
            if (!container) return;
            const filterCat = pill.getAttribute('data-filter');

            // Save to LocalStorage
            if (window.location.pathname.indexOf('habits.php') !== -1) {
                localStorage.setItem('lv_habits_filter', filterCat);
            } else if (window.location.pathname.indexOf('quests.php') !== -1) {
                localStorage.setItem('lv_quests_filter', filterCat);
            }

            container.querySelectorAll('.btn-filter-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');

            const panel = container.closest('.bento-panel') || document;
            let visibleCount = 0;
            panel.querySelectorAll('.data-row[data-category]').forEach(row => {
                const cat = row.getAttribute('data-category');
                if (filterCat === 'all' || cat === filterCat) {
                    row.style.display = '';
                    visibleCount++;
                } else {
                    row.style.display = 'none';
                }
            });

            const emptyEl = panel.querySelector('.filter-empty-state');
            if (emptyEl) {
                if (visibleCount === 0) {
                    emptyEl.style.display = 'block';
                    const catSpan = emptyEl.querySelector('.filter-empty-cat-name');
                    if (catSpan) catSpan.textContent = filterCat;
                } else {
                    emptyEl.style.display = 'none';
                }
            }
        });

        // Auto-restore filter & sort state on load
        (function restoreFiltersAndSort() {
            const isHabits = window.location.pathname.indexOf('habits.php') !== -1;
            const isQuests = window.location.pathname.indexOf('quests.php') !== -1;

            if (isHabits) {
                const savedFilter = localStorage.getItem('lv_habits_filter');
                if (savedFilter && savedFilter !== 'all') {
                    const pill = document.querySelector(`.btn-filter-pill[data-filter="${savedFilter}"]`);
                    if (pill) pill.click();
                }
                const savedSort = localStorage.getItem('lv_habits_sort');
                const sortSel = document.getElementById('sortHabits');
                if (savedSort && sortSel) {
                    sortSel.value = savedSort;
                    sortSel.dispatchEvent(new Event('change'));
                }
            }

            if (isQuests) {
                const savedFilter = localStorage.getItem('lv_quests_filter');
                if (savedFilter && savedFilter !== 'all') {
                    const pill = document.querySelector(`.btn-filter-pill[data-filter="${savedFilter}"]`);
                    if (pill) pill.click();
                }
                const savedSort = localStorage.getItem('lv_quests_sort');
                const sortSel = document.getElementById('sortQuests');
                if (savedSort && sortSel) {
                    sortSel.value = savedSort;
                    sortSel.dispatchEvent(new Event('change'));
                }
            }
        })();

        /* ============ Linear Command Palette Logic (Ctrl+K) ============ */
        (function () {
            const commands = [
                { title: 'Dashboard', category: 'Navigasi', icon: 'fa-home', url: 'dashboard.php', keywords: 'home dasbor dashboard utama' },
                { title: 'Habit', category: 'Navigasi', icon: 'fa-check-square', url: 'habits.php', keywords: 'habit kebiasaan rutinitas checklist' },
                { title: 'Quest & Boss Quest', category: 'Navigasi', icon: 'fa-map-signs', url: 'quests.php', keywords: 'quest misi boss target' },
                { title: 'Kalender & Time-Block', category: 'Navigasi', icon: 'fa-calendar-alt', url: 'calendar.php', keywords: 'kalender calendar time block jadwal schedule agenda timeline' },
                { title: 'Journey & World Map', category: 'Navigasi', icon: 'fa-route', url: 'journey.php', keywords: 'journey perjalanan map peta goal milestone break' },
                { title: 'Skills & Companion', category: 'Navigasi', icon: 'fa-book-open', url: 'skills.php', keywords: 'skill keahlian radar atribut companion pet' },
                { title: 'Shop & Relic', category: 'Navigasi', icon: 'fa-store', url: 'shop.php', keywords: 'shop toko belanja potion relic reward' },
                { title: 'Riwayat & Heatmap', category: 'Navigasi', icon: 'fa-history', url: 'history.php', keywords: 'history riwayat log heatmap catatan' },
                { title: 'Dungeon (Weekly Boss)', category: 'Navigasi', icon: 'fa-dungeon', url: 'dungeon.php', keywords: 'dungeon raid boss gate serang damage weekly' },
                { title: 'Jurnal', category: 'Navigasi', icon: 'fa-book', url: 'journal.php', keywords: 'jurnal journal refleksi mood energi catatan harian' },
                { title: 'Profil & Achievements', category: 'Navigasi', icon: 'fa-user-circle', url: 'profile.php', keywords: 'profil profile akun settings achievement kata sandi backup' },
                { title: 'Tambah Habit Baru', category: 'Aksi Cepat', icon: 'fa-plus', action: 'add_habit', keywords: 'tambah buat habit kebiasaan baru' },
                { title: 'Tambah Quest Baru', category: 'Aksi Cepat', icon: 'fa-plus-circle', action: 'add_quest', keywords: 'tambah buat misi quest baru boss' },
                { title: 'Focus Rift (Timer Fokus)', category: 'Aksi Cepat', icon: 'fa-hourglass-half', action: 'open_focus_rift', keywords: 'focus rift pomodoro timer deep work fokus' },
                { title: 'Panduan Penggunaan (Tour Interaktif)', category: 'Bantuan', icon: 'fa-question-circle', action: 'start_tour', keywords: 'panduan guide tutorial tour bantuan cara pakai' },
                { title: 'Toggle Efek Suara (On/Off)', category: 'Preferensi', icon: 'fa-volume-up', action: 'toggle_sound', keywords: 'suara sound audio mute senyap toggle' },
                { title: 'Keluar dari Akun', category: 'Akun', icon: 'fa-sign-out-alt', url: '../logout.php', keywords: 'keluar logout signout exit' }
            ];

            let activeIdx = 0;
            let filtered = [...commands];

            function renderCommands() {
                const listEl = document.getElementById('cpResultsList');
                if (!listEl) return;
                if (filtered.length === 0) {
                    listEl.innerHTML = '<div class="text-center py-4 text-muted" style="font-size: 0.82rem;"><i class="fas fa-search me-1"></i> Tidak ada perintah yang cocok.</div>';
                    return;
                }

                let currentCat = '';
                let html = '';
                filtered.forEach((cmd, idx) => {
                    if (cmd.category !== currentCat) {
                        currentCat = cmd.category;
                        html += `<div class="cp-category-header">${currentCat}</div>`;
                    }
                    const isAct = idx === activeIdx;
                    html += `
                        <div class="cp-item ${isAct ? 'active' : ''}" data-idx="${idx}">
                            <div class="d-flex align-items-center gap-2">
                                <div style="width: 24px; text-align: center; color: var(--text-muted); font-size: 0.85rem;"><i class="fas ${cmd.icon}"></i></div>
                                <span>${cmd.title}</span>
                            </div>
                            <span class="font-mono text-muted" style="font-size: 0.7rem;"><i class="fas fa-arrow-turn-down me-1"></i>Pilih</span>
                        </div>
                    `;
                });
                listEl.innerHTML = html;
            }

            function executeCommand(cmd) {
                if (!cmd) return;
                const modalEl = document.getElementById('lvCommandPalette');
                if (modalEl && typeof bootstrap !== 'undefined') {
                    const bsModal = bootstrap.Modal.getInstance(modalEl);
                    if (bsModal) bsModal.hide();
                }

                if (cmd.url) {
                    window.location.href = cmd.url;
                } else if (cmd.action === 'add_habit') {
                    if (window.location.pathname.indexOf('habits.php') !== -1) {
                        const m = document.getElementById('addHabitModal');
                        if (m && typeof bootstrap !== 'undefined') bootstrap.Modal.getOrCreateInstance(m).show();
                    } else {
                        window.location.href = 'habits.php?open_modal=1';
                    }
                } else if (cmd.action === 'add_quest') {
                    if (window.location.pathname.indexOf('quests.php') !== -1) {
                        const m = document.getElementById('addQuestModal');
                        if (m && typeof bootstrap !== 'undefined') bootstrap.Modal.getOrCreateInstance(m).show();
                    } else {
                        window.location.href = 'quests.php?open_modal=1';
                    }
                } else if (cmd.action === 'open_focus_rift') {
                    if (window.openFocusRiftModal) {
                        window.openFocusRiftModal();
                    }
                } else if (cmd.action === 'start_tour') {
                    if (window.startLifevuwwTour) {
                        window.startLifevuwwTour(true);
                    }
                } else if (cmd.action === 'toggle_sound') {
                    LVSound.toggle();
                    document.querySelectorAll('.btn-sound-toggle').forEach(btn => {
                        const on = LVSound.isOn();
                        const icon = btn.querySelector('i');
                        if (icon) icon.className = on ? 'fas fa-volume-up' : 'fas fa-volume-mute';
                        const span = btn.querySelector('span');
                        if (span) span.textContent = on ? 'Suara nyala' : 'Senyap';
                    });
                }
            }

            window.openCommandPalette = function () {
                const modalEl = document.getElementById('lvCommandPalette');
                if (!modalEl || typeof bootstrap === 'undefined') return;
                if (modalEl.parentElement !== document.body) {
                    document.body.appendChild(modalEl);
                }
                const input = document.getElementById('cpSearchInput');
                if (input) input.value = '';
                filtered = [...commands];
                activeIdx = 0;
                renderCommands();

                const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
                bsModal.show();
                setTimeout(() => { if (input) { input.focus(); input.select(); } }, 80);
            };

            const cpModalEl = document.getElementById('lvCommandPalette');
            if (cpModalEl) {
                cpModalEl.addEventListener('shown.bs.modal', function() {
                    const input = document.getElementById('cpSearchInput');
                    if (input) { input.focus(); input.select(); }
                });
            }

            // OS detection for keyboard shortcut indicator (Ctrl+K on Windows/Linux, ⌘K on Mac)
            (function detectPlatformShortcut() {
                const isMac = /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
                document.querySelectorAll('.cmd-shortcut-kbd').forEach(el => {
                    el.textContent = isMac ? '⌘K' : 'Ctrl+K';
                });
            })();

            // Global Keyboard Shortcut: Ctrl+K or Cmd+K
            document.addEventListener('keydown', function(e) {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                    e.preventDefault();
                    window.openCommandPalette();
                }
            });

            // Input filter & Arrow key listeners inside Command Palette
            const searchInput = document.getElementById('cpSearchInput');
            if (searchInput) {
                searchInput.addEventListener('input', function() {
                    const q = this.value.toLowerCase().trim();
                    filtered = commands.filter(c => 
                        c.title.toLowerCase().includes(q) || 
                        c.category.toLowerCase().includes(q) || 
                        c.keywords.toLowerCase().includes(q)
                    );
                    activeIdx = 0;
                    renderCommands();
                });

                searchInput.addEventListener('keydown', function(e) {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        activeIdx = (activeIdx + 1) % Math.max(1, filtered.length);
                        renderCommands();
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        activeIdx = (activeIdx - 1 + filtered.length) % Math.max(1, filtered.length);
                        renderCommands();
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        executeCommand(filtered[activeIdx]);
                    }
                });
            }

            // Click listener for command items
            document.addEventListener('click', function(e) {
                const item = e.target.closest('.cp-item');
                if (!item) return;
                const idx = parseInt(item.getAttribute('data-idx'), 10);
                if (filtered[idx]) {
                    executeCommand(filtered[idx]);
                }
            });
        })();

        /* ============ Screen Wake Lock API & Haptic Helpers ============ */
        let lvWakeLockSentinel = null;

        window.lvRequestWakeLock = async function() {
            if ('wakeLock' in navigator) {
                try {
                    if (!lvWakeLockSentinel) {
                        lvWakeLockSentinel = await navigator.wakeLock.request('screen');
                        lvWakeLockSentinel.addEventListener('release', () => {
                            lvWakeLockSentinel = null;
                        });
                    }
                } catch (err) {}
            }
        };

        window.lvReleaseWakeLock = async function() {
            if (lvWakeLockSentinel) {
                try {
                    await lvWakeLockSentinel.release();
                } catch (err) {
                } finally {
                    lvWakeLockSentinel = null;
                }
            }
        };

        window.lvHaptic = function(ms = 18) {
            if (navigator && typeof navigator.vibrate === 'function') {
                try {
                    navigator.vibrate(ms);
                } catch (_) {}
            }
        };

        /* ============ Focus Rift Pomodoro Timer Engine ============ */
        (function() {
            const origDocTitle = document.title;
            const SKEY_END = 'lv_rift_end_time';
            const SKEY_TOTAL = 'lv_rift_total_seconds';
            const SKEY_KEY = 'lv_rift_key';
            const SKEY_ATTR = 'lv_rift_attribute';
            const SKEY_PAUSED = 'lv_rift_paused_seconds';

            let timerInterval = null;
            let totalSeconds = 1500;
            /* ============ Ambient Focus Audio (Web Audio API murni) ============ */
            window.LVAmbient = (function() {
                let actx = null, master = null, active = [];
                function ensureCtx() {
                    if (!actx) {
                        const AC = window.AudioContext || window.webkitAudioContext;
                        if (!AC) return null;
                        actx = new AC();
                    }
                    if (actx.state === 'suspended') { actx.resume().catch(() => {}); }
                    return actx;
                }
                function noiseBuffer(ctx, kind) {
                    const len = ctx.sampleRate * 2;
                    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                    const d = buf.getChannelData(0);
                    if (kind === 'brown') {
                        let last = 0;
                        for (let i = 0; i < len; i++) {
                            const white = Math.random() * 2 - 1;
                            last = (last + 0.02 * white) / 1.02;
                            d[i] = last * 3.5;
                        }
                    } else {
                        let b0 = 0, b1 = 0, b2 = 0;
                        for (let i = 0; i < len; i++) {
                            const white = Math.random() * 2 - 1;
                            b0 = 0.997 * b0 + 0.029 * white;
                            b1 = 0.985 * b1 + 0.032 * white;
                            b2 = 0.95 * b2 + 0.048 * white;
                            d[i] = (b0 + b1 + b2 + white * 0.05) * 0.6;
                        }
                    }
                    return buf;
                }
                function stop() {
                    active.forEach(n => { try { if (n.stop) n.stop(); else n.disconnect(); } catch (e) {} });
                    active = [];
                    if (master) { try { master.disconnect(); } catch (e) {} master = null; }
                }
                function start(mode) {
                    stop();
                    if (!mode || mode === 'off') return;
                    const ctx = ensureCtx();
                    if (!ctx) return;
                    master = ctx.createGain();
                    master.gain.value = 1;
                    master.connect(ctx.destination);
                    if (mode === 'brown') {
                        const src = ctx.createBufferSource();
                        src.buffer = noiseBuffer(ctx, 'brown');
                        src.loop = true;
                        const lp = ctx.createBiquadFilter();
                        lp.type = 'lowpass';
                        lp.frequency.value = 400;
                        const g = ctx.createGain();
                        g.gain.value = 0.5;
                        src.connect(lp); lp.connect(g); g.connect(master);
                        src.start();
                        active.push(src);
                    } else if (mode === 'binaural') {
                        [[200, -1], [240, 1]].forEach(([freq, pan]) => {
                            const osc = ctx.createOscillator();
                            osc.type = 'sine';
                            osc.frequency.value = freq;
                            const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
                            const g = ctx.createGain();
                            g.gain.value = 0.06;
                            osc.connect(g);
                            if (p) { p.pan.value = pan; g.connect(p); p.connect(master); }
                            else { g.connect(master); }
                            osc.start();
                            active.push(osc);
                        });
                    } else if (mode === 'rain') {
                        const src = ctx.createBufferSource();
                        src.buffer = noiseBuffer(ctx, 'pink');
                        src.loop = true;
                        const lp = ctx.createBiquadFilter();
                        lp.type = 'lowpass';
                        lp.frequency.value = 1200;
                        const g = ctx.createGain();
                        g.gain.value = 0.22;
                        const lfo = ctx.createOscillator();
                        lfo.frequency.value = 0.25;
                        const lfoGain = ctx.createGain();
                        lfoGain.gain.value = 0.08;
                        lfo.connect(lfoGain); lfoGain.connect(g.gain);
                        src.connect(lp); lp.connect(g); g.connect(master);
                        src.start(); lfo.start();
                        active.push(src); active.push(lfo);
                    }
                }
                return { start, stop };
            })();

            let remainingSeconds = 1500;
            let isRunning = false;
            let currentRiftKey = 'beta';
            let selectedAttribute = 'Intelligence';
            let riftEndTime = null;
            const circleCircumference = 534; // 2 * PI * 85 ~ 534

            function formatTime(secs) {
                const m = Math.floor(secs / 60);
                const s = secs % 60;
                return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
            }

            function calcRemaining() {
                if (!riftEndTime) return remainingSeconds;
                return Math.max(0, Math.ceil((riftEndTime - Date.now()) / 1000));
            }

            function updateDocTitle(secs) {
                if (isRunning && typeof secs === 'number') {
                    document.title = `[${formatTime(secs)}] Focus Rift - Lifevuww`;
                } else {
                    document.title = origDocTitle;
                }
            }

            function updateDisplay() {
                const textEl = document.getElementById('riftTimerText');
                const circleEl = document.getElementById('riftProgressCircle');
                if (textEl) textEl.textContent = formatTime(remainingSeconds);
                if (circleEl) {
                    const fraction = remainingSeconds / Math.max(1, totalSeconds);
                    const offset = circleCircumference * (1 - fraction);
                    circleEl.style.strokeDashoffset = offset;
                }
            }

            function startTickLoop() {
                if (timerInterval) clearInterval(timerInterval);
                timerInterval = setInterval(async () => {
                    remainingSeconds = calcRemaining();
                    updateDisplay();
                    updateDocTitle(remainingSeconds);
                    if (remainingSeconds <= 0) {
                        clearInterval(timerInterval);
                        timerInterval = null;
                        isRunning = false;
                        updateDocTitle();
                        await completeFocusRift();
                    }
                }, 500);
            }

            function setRift(key, secs, exp, gold) {
                if (isRunning) return;
                currentRiftKey = key;
                totalSeconds = secs;
                remainingSeconds = secs;
                isRunning = false;
                riftEndTime = null;
                if (timerInterval) {
                    clearInterval(timerInterval);
                    timerInterval = null;
                }

                sessionStorage.removeItem(SKEY_END);
                sessionStorage.removeItem(SKEY_PAUSED);
                sessionStorage.removeItem(SKEY_TOTAL);
                sessionStorage.removeItem(SKEY_KEY);
                sessionStorage.removeItem(SKEY_ATTR);
                sessionStorage.removeItem('lv_rift_token');
                updateDocTitle();

                const toggleBtn = document.getElementById('btnRiftToggle');
                if (toggleBtn) {
                    toggleBtn.innerHTML = '<i class="fas fa-play me-1 text-accent"></i> Mulai Fokus';
                    toggleBtn.className = 'btn-core btn-outline flex-grow-1';
                }

                const rewEl = document.getElementById('riftRewardText');
                if (rewEl) {
                    rewEl.textContent = `+${exp} EXP • +${gold} Gold`;
                }
                updateDisplay();
            }

            window.openFocusRiftModal = function(key) {
                const modalEl = document.getElementById('focusRiftModal');
                if (!modalEl || typeof bootstrap === 'undefined') return;
                if (modalEl.parentElement !== document.body) {
                    document.body.appendChild(modalEl);
                }
                if (key && !isRunning) {
                    const card = document.querySelector(`.rift-intensity-card[data-key="${key}"]`);
                    if (card) card.click();
                }
                if (!document.querySelector('.rift-intensity-card.active')) {
                    const defaultCard = document.querySelector('.rift-intensity-card[data-key="beta"]');
                    if (defaultCard) defaultCard.click();
                }
                const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
                bsModal.show();
            };

            // Visibility Change Listener (Instant Anti-Throttling Sync)
            document.addEventListener('visibilitychange', function() {
                if (document.visibilityState === 'visible' && isRunning) {
                    window.lvRequestWakeLock();
                    if (riftEndTime) {
                        remainingSeconds = calcRemaining();
                        updateDisplay();
                        updateDocTitle(remainingSeconds);
                        if (remainingSeconds <= 0) {
                            clearInterval(timerInterval);
                            timerInterval = null;
                            isRunning = false;
                            updateDocTitle();
                            window.lvReleaseWakeLock();
                            completeFocusRift();
                        }
                    }
                }
            });

            document.addEventListener('DOMContentLoaded', function() {
                // Restore existing active Focus Rift session from sessionStorage
                const storedEnd = sessionStorage.getItem(SKEY_END);
                const storedPaused = sessionStorage.getItem(SKEY_PAUSED);
                const storedKey = sessionStorage.getItem(SKEY_KEY);
                const storedTotal = sessionStorage.getItem(SKEY_TOTAL);
                const storedAttr = sessionStorage.getItem(SKEY_ATTR);

                if (storedKey) {
                    currentRiftKey = storedKey;
                    document.querySelectorAll('.rift-intensity-card').forEach(c => {
                        if (c.dataset.key === storedKey) {
                            c.classList.add('active');
                            const exp = c.dataset.exp;
                            const gold = c.dataset.gold;
                            const rewEl = document.getElementById('riftRewardText');
                            if (rewEl) rewEl.textContent = `+${exp} EXP • +${gold} Gold`;
                        } else {
                            c.classList.remove('active');
                        }
                    });
                }
                if (storedTotal) {
                    totalSeconds = parseInt(storedTotal, 10);
                }
                if (storedAttr) {
                    selectedAttribute = storedAttr;
                    document.querySelectorAll('.rift-attr-pill').forEach(p => {
                        if (p.dataset.attr === storedAttr) p.classList.add('active');
                        else p.classList.remove('active');
                    });
                }

                if (storedEnd) {
                    const endTs = parseInt(storedEnd, 10);
                    const diff = Math.max(0, Math.ceil((endTs - Date.now()) / 1000));
                    if (diff > 0) {
                        riftEndTime = endTs;
                        remainingSeconds = diff;
                        isRunning = true;
                        window.lvRequestWakeLock();
                        const toggleBtn = document.getElementById('btnRiftToggle');
                        if (toggleBtn) {
                            toggleBtn.innerHTML = '<i class="fas fa-pause me-1 text-warning"></i> Jeda Fokus';
                            toggleBtn.className = 'btn-core btn-outline flex-grow-1 text-warning';
                        }
                        updateDisplay();
                        updateDocTitle(remainingSeconds);
                        startTickLoop();
                    } else {
                        // Already ended while navigating or away
                        remainingSeconds = 0;
                        updateDisplay();
                        sessionStorage.removeItem(SKEY_END);
                        completeFocusRift();
                    }
                } else if (storedPaused) {
                    remainingSeconds = Math.max(0, parseInt(storedPaused, 10));
                    isRunning = false;
                    const toggleBtn = document.getElementById('btnRiftToggle');
                    if (toggleBtn) {
                        toggleBtn.innerHTML = '<i class="fas fa-play me-1 text-accent"></i> Lanjutkan';
                        toggleBtn.className = 'btn-core btn-outline flex-grow-1';
                    }
                    updateDisplay();
                }

                // Intensity card click
                document.querySelectorAll('.rift-intensity-card').forEach(card => {
                    card.addEventListener('click', function() {
                        if (isRunning) return; // Prevent change mid-run
                        document.querySelectorAll('.rift-intensity-card').forEach(c => c.classList.remove('active'));
                        this.classList.add('active');
                        const key = this.dataset.key;
                        const secs = parseInt(this.dataset.seconds, 10);
                        const exp = this.dataset.exp;
                        const gold = this.dataset.gold;
                        setRift(key, secs, exp, gold);
                    });
                });

                // Attribute pill click
                document.querySelectorAll('.rift-attr-pill').forEach(pill => {
                    pill.addEventListener('click', function() {
                        document.querySelectorAll('.rift-attr-pill').forEach(p => p.classList.remove('active'));
                        this.classList.add('active');
                        selectedAttribute = this.dataset.attr || 'Intelligence';
                        if (isRunning) {
                            sessionStorage.setItem(SKEY_ATTR, selectedAttribute);
                        }
                    });
                });

                // Start / Pause toggle
                const toggleBtn = document.getElementById('btnRiftToggle');
                if (toggleBtn) {
                    toggleBtn.addEventListener('click', async function() {
                        if (isRunning) {
                            // Pause
                            isRunning = false;
                            window.lvReleaseWakeLock();
                            if (timerInterval) {
                                clearInterval(timerInterval);
                                timerInterval = null;
                            }
                            remainingSeconds = calcRemaining();
                            riftEndTime = null;
                            if (window.LVAmbient) window.LVAmbient.stop();
                            sessionStorage.setItem(SKEY_PAUSED, remainingSeconds);
                            sessionStorage.removeItem(SKEY_END);
                            updateDocTitle();
                            toggleBtn.innerHTML = '<i class="fas fa-play me-1 text-accent"></i> Lanjutkan';
                            toggleBtn.className = 'btn-core btn-outline flex-grow-1';
                            updateDisplay();
                        } else {
                            // Start baru vs Resume dari jeda
                            const isNewStart = (remainingSeconds >= totalSeconds);
                            if (isNewStart) {
                                const fd = new FormData();
                                const csrfInput = document.querySelector('input[name="csrf_token"]');
                                fd.append('csrf_token', csrfInput ? csrfInput.value : '');
                                fd.append('action', 'start_rift');
                                fd.append('rift_key', currentRiftKey);
                                fd.append('goal_id', new URLSearchParams(window.location.search).get('goal') || '');
                                try {
                                    const res = await fetch('focus_rift.php', {
                                        method: 'POST',
                                        body: fd,
                                        headers: {
                                            'X-Requested-With': 'XMLHttpRequest',
                                            'Accept': 'application/json'
                                        }
                                    });
                                    const data = await res.json();
                                    if (!res.ok || !data.success) {
                                        const errMsg = data.message || 'Gagal memulai Focus Rift.';
                                        if (window.showToast) {
                                            window.showToast('Gagal', errMsg, 'fa-exclamation-triangle', 'danger');
                                        } else {
                                            alert(errMsg);
                                        }
                                        return;
                                    }
                                    sessionStorage.setItem('lv_rift_token', data.session_token);
                                } catch (err) {
                                    console.error('Start rift error:', err);
                                    if (window.showToast) {
                                        window.showToast('Gagal', 'Terjadi kesalahan jaringan.', 'fa-exclamation-triangle', 'danger');
                                    } else {
                                        alert('Terjadi kesalahan jaringan.');
                                    }
                                    return;
                                }
                            }

                            // Start / Resume
                            isRunning = true;
                            window.lvRequestWakeLock();
                            riftEndTime = Date.now() + (remainingSeconds * 1000);
                            sessionStorage.setItem(SKEY_END, riftEndTime);
                            sessionStorage.setItem(SKEY_TOTAL, totalSeconds);
                            sessionStorage.setItem(SKEY_KEY, currentRiftKey);
                            sessionStorage.setItem(SKEY_ATTR, selectedAttribute);
                            sessionStorage.removeItem(SKEY_PAUSED);
                            toggleBtn.innerHTML = '<i class="fas fa-pause me-1 text-warning"></i> Jeda Fokus';
                            toggleBtn.className = 'btn-core btn-outline flex-grow-1 text-warning';
                            if (typeof LVSound !== 'undefined') LVSound.tick();
                            const ambSel = document.getElementById('riftAmbientSelect');
                            if (ambSel && window.LVAmbient && ambSel.value !== 'off') window.LVAmbient.start(ambSel.value);
                            updateDisplay();
                            updateDocTitle(remainingSeconds);
                            startTickLoop();
                        }
                    });
                }

                // Reset button
                const resetBtn = document.getElementById('btnRiftReset');
                if (resetBtn) {
                    resetBtn.addEventListener('click', function() {
                        isRunning = false;
                        if (window.LVAmbient) window.LVAmbient.stop();
                        window.lvReleaseWakeLock();
                        if (timerInterval) {
                            clearInterval(timerInterval);
                            timerInterval = null;
                        }
                        riftEndTime = null;
                        remainingSeconds = totalSeconds;
                        sessionStorage.removeItem(SKEY_END);
                        sessionStorage.removeItem(SKEY_PAUSED);
                        sessionStorage.removeItem(SKEY_TOTAL);
                        sessionStorage.removeItem(SKEY_KEY);
                        sessionStorage.removeItem(SKEY_ATTR);
                        sessionStorage.removeItem('lv_rift_token');
                        updateDocTitle();
                        const toggleBtn = document.getElementById('btnRiftToggle');
                        if (toggleBtn) {
                            toggleBtn.innerHTML = '<i class="fas fa-play me-1 text-accent"></i> Mulai Fokus';
                            toggleBtn.className = 'btn-core btn-outline flex-grow-1';
                        }
                        updateDisplay();
                    });
                }

                // Pilihan suara ambient: start/stop seketika saat diganti
                const ambientSelect = document.getElementById('riftAmbientSelect');
                if (ambientSelect && window.LVAmbient) {
                    ambientSelect.addEventListener('change', function() {
                        if (this.value === 'off') {
                            window.LVAmbient.stop();
                        } else {
                            window.LVAmbient.start(this.value);
                        }
                    });
                }

                // Suara ambient otomatis berhenti ketika modal ditutup
                const riftModalEl = document.getElementById('focusRiftModal');
                if (riftModalEl) {
                    riftModalEl.addEventListener('hidden.bs.modal', function() {
                        if (window.LVAmbient) window.LVAmbient.stop();
                    });
                }

            });

                // Shared by the timer loop, visibility handler and initial restore.
                async function completeFocusRift() {
                    isRunning = false;
                    if (window.LVAmbient) window.LVAmbient.stop();
                    window.lvReleaseWakeLock();
                    if (window.lvHaptic) window.lvHaptic(30);
                    if (timerInterval) {
                        clearInterval(timerInterval);
                        timerInterval = null;
                    }
                    riftEndTime = null;
                    sessionStorage.removeItem(SKEY_END);
                    sessionStorage.removeItem(SKEY_PAUSED);
                    sessionStorage.removeItem(SKEY_TOTAL);
                    sessionStorage.removeItem(SKEY_KEY);
                    sessionStorage.removeItem(SKEY_ATTR);
                    updateDocTitle();

                    const formData = new FormData();
                    formData.append('csrf_token', window.LV_CSRF_TOKEN || (document.querySelector('input[name="csrf_token"]')?.value || ''));
                    formData.append('rift_key', currentRiftKey);
                    formData.append('session_token', sessionStorage.getItem('lv_rift_token') || '');
                    formData.append('attribute', selectedAttribute);

                    try {
                        const res = await fetch('focus_rift.php', {
                            method: 'POST',
                            body: formData,
                            headers: {
                                'X-Requested-With': 'XMLHttpRequest',
                                'Accept': 'application/json'
                            }
                        });
                            const data = await res.json();
                            if (data.success) {
                            sessionStorage.removeItem('lv_rift_token');
                            // Celebrate!
                            if (typeof fireConfetti === 'function') {
                                fireConfetti({ particleCount: 90, spread: 65, origin: { y: 0.6 } });
                            }
                            if (typeof LVSound !== 'undefined') {
                                LVSound.fanfare();
                            }
                            if (window.spawnFloatingReward) {
                                window.spawnFloatingReward(window.innerWidth / 2, window.innerHeight / 2, `<span class="text-accent fw-bold">Focus Rift selesai</span>`);
                            }
                            if (window.showToast) {
                                window.showToast('Focus Rift selesai', data.message, 'fa-hourglass-end', 'accent');
                            }

                            // Real-time HUD update
                            if (data.user) {
                                const hudGold = document.getElementById('hudGoldVal');
                                if (hudGold) hudGold.textContent = Number(data.user.gold).toLocaleString('id-ID');
                                const hudLevel = document.getElementById('hudLevelVal');
                                if (hudLevel) hudLevel.textContent = 'Lv.' + data.user.level;
                            }

                            // Reset Timer back to ready
                            remainingSeconds = totalSeconds;
                            updateDisplay();
                            const toggleBtn = document.getElementById('btnRiftToggle');
                            if (toggleBtn) {
                                toggleBtn.innerHTML = '<i class="fas fa-play me-1 text-accent"></i> Mulai Fokus';
                                toggleBtn.className = 'btn-core btn-outline flex-grow-1';
                            }

                            // Close modal after celebration
                            setTimeout(() => {
                                const modalEl = document.getElementById('focusRiftModal');
                                if (modalEl && typeof bootstrap !== 'undefined') {
                                    const bsModal = bootstrap.Modal.getInstance(modalEl);
                                    if (bsModal) bsModal.hide();
                                }
                            }, 1800);
                        } else {
                            alert(data.message || 'Gagal mengklaim Focus Rift.');
                        }
                    } catch (err) {
                        console.error('Focus Rift claim error:', err);
                        alert('Terjadi kesalahan jaringan.');
                    }
                }
        })();

        /* ============ HTML5 Canvas Status Card PNG Generator (1080x1350) ============ */
        window.generateCharacterCard = function(data) {
            if (!data) return;
            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 1350;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            const auraColors = {
                'emerald': { primary: '#10b981', glow: 'rgba(16, 185, 129, 0.35)', dim: 'rgba(16, 185, 129, 0.15)' },
                'cyan': { primary: '#06b6d4', glow: 'rgba(6, 182, 212, 0.35)', dim: 'rgba(6, 182, 212, 0.15)' },
                'crimson': { primary: '#f43f5e', glow: 'rgba(244, 63, 94, 0.35)', dim: 'rgba(244, 63, 94, 0.15)' },
                'amber': { primary: '#f59e0b', glow: 'rgba(245, 158, 11, 0.35)', dim: 'rgba(245, 158, 11, 0.15)' },
                'violet': { primary: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.35)', dim: 'rgba(139, 92, 246, 0.15)' }
            };
            const activeAura = document.documentElement.getAttribute('data-aura') || 'emerald';
            const aura = auraColors[activeAura] || auraColors.emerald;

            // 1. Deep Obsidian Base
            ctx.fillStyle = '#09090b';
            ctx.fillRect(0, 0, 1080, 1350);

            // 2. Aura Ambient Glows
            const radialGrad = ctx.createRadialGradient(540, 150, 20, 540, 250, 500);
            radialGrad.addColorStop(0, aura.glow);
            radialGrad.addColorStop(1, 'transparent');
            ctx.fillStyle = radialGrad;
            ctx.fillRect(0, 0, 1080, 700);

            const bottomGlow = ctx.createRadialGradient(540, 1050, 40, 540, 1050, 450);
            bottomGlow.addColorStop(0, aura.dim);
            bottomGlow.addColorStop(1, 'transparent');
            ctx.fillStyle = bottomGlow;
            ctx.fillRect(0, 700, 1080, 650);

            // 3. Grid Pattern
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
            ctx.lineWidth = 1;
            for (let x = 40; x < 1080; x += 40) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, 1350);
                ctx.stroke();
            }
            for (let y = 40; y < 1350; y += 40) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(1080, y);
                ctx.stroke();
            }

            // 4. Outer Border Frame
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 2;
            ctx.strokeRect(40, 40, 1000, 1270);
            ctx.strokeStyle = aura.primary;
            ctx.lineWidth = 4;
            const bLen = 30;
            ctx.beginPath(); ctx.moveTo(40, 40 + bLen); ctx.lineTo(40, 40); ctx.lineTo(40 + bLen, 40); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(1040 - bLen, 40); ctx.lineTo(1040, 40); ctx.lineTo(1040, 40 + bLen); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(40, 1310 - bLen); ctx.lineTo(40, 1310); ctx.lineTo(40 + bLen, 1310); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(1040 - bLen, 1310); ctx.lineTo(1040, 1310); ctx.lineTo(1040, 1310 - bLen); ctx.stroke();

            // 5. Header / Watermark Bar
            ctx.fillStyle = '#a1a1aa';
            ctx.font = '600 20px "Geist Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText('LIFEVUWW TACTICAL OPERATING SYSTEM', 80, 95);

            ctx.textAlign = 'right';
            ctx.fillStyle = aura.primary;
            ctx.fillText('LIFEVUWW.42WEB.IO', 1000, 95);

            // Separator line
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(80, 120); ctx.lineTo(1000, 120); ctx.stroke();

            // 6. Username & Level
            ctx.textAlign = 'left';
            ctx.fillStyle = '#fafafa';
            ctx.font = '700 48px "Geist", sans-serif';
            ctx.fillText(data.username || 'PLAYER', 80, 185);

            // Level Pill
            const lvlText = 'LEVEL ' + (data.level || 1);
            ctx.font = '600 22px "Geist Mono", monospace';
            const lvlWidth = ctx.measureText(lvlText).width + 30;
            ctx.fillStyle = aura.dim;
            ctx.strokeStyle = aura.primary;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(1000 - lvlWidth, 145, lvlWidth, 42, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = aura.primary;
            ctx.textAlign = 'center';
            ctx.fillText(lvlText, 1000 - (lvlWidth / 2), 174);

            // Subtitle: Rank Tier & Specialization
            ctx.textAlign = 'left';
            ctx.fillStyle = '#d4d4d8';
            ctx.font = '600 22px "Geist", sans-serif';
            ctx.fillText((data.rank || 'F-Rank Novice') + '  •  ' + (data.specialization || 'Obsidian Vanguard'), 80, 225);

            // 7. Vitals Trackers (HP & EXP)
            const hpVal = parseInt(data.hp || 100, 10);
            const maxHpVal = parseInt(data.max_hp || 100, 10);
            const hpPct = Math.min(1, Math.max(0, hpVal / maxHpVal));

            ctx.fillStyle = '#a1a1aa';
            ctx.font = '600 23px "Geist", sans-serif';
            ctx.fillText('POIN KESEHATAN (HP)', 80, 280);
            ctx.textAlign = 'right';
            ctx.fillStyle = '#f43f5e';
            ctx.font = '600 20px "Geist Mono", monospace';
            ctx.fillText(`${hpVal} / ${maxHpVal}`, 1000, 280);

            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.beginPath(); ctx.roundRect(80, 292, 920, 12, 6); ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath(); ctx.roundRect(80, 292, 920 * hpPct, 12, 6); ctx.fill();

            const expVal = parseInt(data.exp || 0, 10);
            const nextExpVal = (data.level || 1) * 100;
            const baseExpVal = ((data.level || 1) - 1) * 100;
            const expPct = Math.min(1, Math.max(0, (expVal - baseExpVal) / Math.max(1, nextExpVal - baseExpVal)));

            ctx.textAlign = 'left';
            ctx.fillStyle = '#a1a1aa';
            ctx.font = '600 23px "Geist", sans-serif';
            ctx.fillText('PENGALAMAN (EXP)', 80, 340);
            ctx.textAlign = 'right';
            ctx.fillStyle = aura.primary;
            ctx.font = '600 20px "Geist Mono", monospace';
            ctx.fillText(`${expVal} / ${nextExpVal}`, 1000, 340);

            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.beginPath(); ctx.roundRect(80, 352, 920, 12, 6); ctx.fill();
            ctx.fillStyle = aura.primary;
            ctx.beginPath(); ctx.roundRect(80, 352, 920 * expPct, 12, 6); ctx.fill();

            // 8. Metric Cards Grid (3 cards)
            const cardY = 400;
            const cardH = 110;
            const cardW = 290;
            const gap = 25;

            // Card 1: Boss Trophies
            ctx.fillStyle = '#111114';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.roundRect(80, cardY, cardW, cardH, 10); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f59e0b';
            ctx.font = '700 36px "Geist Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(data.trophies_count || 0, 80 + cardW/2, cardY + 52);
            ctx.fillStyle = '#a1a1aa';
            ctx.font = '600 19px "Geist", sans-serif';
            ctx.fillText('TROFI BOSS DITAKLUKKAN', 80 + cardW/2, cardY + 86);

            // Card 2: Streak Record
            const c2X = 80 + cardW + gap;
            ctx.fillStyle = '#111114';
            ctx.beginPath(); ctx.roundRect(c2X, cardY, cardW, cardH, 10); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f97316';
            ctx.font = '700 36px "Geist Mono", monospace';
            ctx.fillText((data.streak || 0) + ' HARI', c2X + cardW/2, cardY + 52);
            ctx.fillStyle = '#a1a1aa';
            ctx.font = '600 19px "Geist", sans-serif';
            ctx.fillText('REKOR STREAK BERUNTUN', c2X + cardW/2, cardY + 86);

            // Card 3: Saldo Gold
            const c3X = c2X + cardW + gap;
            ctx.fillStyle = '#111114';
            ctx.beginPath(); ctx.roundRect(c3X, cardY, cardW, cardH, 10); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fbbf24';
            ctx.font = '700 36px "Geist Mono", monospace';
            ctx.fillText(Number(data.gold || 0).toLocaleString('id-ID'), c3X + cardW/2, cardY + 52);
            ctx.fillStyle = '#a1a1aa';
            ctx.font = '600 19px "Geist", sans-serif';
            ctx.fillText('TOTAL SALDO GOLD', c3X + cardW/2, cardY + 86);

            // 9. Equipped Relics Section
            ctx.textAlign = 'left';
            ctx.fillStyle = '#d4d4d8';
            ctx.font = '600 24px "Geist", sans-serif';
            ctx.fillText('Equipped Relics', 80, 560);

            const relics = (data.relics && data.relics.length > 0) ? data.relics : ['Obsidian Chrono Blade'];
            let relX = 80;
            relics.forEach(rel => {
                ctx.font = '500 16px "Geist Mono", monospace';
                const rw = ctx.measureText(rel).width + 28;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
                ctx.strokeStyle = aura.primary;
                ctx.lineWidth = 1;
                ctx.beginPath(); ctx.roundRect(relX, 580, rw, 38, 6); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#fafafa';
                ctx.fillText(rel, relX + 14, 604);
                relX += rw + 14;
            });

            // 10. 5-Attribute Radar Polygon (Centered at X: 540, Y: 920, Radius: 210)
            const centerX = 540;
            const centerY = 920;
            const radius = 210;
            const attributes = [
                { name: 'Intelligence', val: data.attributes ? (data.attributes.Intelligence || 0) : 10 },
                { name: 'Physical', val: data.attributes ? (data.attributes.Physical || 0) : 8 },
                { name: 'Health', val: data.attributes ? (data.attributes.Health || 0) : 12 },
                { name: 'Wealth', val: data.attributes ? (data.attributes.Wealth || 0) : 6 },
                { name: 'Social', val: data.attributes ? (data.attributes.Social || 0) : 5 }
            ];

            const maxAttr = Math.max(15, ...attributes.map(a => a.val));

            // Concentric Web
            for (let level = 1; level <= 5; level++) {
                const r = (radius / 5) * level;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                for (let i = 0; i < 5; i++) {
                    const angle = (i * 2 * Math.PI / 5) - (Math.PI / 2);
                    const x = centerX + r * Math.cos(angle);
                    const y = centerY + r * Math.sin(angle);
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.stroke();
            }

            // Axes
            for (let i = 0; i < 5; i++) {
                const angle = (i * 2 * Math.PI / 5) - (Math.PI / 2);
                const x = centerX + radius * Math.cos(angle);
                const y = centerY + radius * Math.sin(angle);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                ctx.beginPath(); ctx.moveTo(centerX, centerY); ctx.lineTo(x, y); ctx.stroke();
            }

            // Data Polygon
            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
                const angle = (i * 2 * Math.PI / 5) - (Math.PI / 2);
                const scaledR = (attributes[i].val / maxAttr) * radius;
                const x = centerX + scaledR * Math.cos(angle);
                const y = centerY + scaledR * Math.sin(angle);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fillStyle = aura.dim;
            ctx.fill();
            ctx.strokeStyle = aura.primary;
            ctx.lineWidth = 3;
            ctx.stroke();

            // Data points & Labels
            attributes.forEach((attr, i) => {
                const angle = (i * 2 * Math.PI / 5) - (Math.PI / 2);
                const scaledR = (attr.val / maxAttr) * radius;
                const px = centerX + scaledR * Math.cos(angle);
                const py = centerY + scaledR * Math.sin(angle);

                // Point
                ctx.fillStyle = '#fafafa';
                ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();

                // Label
                const labelR = radius + 38;
                const lx = centerX + labelR * Math.cos(angle);
                const ly = centerY + labelR * Math.sin(angle);
                ctx.textAlign = 'center';
                ctx.font = '600 17px "Geist", sans-serif';
                ctx.fillStyle = '#d4d4d8';
                ctx.fillText(attr.name, lx, ly);
                ctx.font = '600 15px "Geist Mono", monospace';
                ctx.fillStyle = aura.primary;
                ctx.fillText('+' + attr.val, lx, ly + 20);
            });

            // 11. Footer Watermark
            ctx.textAlign = 'center';
            ctx.fillStyle = '#71717a';
            ctx.font = '500 17px "Geist Mono", monospace';
            ctx.fillText('VERIFIED TACTICAL PROFILE • LIFEVUWW.42WEB.IO', 540, 1260);

            // Jangan unduh langsung: simpan canvas & tampilkan modal pratinjau dulu
            window.__lvCharCardCanvas = canvas;
            window.__lvCharCardFileName = `lifevuww-status-${(data.username || 'player').toLowerCase().replace(/[^a-z0-9]/g, '_')}.png`;
            if (typeof window.openCharCardPreviewModal === 'function') {
                window.openCharCardPreviewModal();
            } else {
                // Fallback: perilaku lama jika modal tidak tersedia
                const dataUrl = canvas.toDataURL('image/png');
                const link = document.createElement('a');
                link.download = window.__lvCharCardFileName;
                link.href = dataUrl;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
        };

        /* ============ Modal Pratinjau & Unduh Kartu Karakter ============ */
        window.openCharCardPreviewModal = function() {
            const canvas = window.__lvCharCardCanvas;
            if (!canvas) return;
            const img = document.getElementById('charCardPreviewImg');
            if (img) {
                img.src = canvas.toDataURL('image/png');
            }
            const modalEl = document.getElementById('charCardPreviewModal');
            if (!modalEl) return;
            if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                bootstrap.Modal.getOrCreateInstance(modalEl).show();
            } else {
                modalEl.classList.add('show');
                modalEl.style.display = 'block';
                modalEl.style.backgroundColor = 'rgba(0,0,0,0.75)';
                document.body.classList.add('modal-open');
            }
        };

        window.closeCharCardPreviewModal = function() {
            const modalEl = document.getElementById('charCardPreviewModal');
            if (!modalEl) return;
            if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                bootstrap.Modal.getOrCreateInstance(modalEl).hide();
            } else {
                modalEl.classList.remove('show');
                modalEl.style.display = 'none';
                modalEl.style.backgroundColor = '';
                document.body.classList.remove('modal-open');
            }
        };

        // Simpan PNG (HD) via canvas.toBlob
        window.downloadCharCardPng = function() {
            const canvas = window.__lvCharCardCanvas;
            if (!canvas) return;
            const fileName = window.__lvCharCardFileName || 'lifevuww-status.png';
            const save = function(blob) {
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.download = fileName;
                link.href = url;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                setTimeout(() => URL.revokeObjectURL(url), 4000);
            };
            if (canvas.toBlob) {
                canvas.toBlob(function(blob) {
                    if (blob) save(blob);
                    else save(canvas.toDataURL('image/png'));
                }, 'image/png');
            } else {
                save(canvas.toDataURL('image/png'));
            }
            if (typeof LVSound !== 'undefined') LVSound.coin();
        };

        // Bagikan ke Sosmed / WhatsApp via Web Share API (fallback: unduh manual)
        window.shareCharCard = async function() {
            const canvas = window.__lvCharCardCanvas;
            if (!canvas) return;
            const fileName = window.__lvCharCardFileName || 'lifevuww-status.png';
            const shareText = 'Progres RPG hidupku di Lifevuww: level-up setiap hari!';

            const canvasToBlob = () => new Promise((resolve) => {
                if (canvas.toBlob) {
                    canvas.toBlob((b) => resolve(b), 'image/png');
                } else {
                    resolve(null);
                }
            });

            try {
                if (navigator.share) {
                    const blob = await canvasToBlob();
                    const file = blob ? new File([blob], fileName, { type: 'image/png' }) : null;
                    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
                        await navigator.share({ files: [file], title: 'Kartu Karakter Lifevuww', text: shareText });
                        return;
                    }
                    // Perangkat mendukung share tapi bukan file: bagikan tautan
                    if (navigator.canShare ? navigator.canShare({ title: 'Kartu Karakter Lifevuww', text: shareText, url: window.location.origin }) : true) {
                        await navigator.share({ title: 'Kartu Karakter Lifevuww', text: shareText, url: window.location.origin });
                        return;
                    }
                }
            } catch (e) {
                // Pengguna membatalkan share sheet: jangan tampilkan error
                if (e && e.name === 'AbortError') return;
            }

            // Fallback: unduh PNG agar bisa dikirim manual ke sosmed / WA
            window.downloadCharCardPng();
            if (window.showToast) {
                window.showToast('Perangkat Tidak Mendukung Share', 'PNG tersimpan: kirim secara manual ke sosmed / WhatsApp.', 'fa-circle-info', 'accent');
            } else {
                alert('Perangkat tidak mendukung berbagi langsung. PNG telah diunduh: kirim secara manual ke sosmed / WhatsApp.');
            }
        };

        /* ============ Bridge diagnostic readout (profile) ============ */
        (function () {
            const el = document.getElementById('bridge-status');
            if (!el) return;
            const hasCap = typeof window.Capacitor !== 'undefined';
            let plat = '-';
            try {
                plat = hasCap && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : (hasCap ? 'yes' : '-');
            } catch (e) { plat = 'err'; }
            const hasPlugin = !!(hasCap && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications);
            const hasSW = ('serviceWorker' in navigator);
            const hasNotif = ('Notification' in window);

            const badge = (label, active, activeText = 'Aktif', inactiveText = 'Tidak') => `
                <span class="badge-status ${active ? 'accent' : ''} font-mono" style="font-size: 0.68rem; margin: 2px;">
                    <i class="fas fa-circle me-1" style="font-size: 0.45rem; color: ${active ? 'var(--accent)' : 'var(--text-muted)'};"></i>
                    ${label}: ${active ? activeText : inactiveText}
                </span>
            `;

            el.innerHTML = `
                <div class="d-flex flex-wrap gap-1 align-items-center">
                    ${badge('Service Worker', hasSW)}
                    ${badge('Notifikasi Browser', hasNotif)}
                    ${badge('Capacitor Bridge', hasCap, plat, 'Web')}
                    ${badge('Plugin Notifikasi', hasPlugin, 'Tersedia', 'Tidak')}
                </div>
            `;
        })();

        /* ============ Notification permission buttons (profile) ============ */
        (function () {
            const enableBtn = document.getElementById('btn-enable-notif');
            const testBtn = document.getElementById('btn-test-notif');
            const label = document.getElementById('notif-label');
            // NOTE: no early return when the web Notification API is missing -
            // the APK WebView has no window.Notification by design, yet its
            // native path below is fully functional.
            const hasWebNotif = ('Notification' in window);
            const render = async () => {
                if (!label) return;
                // Native shell first: its permission is the one that matters in the APK
                if (LVNative.plugin) {
                    try {
                        const st = await LVNative.plugin.checkPermissions();
                        label.textContent = st.display === 'granted' ? 'Notifikasi aktif' : 'Aktifkan notifikasi';
                        return;
                    } catch (e) { /* fall through to web */ }
                }
                if (!hasWebNotif) {
                    label.textContent = 'Not supported here';
                    return;
                }
                label.textContent =
                    Notification.permission === 'granted' ? 'Notifikasi aktif' :
                    Notification.permission === 'denied' ? 'Notifikasi diblokir' :
                    'Aktifkan notifikasi';
            };
            render();
            if (enableBtn) {
                enableBtn.addEventListener('click', async () => {
                    if (LVNative.plugin) {
                        await LVNative.ensurePerm();
                        render();
                        return;
                    }
                    if (!hasWebNotif) return;
                    try { await Notification.requestPermission(); } catch (e) { /* ignore */ }
                    render();
                });
            }
            if (testBtn) {
                testBtn.addEventListener('click', async () => {
                    // Cegah double-tap: kunci tombol 3 detik
                    testBtn.disabled = true;
                    setTimeout(() => { testBtn.disabled = false; }, 3000);
                    // Native shell: fire a real notification 3 seconds out
                    if (LVNative.plugin) {
                        const ok = await LVNative.ensurePerm();
                        if (!ok) {
                            alert('Aktifkan notifikasi dulu.');
                            return;
                        }
                        try {
                            await LVNative.plugin.schedule({
                                notifications: [{
                                    id: 9999,
                                    title: 'Tes notifikasi',
                                    body: 'Kalau ini muncul, nag harian juga akan muncul.',
                                    schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
                                    sound: null,
                                    smallIcon: 'ic_stat_notify'
                                }]
                            });
                            LVSound.coin();
                        } catch (e) {
                            alert('Gagal menjadwalkan notif: ' + ((e && e.message) || e));
                        }
                        return;
                    }
                    if (!hasWebNotif || Notification.permission !== 'granted') {
                        alert('Aktifkan notifikasi dulu.');
                        return;
                    }
                    fireNagNotification(2, 5, 'lv-test');
                    LVSound.coin();
                });
            }
        })();

        // Clicking anywhere on a date field opens the native calendar popup
        document.querySelectorAll('input[type="date"]').forEach((el) => {
            el.addEventListener('click', () => {
                try {
                    if (typeof el.showPicker === 'function') el.showPicker();
                } catch (e) { /* picker unsupported, fall back to typing */ }
            });
        });

        // Custom confirmation for all destructive actions
        document.querySelectorAll('button[name*="delete"], button[title*="Delete"], button[title*="Remove"], .btn-danger').forEach(button => {
            button.addEventListener('click', function (event) {
                if (!confirm('Yakin ingin menghapus ini? Tindakan ini tidak bisa dibatalkan.')) {
                    event.preventDefault();
                }
            });
        });

        /* ============ UI Maxing: Antigravity Spotlight, Sunderland Ticks, & A24 Holographic Tilt ============ */
        (function() {
            const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            // 1. Google Antigravity: Cursor Spotlight coordinates (Desktop only)
            if (canHover) {
                let spotlightScheduled = false;
                document.addEventListener('mousemove', (e) => {
                    if (spotlightScheduled) return;
                    spotlightScheduled = true;
                    requestAnimationFrame(() => {
                        const cards = document.querySelectorAll('.spotlight-card');
                        cards.forEach(card => {
                            const rect = card.getBoundingClientRect();
                            card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
                            card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
                        });
                        spotlightScheduled = false;
                    });
                }, { passive: true });
            }

            // 2. A24: 3D Holographic Card Tilt with Specular Glare (Desktop only & respects motion preference)
            if (canHover && !reduceMotion) {
                document.querySelectorAll('.holo-card').forEach(card => {
                    if (!card.querySelector('.holo-glare')) {
                        const glare = document.createElement('div');
                        glare.className = 'holo-glare';
                        card.appendChild(glare);
                    }

                    card.addEventListener('mousemove', (e) => {
                        const rect = card.getBoundingClientRect();
                        const x = e.clientX - rect.left;
                        const y = e.clientY - rect.top;
                        const centerX = rect.width / 2;
                        const centerY = rect.height / 2;
                        const rotateX = ((y - centerY) / centerY) * -8;
                        const rotateY = ((x - centerX) / centerX) * 8;

                        card.style.transform = `perspective(850px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-3px)`;
                        card.style.setProperty('--glare-x', `${(x / rect.width) * 100}%`);
                        card.style.setProperty('--glare-y', `${(y / rect.height) * 100}%`);
                    });

                    card.addEventListener('mouseleave', () => {
                        card.style.transform = 'perspective(850px) rotateX(0deg) rotateY(0deg) translateY(0px)';
                    });
                });
            }

            // 3. Gray Sunderland: Tactile Mechanical Audio Ticks on Interaction (Throttled 50ms)
            let lastTickTime = 0;
            document.addEventListener('pointerenter', (e) => {
                if (!e.target || typeof e.target.closest !== 'function') return;
                const el = e.target.closest('.btn-filter-pill, .nav-item, .dock-item, .cp-item, .btn-command-palette-trigger, .hud-cmd-trigger');
                if (el) {
                    const now = performance.now();
                    if (now - lastTickTime < 50) return;
                    lastTickTime = now;
                    LVSound.tick();
                }
            }, true);

            // 4. Custom Magnetic Cursor Follower (Desktop only)
            (function initMagneticCursor() {
                if (!canHover || reduceMotion) return;
                const dot = document.getElementById('cursorDot');
                const ring = document.getElementById('cursorRing');
                if (!dot || !ring) return;

                let mouseX = window.innerWidth / 2;
                let mouseY = window.innerHeight / 2;
                let ringX = mouseX;
                let ringY = mouseY;

                window.addEventListener('mousemove', (e) => {
                    mouseX = e.clientX;
                    mouseY = e.clientY;
                    dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
                }, { passive: true });

                function renderRing() {
                    ringX += (mouseX - ringX) * 0.18;
                    ringY += (mouseY - ringY) * 0.18;
                    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
                    requestAnimationFrame(renderRing);
                }
                requestAnimationFrame(renderRing);

                document.addEventListener('pointerenter', (e) => {
                    const target = e.target.closest('.dock-item, .btn-core, .btn-filter-pill, .hud-cmd-trigger, .hud-btn-icon, .hud-profile-btn');
                    if (target) {
                        ring.classList.add('magnetic');
                    }
                }, true);

                document.addEventListener('pointerleave', (e) => {
                    const target = e.target.closest('.dock-item, .btn-core, .btn-filter-pill, .hud-cmd-trigger, .hud-btn-icon, .hud-profile-btn');
                    if (target) {
                        ring.classList.remove('magnetic');
                    }
                }, true);
            })();

            // 5. Perpindahan tab instan di HP: class .active dipindahkan saat pointerdown (0ms latency)
            //    + prefetch halaman tujuan begitu disentuh agar navigasi antar tab terasa instan
            (function initInstantTabSwitch() {
                const prefetched = new Set();

                const prefetchUrl = function(url) {
                    if (!url || prefetched.has(url)) return;
                    prefetched.add(url);
                    try {
                        const link = document.createElement('link');
                        link.rel = 'prefetch';
                        link.href = url;
                        document.head.appendChild(link);
                    } catch (e) { /* browser tidak mendukung prefetch */ }
                };

                const activateDockItem = function(item) {
                    if (!item || item.classList.contains('active')) return;
                    document.querySelectorAll('.dock-item.active').forEach(el => el.classList.remove('active'));
                    item.classList.add('active');
                    if (typeof LVSound !== 'undefined') LVSound.tick();
                };

                // pointerenter (hover / awal sentuh) → prefetch lebih awal
                document.addEventListener('pointerenter', (e) => {
                    const item = e.target.closest && e.target.closest('.dock-item[href]');
                    if (item) prefetchUrl(item.getAttribute('href'));
                }, true);

                // pointerdown → pindahkan pill aktif secara instan + prefetch
                document.addEventListener('pointerdown', (e) => {
                    const item = e.target.closest && e.target.closest('.dock-item');
                    if (!item) return;
                    activateDockItem(item);
                    prefetchUrl(item.getAttribute('href'));
                }, { passive: true });
            })();

            // Native Browser Scroll & Modal Body Overflow Cleanup (Safe for APK & Mobile)
            document.addEventListener('hidden.bs.modal', function() {
                document.body.classList.remove('modal-open');
                document.body.style.overflow = '';
                document.body.style.paddingRight = '';
                document.documentElement.style.overflow = '';
            });
        })();

        /* ============ Interactive Dashboard Onboarding Tour ============ */
        (function initLifevuwwTour() {
            const STORAGE_KEY = 'lv_tour_done_v1';
            const STEPS = [
                {
                    target: '[data-tour-target="hud-vitals"]',
                    title: 'Status Karakter (HP, Level & Gold)',
                    desc: 'Pantau HP, Level/EXP, dan saldo Gold di bar atas. Selesaikan Habit atau Quest untuk menambah EXP dan Gold. Jika ada Habit terlewat, HP berkurang tapi EXP dan level tetap aman.'
                },
                {
                    target: '[data-tour-target="dash-priorities"]',
                    title: 'Prioritas Hari Ini',
                    desc: 'Bagian ini menampilkan hingga 3 agenda terdekat dari Habit dan Quest aktifmu. Klik Kerjakan untuk langsung membuka dan menuntaskannya.'
                },
                {
                    target: '[data-tour-target="dash-crate"]',
                    title: 'Daily Supply Crate',
                    desc: 'Selesaikan minimal 2 Habit dan 1 Quest (atau 1 jadwal time-block) dalam sehari untuk klaim bonus +20 EXP dan +25 Gold di sini.'
                },
                {
                    target: '[data-tour-target="hud-focus"]',
                    title: 'Focus Rift (Timer Fokus)',
                    desc: 'Gunakan timer Pomodoro 15, 25, atau 45 menit saat butuh kerja tanpa distraksi. Sesi yang tuntas memberi EXP, Gold, dan melatih atribut pilihanmu.'
                },
                {
                    target: '[data-tour-target="dash-companion"]',
                    title: 'Skills, Companion & Dungeon',
                    desc: 'Tiap naik level kamu mendapat Skill Point (SP) untuk membuka pasif di halaman Skills. Semua aktivitas juga otomatis menyerang Weekly Boss di Dungeon dan menaikkan Bond Level Companion.'
                },
                {
                    target: '[data-tour-target="floating-dock"]',
                    title: 'Navigasi Utama',
                    desc: 'Pindah cepat ke Habit, Quest, Kalender (time-blocking), Journey World Map, Dungeon, Jurnal, Shop, dan Profil lewat dock ini. Buka ulang panduan kapan saja lewat tombol ? di pojok kanan atas.'
                }
            ];

            let active = false;
            let stepIndex = 0;
            let backdropEl = null;
            let spotlightEl = null;
            let popoverEl = null;
            let currentSteps = [];

            function isDashboardPage() {
                const p = window.location.pathname || '';
                return /dashboard\.php$/i.test(p);
            }

            function isElementVisible(el) {
                if (!el) return false;
                const st = window.getComputedStyle(el);
                if (st.display === 'none' || st.visibility === 'hidden') return false;
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0;
            }

            function cleanup() {
                active = false;
                if (backdropEl) { backdropEl.remove(); backdropEl = null; }
                if (spotlightEl) { spotlightEl.remove(); spotlightEl = null; }
                if (popoverEl) { popoverEl.remove(); popoverEl = null; }
                window.removeEventListener('resize', positionCurrent);
                window.removeEventListener('scroll', positionCurrent, true);
                document.removeEventListener('keydown', onKeyDown);
                if (window.lvLenis && typeof window.lvLenis.start === 'function') {
                    window.lvLenis.start();
                }
            }

            function finishTour() {
                try { localStorage.setItem(STORAGE_KEY, '1'); } catch (_) {}
                cleanup();
            }

            function positionCurrent() {
                if (!active || !spotlightEl || !popoverEl) return;
                const step = currentSteps[stepIndex];
                if (!step || !step.el) return;
                const rect = step.el.getBoundingClientRect();
                const pad = 6;
                const vw = window.innerWidth;
                const vh = window.innerHeight;

                const sTop = Math.max(4, rect.top - pad);
                const sLeft = Math.max(4, rect.left - pad);
                const sWidth = Math.min(vw - sLeft - 4, rect.width + pad * 2);
                const sHeight = Math.min(vh - sTop - 4, rect.height + pad * 2);

                spotlightEl.style.top = sTop + 'px';
                spotlightEl.style.left = sLeft + 'px';
                spotlightEl.style.width = Math.max(24, sWidth) + 'px';
                spotlightEl.style.height = Math.max(24, sHeight) + 'px';

                const popRect = popoverEl.getBoundingClientRect();
                const popH = popRect.height || 185;
                const popW = popRect.width || Math.min(360, vw - 24);
                const gap = 12;

                let top;
                if (sTop + sHeight + gap + popH <= vh - 12) {
                    top = sTop + sHeight + gap;
                } else if (sTop - gap - popH >= 12) {
                    top = sTop - gap - popH;
                } else {
                    top = Math.max(12, Math.min(vh - popH - 12, vh / 2 - popH / 2));
                }

                let left = sLeft + (sWidth / 2) - (popW / 2);
                left = Math.max(12, Math.min(vw - popW - 12, left));

                popoverEl.style.top = Math.round(top) + 'px';
                popoverEl.style.left = Math.round(left) + 'px';
            }

            function renderStep() {
                if (!active || !popoverEl) return;
                const step = currentSteps[stepIndex];
                if (!step || !step.el) {
                    finishTour();
                    return;
                }

                const rect = step.el.getBoundingClientRect();
                const style = window.getComputedStyle(step.el);
                if (style.position !== 'fixed' && (rect.top < 72 || rect.bottom > window.innerHeight - 96)) {
                    step.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }

                const total = currentSteps.length;
                const isLast = stepIndex === total - 1;
                const dotsHtml = currentSteps.map((_, idx) =>
                    `<span class="lv-tour-dot ${idx === stepIndex ? 'is-active' : ''}"></span>`
                ).join('');

                popoverEl.innerHTML = `
                    <div class="lv-tour-head">
                        <span class="lv-tour-step-badge">Langkah ${stepIndex + 1} / ${total}</span>
                        <button type="button" class="lv-tour-close" id="lvTourCloseBtn" aria-label="Tutup panduan">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <h4 class="lv-tour-title">${step.title}</h4>
                    <p class="lv-tour-desc">${step.desc}</p>
                    <div class="lv-tour-footer">
                        <div class="lv-tour-dots" aria-hidden="true">${dotsHtml}</div>
                        <div class="lv-tour-actions">
                            ${stepIndex === 0
                                ? '<button type="button" class="btn-core btn-ghost" id="lvTourSkipBtn">Lewati</button>'
                                : '<button type="button" class="btn-core btn-ghost" id="lvTourPrevBtn">Kembali</button>'
                            }
                            <button type="button" class="btn-core btn-primary" id="lvTourNextBtn">${isLast ? 'Selesai' : 'Lanjut'}</button>
                        </div>
                    </div>
                `;

                const closeBtn = document.getElementById('lvTourCloseBtn');
                const skipBtn = document.getElementById('lvTourSkipBtn');
                const prevBtn = document.getElementById('lvTourPrevBtn');
                const nextBtn = document.getElementById('lvTourNextBtn');

                if (closeBtn) closeBtn.addEventListener('click', finishTour);
                if (skipBtn) skipBtn.addEventListener('click', finishTour);
                if (prevBtn) prevBtn.addEventListener('click', () => {
                    if (stepIndex > 0) { stepIndex--; renderStep(); }
                });
                if (nextBtn) nextBtn.addEventListener('click', () => {
                    if (stepIndex < currentSteps.length - 1) {
                        stepIndex++;
                        renderStep();
                    } else {
                        finishTour();
                    }
                });

                positionCurrent();
                setTimeout(positionCurrent, 280);
            }

            function onKeyDown(e) {
                if (!active) return;
                if (e.key === 'Escape') {
                    e.preventDefault();
                    finishTour();
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    if (stepIndex < currentSteps.length - 1) { stepIndex++; renderStep(); }
                    else finishTour();
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    if (stepIndex > 0) { stepIndex--; renderStep(); }
                }
            }

            window.startLifevuwwTour = function(force) {
                if (!isDashboardPage()) {
                    window.location.href = 'dashboard.php?tour=1';
                    return;
                }
                if (!force) {
                    try {
                        if (localStorage.getItem(STORAGE_KEY) === '1') return;
                    } catch (_) {}
                }
                if (document.querySelector('.modal.show')) return;

                currentSteps = STEPS.map(s => ({
                    ...s,
                    el: document.querySelector(s.target)
                })).filter(s => isElementVisible(s.el));

                if (currentSteps.length === 0) return;
                cleanup();

                active = true;
                stepIndex = 0;

                if (window.lvLenis && typeof window.lvLenis.stop === 'function') {
                    window.lvLenis.stop();
                }

                backdropEl = document.createElement('div');
                backdropEl.className = 'lv-tour-backdrop';
                backdropEl.addEventListener('click', finishTour);

                spotlightEl = document.createElement('div');
                spotlightEl.className = 'lv-tour-spotlight';

                popoverEl = document.createElement('div');
                popoverEl.className = 'lv-tour-popover';
                popoverEl.setAttribute('role', 'dialog');
                popoverEl.setAttribute('aria-modal', 'true');
                popoverEl.setAttribute('aria-label', 'Panduan penggunaan Lifevuww');

                document.body.appendChild(backdropEl);
                document.body.appendChild(spotlightEl);
                document.body.appendChild(popoverEl);

                window.addEventListener('resize', positionCurrent, { passive: true });
                window.addEventListener('scroll', positionCurrent, true);
                document.addEventListener('keydown', onKeyDown);

                renderStep();
            };

            document.addEventListener('DOMContentLoaded', function() {
                if (!isDashboardPage()) return;
                const params = new URLSearchParams(window.location.search);
                const requested = params.get('tour') === '1';
                if (requested) {
                    try {
                        params.delete('tour');
                        const qs = params.toString();
                        window.history.replaceState({}, document.title, window.location.pathname + (qs ? '?' + qs : ''));
                    } catch (_) {}
                    setTimeout(() => window.startLifevuwwTour(true), 350);
                } else {
                    setTimeout(() => window.startLifevuwwTour(false), 550);
                }
            });
        })();
