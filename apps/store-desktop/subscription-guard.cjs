;(function (root) {
    'use strict';
    const renewals = new Set(['/api/rental/subscription/renewals', '/api/rental/subscription/zibal/request']);
    function protectedWrite(method, pathname) {
        if (['GET','HEAD','OPTIONS'].includes(method)) return false;
        if (pathname === '/desktop/print-commitment' || pathname === '/desktop/resolve') return true;
        if (!pathname.startsWith('/api/rental/')) return false;
        return !renewals.has(pathname) && pathname !== '/api/rental/availability' &&
            !/^\/api\/rental\/bookings\/[^/]+\/edit\/availability$/.test(pathname);
    }
    function blocked(shop, subscription, now = Date.now()) {
        const denied = (error, message) => ({ error, message });
        if (!shop || shop.active !== true || shop.suspended ||
            (shop.activation_status && shop.activation_status !== 'approved')) {
            return denied('rental_shop_inactive', 'دسترسی ثبت عملیات برای این فروشگاه فعال نیست.');
        }
        const start = shop.active_from == null ? null : Date.parse(shop.active_from);
        const expires = Object.hasOwn(shop, 'active_until') ? shop.active_until : subscription?.activeUntil;
        const end = expires == null ? null : Date.parse(expires);
        if (expires === undefined || start !== null && !Number.isFinite(start) || end !== null && !Number.isFinite(end)) {
            return denied('subscription_unverified', 'وضعیت اعتبار فروشگاه مشخص نیست. ابتدا همگام‌سازی کنید.');
        }
        if (start !== null && now < start || end !== null && now >= end ||
            !Object.hasOwn(shop, 'active_until') && subscription?.active === false) {
            return denied('subscription_inactive', 'اعتبار فروشگاه به پایان رسیده یا هنوز شروع نشده است. برای ثبت عملیات، اعتبار را تمدید کنید.');
        }
        return null;
    }
    function installBrowser() {
        if (root.__PB_DESKTOP_APP__ !== true || root.pbStoreWriteGuard) return;
        const raw = root.__PB_DESKTOP_FETCH__ || root.fetch.bind(root);
        function guarded(input, options) {
            const url = new URL(input?.url || input, root.location.href);
            const method = String(options?.method || input?.method || 'GET').toUpperCase();
            if (url.origin === root.location.origin && protectedWrite(method, url.pathname)) {
                const overview = typeof data !== 'undefined' ? data : null;
                const reason = blocked(overview?.shop, overview?.subscription);
                if (reason) return Promise.resolve(new Response(JSON.stringify(reason), {
                    status: 423, headers: { 'Content-Type': 'application/json' }
                }));
            }
            return raw(input, options);
        }
        root.fetch = root.__PB_DESKTOP_FETCH__ = guarded;
        root.pbStoreWriteGuard = true;
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { protectedWrite, blocked };
    else installBrowser();
})(globalThis);
