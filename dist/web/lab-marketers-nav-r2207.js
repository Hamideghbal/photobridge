(() => {
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
    const selector = '[data-lab-marketers-nav]';
    let scheduled = false;
    let request = 0;
    let access;

    function reconcile() {
        scheduled = false;
        const tabs = /^\/lab\/finance(?:\/|$)/.test(location.pathname)
            ? document.querySelector('.labRoleWorkspace .financeSectionTabs')
            : null;
        if (!tabs) {
            document.querySelectorAll(selector).forEach(button => button.remove());
            return;
        }
        if (access === undefined) {
            const epoch = ++request;
            access = 'loading';
            fetch('/api/lab/marketers/access', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
                .then(response => response.ok ? response.json() : null)
                .then(result => { if (epoch === request) access = result?.available === true; })
                .catch(() => { if (epoch === request) access = false; })
                .finally(schedule);
        }
        if (access !== true || tabs.querySelector(selector)) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.labMarketersNav = '';
        button.textContent = 'بازاریاب‌ها';
        button.onclick = () => location.assign('/lab/marketers#management');
        tabs.append(button);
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
    addEventListener('photobridge-auth-session-changed', () => {
        ++request;
        access = undefined;
        document.querySelectorAll(selector).forEach(button => button.remove());
        schedule();
    });
    schedule();
})();
