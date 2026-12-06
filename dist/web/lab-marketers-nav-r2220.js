(() => {
    if (window.pbNativeStorage || window.__PB_LAB_DESKTOP_OVERLAY__) return;
    const stylesheet = new URL('lab-marketers-control-r2220.css', document.currentScript.src);
    const endpoint = '/api/lab/marketers/access';
    const marker = '[data-lab-marketers]';
    let scheduled = false;
    let generation = 0;
    let access;
    let pending = false;
    let notice = '';
    let labRoute = false;

    async function settings(enabled) {
        const response = await fetch(endpoint, {
            method: enabled === undefined ? 'GET' : 'PUT',
            cache: 'no-store',
            signal: AbortSignal.timeout(8000),
            ...(enabled === undefined ? {} : {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ enabled })
            })
        });
        if (!response.ok) throw new Error('market_settings_unavailable');
        return response.json();
    }

    function reset() {
        ++generation;
        access = undefined;
        pending = false;
        notice = '';
        document.querySelectorAll(marker).forEach(item => item.remove());
        schedule();
    }

    function nav(container, className, before = null) {
        if (!container) return;
        const existing = container.querySelector(marker);
        if (!access?.available) {
            existing?.remove();
            return;
        }
        if (existing) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.labMarketers = '';
        button.className = className;
        const label = document.createElement('span');
        label.className = 'pb1149NavLabel';
        label.textContent = 'بازاریاب';
        button.append(label);
        button.onclick = () => location.assign('/lab/marketers#management');
        container.insertBefore(button, before);
    }

    function settingRow(rows) {
        if (!rows || !access || access === 'loading') return;
        let row = rows.querySelector(marker);
        if (!row) {
            if (!document.head.querySelector('link[data-lab-marketers-control]')) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = stylesheet.href;
                link.dataset.labMarketersControl = '';
                document.head.append(link);
            }
            row = document.createElement('div');
            row.dataset.labMarketers = '';
            const copy = document.createElement('div');
            const title = document.createElement('b');
            title.textContent = 'بازاریاب';
            const description = document.createElement('small');
            description.textContent = 'با فعال‌سازی، تب بازاریاب به پنل اضافه می‌شود.';
            const feedback = document.createElement('small');
            feedback.setAttribute('role', 'status');
            copy.append(title, description, feedback);
            const label = document.createElement('label');
            label.className = 'switch';
            const toggle = document.createElement('input');
            toggle.type = 'checkbox';
            toggle.setAttribute('aria-label', 'فعال‌سازی بازاریاب');
            label.append(toggle, document.createElement('span'));
            row.append(copy, label);
            rows.append(row);
            toggle.onchange = async () => {
                const enabled = toggle.checked;
                if (!enabled && !confirm('با غیرفعال‌سازی، دسترسی بازاریاب‌ها و دعوت‌نامه‌های فعال لغو می‌شوند. ادامه می‌دهید؟')) {
                    toggle.checked = true;
                    return;
                }
                const current = generation;
                pending = true;
                toggle.disabled = true;
                notice = '';
                try {
                    const state = await settings(enabled);
                    if (current === generation) {
                        access = state;
                        notice = enabled ? 'تب بازاریاب فعال شد.' : 'تب بازاریاب غیرفعال شد.';
                    }
                } catch {
                    if (current === generation) notice = 'ذخیره تنظیم انجام نشد. دوباره تلاش کنید.';
                } finally {
                    if (current === generation) {
                        pending = false;
                        schedule();
                    }
                }
            };
        }
        const toggle = row.querySelector('input');
        toggle.checked = access.enabled === true;
        toggle.disabled = pending || !access.manageable;
        const feedback = row.querySelector('[role="status"]');
        const message = notice || (!access.manageable ? 'لابراتوار باید فعال باشد.' : '');
        if (feedback.textContent !== message) feedback.textContent = message;
    }

    function reconcile() {
        scheduled = false;
        const workspace = /^\/lab(?:\/|$)/.test(location.pathname) && document.querySelector('.labRoleWorkspace');
        if (!workspace) {
            if (labRoute) reset();
            labRoute = false;
            return;
        }
        labRoute = true;
        if (access === undefined) {
            const current = generation;
            access = 'loading';
            settings().then(result => { if (current === generation) access = result; })
                .catch(() => { if (current === generation) access = null; })
                .finally(schedule);
        }
        const desktop = workspace.querySelector('.pb1147LabNav');
        nav(desktop, '', desktop?.querySelector('.pb1147Divider'));
        nav(workspace.querySelector('.labHeaderNav'), 'rolePrimaryAction labDesktopPrimaryNav');
        nav(workspace.querySelector('.financeSectionTabs'), '');
        const panel = workspace.querySelector('.settingsBody > section .settingRows');
        if (panel?.parentElement.querySelector('h2')?.textContent === 'عمومی و اعلان‌ها') settingRow(panel);
    }

    function schedule() {
        if (!scheduled) {
            scheduled = true;
            requestAnimationFrame(reconcile);
        }
    }

    new MutationObserver(schedule).observe(document.getElementById('root') || document.body, {
        subtree: true, childList: true
    });
    addEventListener('popstate', schedule);
    addEventListener('pageshow', event => { if (event.persisted) reset(); });
    addEventListener('photobridge-auth-session-changed', reset);
    schedule();
})();
