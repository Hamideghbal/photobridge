(() => {
    const native = !!(window.pbNativeStorage || window.__PB_LAB_DESKTOP_OVERLAY__);
    const stylesheet = new URL('lab-marketers-control-r2220.css', document.currentScript.src);
    const endpoint = '/api/lab/marketers/access';
    const marker = '[data-lab-marketers]';
    let scheduled = false;
    let generation = 0;
    let access;
    let pending = false;
    let notice = '';
    let labRoute = false;
    let mounted;
    const styles = new Map();
    const actionHash = '#marketers/';
    const open = () => location.hash.startsWith(actionHash);
    const scriptUrl = document.currentScript.src;

    function attachStyle(filename) {
        const href = new URL(filename, scriptUrl).href;
        if (styles.has(href)) return styles.get(href);
        const promise = new Promise((resolve,reject) => {
            const existing = [...document.querySelectorAll('link[rel="stylesheet"]')].find(link => link.href === href);
            if (existing?.sheet) { resolve(); return; }
            const link = existing || document.createElement('link');
            link.rel = 'stylesheet';
            link.href = href;
            const timer = setTimeout(() => fail(), 12000);
            function fail(){ clearTimeout(timer); link.remove(); reject(Error('stylesheet_failed')); }
            link.addEventListener('load', () => {clearTimeout(timer);resolve();}, {once:true});
            link.addEventListener('error', fail, {once:true});
            if (!existing) document.head.append(link);
        }).catch(error => {styles.delete(href);throw error});
        styles.set(href,promise);
        return promise;
    }

    function hideUnderlyingContent() {
        for (const child of mounted.panel.parentElement.children) {
            if (child === mounted.panel || mounted.hidden.has(child)) continue;
            const display = child.style.getPropertyValue('display');
            const priority = child.style.getPropertyPriority('display');
            mounted.hidden.set(child, { display, priority });
            child.style.setProperty('display', 'none', 'important');
        }
    }

    function closeWorkspace() {
        if (!mounted) return;
        for (const [child, { display, priority }] of mounted.hidden) {
            if (display) child.style.setProperty('display', display, priority);
            else child.style.removeProperty('display');
        }
        mounted.controller.abort();
        const home = mounted.panel.querySelector('#account-toolbar-home');
        if (home?._marketerToolbar) home.append(home._marketerToolbar);
        mounted.panel.remove();
        mounted.workspace.removeAttribute('data-marketer-open');
        mounted = null;
    }

    async function openWorkspace(workspace, scrollArea) {
        const panel = document.createElement('div');
        panel.dataset.marketerWorkspace = '';
        panel.className = 'card financeWorkspace financeWorkspaceCompact';
        panel.setAttribute('aria-label', 'بازاریاب');
        panel.textContent = 'در حال دریافت اطلاعات بازاریاب…';
        scrollArea.append(panel);
        workspace.dataset.marketerOpen = '';
        workspace.querySelectorAll('#pb1137LocalIntakeButton,.pb1174QueueLaunch').forEach(button=>button.remove());
        const controller = new AbortController();
        mounted = { panel, workspace, controller, hidden: new Map() };
        hideUnderlyingContent();
        try {
            const [response, module] = await Promise.all([
                fetch(native ? new URL('lab-marketers-manager-r2224.html',scriptUrl).href : '/lab/marketers?workspace=1', { cache: 'no-store', signal: controller.signal }),
                import(new URL('lab-marketers-r2221.js?v=r2225', scriptUrl).href),
                attachStyle('lab-marketers-workspace-r2221.css?v=r2225')
            ]);
            if (!response.ok) throw Error('loading_failed');
            const html = new DOMParser().parseFromString(await response.text(), 'text/html');
            if (controller.signal.aborted) return;
            const main = html.body.querySelector('main');
            if (!main?.querySelector('#marketer-nav')) throw Error('loading_failed');
            main.querySelector('.page-header')?.remove();
            main.querySelector('noscript')?.remove();
            const nav = main.querySelector('#marketer-nav');
            nav.dataset.marketerSecondary = '';
            for (const link of [...nav.children]) {
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.view = link.dataset.view;
                button.textContent = link.textContent;
                button.onclick = () => { location.hash = actionHash + button.dataset.view; };
                link.replaceWith(button);
            }
            panel.replaceChildren(...main.children, ...html.body.querySelectorAll('dialog'));
            module.mountMarketers(panel, { embedded: true, signal: controller.signal });
        } catch {
            if (controller.signal.aborted) return;
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'pbActionButton';
            retry.textContent = 'تلاش دوباره';
            retry.onclick = () => { closeWorkspace(); schedule(); };
            panel.replaceChildren('بارگیری بخش بازاریاب انجام نشد. ', retry);
        }
    }

    document.addEventListener('click', event => {
        if (!open() || !(event.target instanceof Element)) return;
        const tab = event.target.closest('.pb1147LabNav button, .labHeaderNav button, .labMobileUtilityRail button, .pb1448LabPhoneDock button, .mobileHeaderSettings');
        if (tab && !tab.matches(marker)) {
            history.replaceState(history.state, '', location.pathname + location.search);
            closeWorkspace();
        }
    }, true);

    async function settings(enabled) {
        const liveWrite = native && enabled !== undefined;
        const response = await fetch(liveWrite ? '/api/lab/marketers/upload' : endpoint, {
            method: enabled === undefined ? 'GET' : liveWrite ? 'POST' : 'PUT',
            cache: 'no-store',
            signal: AbortSignal.timeout(8000),
            ...(enabled === undefined ? {} : {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(liveWrite ? {path:'/access',method:'PUT',body:{enabled}} : {enabled})
            })
        });
        if (!response.ok) throw new Error('market_settings_unavailable');
        const result = await response.json();
        if (liveWrite && (response.status === 202 || result.queued || result.nativeConfirmed !== true)) throw Error('market_settings_unconfirmed');
        return result;
    }

    function reset() {
        closeWorkspace();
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
        if (existing) {
            existing.classList.toggle('active', open());
            const current = open() ? 'page' : 'false';
            if (existing.getAttribute('aria-current') !== current) existing.setAttribute('aria-current', current);
            return;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.labMarketers = '';
        button.className = className;
        if (container.matches('.pb1147LabNav')) button.dataset.source = '.labMarketerTopNav';
        if (container.matches('.labHeaderNav')) button.classList.add('labMarketerTopNav');
        const label = document.createElement(container.matches('.pb1448LabPhoneDockGrid') ? 'em' : 'span');
        label.className = 'pb1149NavLabel';
        label.textContent = 'بازاریاب';
        button.append(label);
        button.classList.toggle('active', open());
        button.onclick = () => { if (!open()) location.hash = actionHash + 'management'; };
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
        nav(workspace.querySelector('.pb1448LabPhoneDock .pb1448LabPhoneDockGrid') || document.querySelector('.pb1448LabPhoneDock .pb1448LabPhoneDockGrid'), '');
        const scroller = workspace.querySelector('.labRolePageScrollArea');
        if (mounted && (!open() || !access?.available || mounted.panel.parentElement !== scroller)) closeWorkspace();
        if (open() && access?.available && scroller && !mounted) void openWorkspace(workspace, scroller);
        if (mounted) hideUnderlyingContent();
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
    addEventListener('hashchange', schedule);
    addEventListener('pageshow', event => { if (event.persisted) reset(); });
    addEventListener('photobridge-auth-session-changed', reset);
    schedule();
})();
