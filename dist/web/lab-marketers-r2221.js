export function mountMarketers(scope, { portal = false, embedded = false, signal } = {}) {
    const root = portal ? '/api/lab/marketer-portal' : '/api/lab/marketers';
    const native = !portal && !!(window.pbNativeStorage || window.__PB_LAB_DESKTOP_OVERLAY__);
    const elements = new Map([...scope.querySelectorAll('[id]')].map(node => [node.id, node]));
    const byId = id => elements.get(id);
    const requestedView = () => embedded ? location.hash.split('/')[1] : location.hash.slice(1);
    const changeView = name => { location.hash = (embedded ? 'marketers/' : '') + name; };
    const on = (event, callback) => addEventListener(event, callback, { signal });
    const number = new Intl.NumberFormat('fa-IR');
    const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });
    const dateInput = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year:'numeric', month:'2-digit', day:'2-digit' });
    const todayISO = () => { const parts = Object.fromEntries(dateInput.formatToParts(new Date()).map(x=>[x.type,x.value])); return parts.year+'-'+parts.month+'-'+parts.day; };
    const formattedNumber = value => {
        if (value == null || value === '') return '—';
        const raw = String(value).trim();
        if (/^-?\d+(?:\.0+)?$/.test(raw)) return number.format(BigInt(raw.split('.')[0]));
        if (/^-?\d+\.\d+$/.test(raw) && Number.isFinite(Number(raw))) return number.format(Number(raw));
        return raw;
    };
    const money = value => value == null || value === '' ? '—' : formattedNumber(value) + ' تومان';
    const safeDate = (value,dayOnly=false) => {
        if (!value) return '—';
        const raw = String(value);
        const parsed = new Date(dayOnly && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw+'T12:00:00Z' : raw);
        return Number.isFinite(parsed.getTime()) ? date.format(parsed) : '—';
    };
    const digits = value => value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10));
    const methods = { transfer: 'انتقال بانکی', cash: 'نقدی', card: 'کارتخوان', cheque: 'چک', other: 'سایر' };
    const messages = {
        not_found: 'بخش بازاریاب برای این لابراتوار در دسترس نیست.',
        marketer_login_required: 'با شماره موبایل و رمز حساب بازاریابی وارد شوید.',
        invalid_credentials: 'شناسه لابراتوار، شماره یا رمز ورود معتبر نیست. اگر چند بار تلاش کرده‌اید، کمی بعد دوباره امتحان کنید.',
        invalid_password: 'رمز ورود باید بین ۱۰ تا ۱۲۸ نویسه باشد.',
        pickup_unavailable: 'این سفارش برای دریافت توسط بازاریاب آماده نیست.',
        pickup_confirmation_required: 'ابتدا بازاریاب باید دریافت درخواست را تأیید کند.',
        invite_invalid: 'این پیوند قبلاً استفاده یا لغو شده است. با رمز حسابتان وارد شوید یا از لابراتوار دعوت‌نامه تازه بخواهید.',
        invite_cooldown: 'برای ارسال مجدد یک دقیقه صبر کنید.',
        invite_sms_failed: 'ارسال پیامک انجام نشد. دوباره تلاش کنید.',
        service_wallet_insufficient: 'موجودی کیف پول خدمات برای ارسال پیامک کافی نیست.',
        sms_not_configured: 'سامانه پیامک تنظیم نشده است.',
        service_disabled: 'سرویس ارسال پیامک غیرفعال است.',
        duplicate_mobile: 'بازاریابی با این شماره موبایل ثبت شده است.',
        invalid_profile: 'نام و شماره موبایل معتبر وارد کنید.',
        invalid_national_id: 'کد ملی معتبر ده‌رقمی وارد کنید.',
        invalid_assignment: 'یک عکاس و درصدی از صفر تا صد انتخاب کنید.',
        assignment_changed: 'انتساب عکاس تغییر کرده است. فهرست را دوباره بررسی کنید.',
        invalid_range: 'تاریخ شروع و پایان بازه را بررسی کنید.',
        invalid_payment: 'مبلغ مثبت، تاریخ معتبر و روش پرداخت را وارد کنید.',
        payment_already_recorded: 'واریزی قبلاً ثبت شده است. صورت‌حساب را بررسی کنید.'
    };
    const status = byId('status');
    const account = byId('account');
    let data;
    let selected;
    let assignmentMarketer;
    let fromDay = '', toDay = '', appliedFrom = '', appliedTo = '', rangeKind = 'all', summary = true;
    let calendar;
    let view = '';
    let profileId;
    let editingAssignment;
    let editAccount;
    let paymentAccount;
    let paymentAttempt;
    let page = 1;
    let paymentPage = 1;
    let statementRequest = 0;
    let ordersPage = 1;
    let ordersRequest = 0;
    let pickupPage=1, pickupRequest=0, noticeInFlight=false, pickupPoll, lastReminder=0, lastPendingKey='', portalSession=0;
    let installPrompt, ownApp=false, orderSignature='', orderWrite=false;
    const pendingAccepts=new Set();

    async function api(path = '', method = 'GET', body) {
        let response;
        const liveWrite = native && method !== 'GET';
        const payload = liveWrite ? {path,method,body:body || {}} : body;
        try {
            response = await fetch(liveWrite ? root + '/upload' : root + path, {
                method: liveWrite ? 'POST' : method,
                cache: 'no-store',
                signal: AbortSignal.timeout(15000),
                headers: payload ? { 'Content-Type': 'application/json' } : undefined,
                body: payload ? JSON.stringify(payload) : undefined
            });
        } catch (error) {
            if (error.name === 'TimeoutError') throw new Error('پاسخ سرور بیش از حد طول کشید. دوباره تلاش کنید.');
            throw new Error('ارتباط برقرار نشد. دوباره تلاش کنید.');
        }
        if (!response.ok) {
            const result = await response.json().catch(() => ({}));
            throw Object.assign(new Error(messages[result.error] || 'عملیات انجام نشد. دوباره تلاش کنید.'), { status: response.status });
        }
        const result = await response.json();
        if (native && response.headers.get('X-PhotoBridge-Offline') === '1')
            throw Error('برای نمایش اطلاعات به‌روز بازاریاب، اتصال اینترنت لازم است.');
        if (liveWrite && (response.status === 202 || result.queued || result.nativeConfirmed !== true))
            throw Error('ثبت روی سرور تأیید نشد. قبل از تکرار، وضعیت ثبت را بررسی کنید.');
        return result;
    }

    function action(label, callback, style = 'secondary') {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = style;
        button.textContent = label;
        button.onclick = () => callback(button);
        return button;
    }

    function actions(...buttons) {
        const container = document.createElement('div');
        container.className = 'actions';
        container.append(...buttons);
        return container;
    }

    function renderRows(id, rows, colspan, empty) {
        const table = byId(id);
        table.replaceChildren();
        if (!rows.length) {
            const cell = table.insertRow().insertCell();
            cell.colSpan = colspan;
            cell.textContent = empty;
            return;
        }
        for (const { values, id: rowId } of rows) {
            const row = table.insertRow();
            if (rowId === selected && rowId) row.setAttribute('aria-current', 'true');
            values.forEach((value, index) => {
                const cell = row.insertCell();
                if (value instanceof HTMLElement) cell.append(value);
                else cell.textContent = value ?? '—';
                if ((id === 'directory' && index === 3) || (id === 'payment-rows' && index === 4)) cell.className = 'multiline';
            });
        }
    }


    // Persian calendar backed by ISO dates, independent of browser locale.
    const persian = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
    const persianLabel = new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'long',timeZone:'UTC'});
    const parts = d => Object.fromEntries(persian.formatToParts(d).filter(p=>['year','month','day'].includes(p.type)).map(p=>[p.type,Number(p.value)]));
    const isoDay = d => d.toISOString().slice(0,10);
    const parseDay = value => new Date(value+'T12:00:00Z');
    const plusDays = (d,n) => new Date(d.getTime()+n*86400000);
    function closeCalendar() {
        if (!calendar) return;
        calendar.trigger.setAttribute('aria-expanded','false');
        calendar.node.remove();
        calendar = null;
    }
    function openCalendar(trigger, which) {
        if (calendar?.trigger === trigger) { closeCalendar(); return; }
        closeCalendar();
        const value = which === 'from' ? fromDay : toDay;
        let focus = parseDay(value || todayISO());
        const node = document.createElement('div');
        node.className = 'pb2222-calendar';
        node.setAttribute('role','group');node.setAttribute('aria-label','تقویم شمسی');
        trigger.parentElement.append(node);trigger.setAttribute('aria-expanded','true');
        calendar = {trigger,node};
        function draw() {
            const first = plusDays(focus,1-parts(focus).day);
            const head = document.createElement('div');head.className='pb2222-calendar-head';
            const prev = action('‹',()=>{focus=plusDays(first,-1);draw()});
            const next = action('›',()=>{let d=plusDays(first,28);while(parts(d).month===parts(first).month)d=plusDays(d,1);focus=d;draw()});
            prev.setAttribute('aria-label','ماه قبل');next.setAttribute('aria-label','ماه بعد');
            const title=document.createElement('b');title.textContent=persianLabel.format(first);head.append(prev,title,next);
            const grid=document.createElement('div');grid.className='pb2222-calendar-grid';
            for(const label of ['ش','ی','د','س','چ','پ','ج']){const el=document.createElement('span');el.textContent=label;grid.append(el)}
            for(let i=0;i<(first.getUTCDay()+1)%7;i++)grid.append(document.createElement('span'));
            const choose = d => {if(which==='from')fromDay=isoDay(d);else toDay=isoDay(d);closeCalendar();updateRangeControls();trigger.focus()};
            for(let d=first;parts(d).month===parts(first).month;d=plusDays(d,1)){
                const day=d, btn=action(number.format(parts(day).day),()=>choose(day));
                btn.setAttribute('aria-pressed',String(isoDay(day)===value));grid.append(btn);
            }
            const today=action('امروز',()=>choose(parseDay(todayISO())));
            today.classList.add('pb2222-calendar-today');node.replaceChildren(head,grid,today);
        }
        draw();
    }
    function updateRangeControls(){
        if(portal)return;
        for(const [id,value,label] of [['from-date',fromDay,'از تاریخ'],['to-date',toDay,'تا تاریخ']]){
            byId(id).textContent=value ? date.format(parseDay(value)) : label;
        }
        for(const [id,kind] of [['show-range','range'],['show-all','all'],['show-month','month']]){
            byId(id).setAttribute('aria-pressed',String(rangeKind===kind));byId(id).disabled=!selected;
        }
        for(const id of ['from-date','to-date','show-summary','show-details'])byId(id).disabled=!selected;
        byId('show-summary').setAttribute('aria-pressed',String(summary));
        byId('show-details').setAttribute('aria-pressed',String(!summary));
        for (const row of byId('lines').querySelectorAll('[data-invoice-detail]')) row.hidden = summary;
    }
    function applyRange(from,to,kind) {
        if(!selected)return;
        if(kind==='range'&&(!from||!to||from>to)){status.textContent=messages.invalid_range;return}
        fromDay=appliedFrom=from;toDay=appliedTo=to;rangeKind=kind;
        page=paymentPage=1;closeCalendar();updateRangeControls();void openAccount();
    }

    function directory() {
        const search = digits(byId('search').value.trim()).toLocaleLowerCase('fa');
        const counts = new Map();
        for (const row of data.assignments) counts.set(row.marketer_id, (counts.get(row.marketer_id) ?? 0) + 1);
        const matches = data.marketers.filter(row => [row.name,row.mobile,row.national_id]
            .some(value => value?.toLocaleLowerCase('fa').includes(search)));
        renderRows('directory', matches.map(row => ({ id: row.id, values: [
            row.name, row.mobile, row.national_id, row.address || '—', number.format(counts.get(row.id) ?? 0),
            money(row.total), money(row.paid), money(row.balance),
            actions(action('عکاس‌ها', () => {
                assignmentMarketer = row.id;
                byId('assignment-status').textContent = '';
                assignments();
                const dialog = byId('assignment-panel');
                if (!dialog.open) dialog.showModal();
                byId('assignment-heading').focus();
            }), action('ویرایش', () => openProfile(row)))
        ] })), 9, search ? 'بازاریابی با این مشخصات پیدا نشد.' : 'هنوز بازاریابی ثبت نشده است.');
    }

    function showDialog(id) {
        const dialog = byId(id);
        dialog.querySelector('.form-status').textContent = '';
        dialog.showModal();
    }

    function openProfile(row) {
        profileId = row?.id;
        const form = byId('profile-form');
        form.reset();
        byId('profile-title').textContent = row ? 'ویرایش مشخصات بازاریاب' : 'افزودن بازاریاب';
        form.elements.fullName.value = row?.name ?? '';
        form.elements.mobile.value = row?.mobile ?? '';
        form.elements.nationalId.value = row?.national_id ?? '';
        form.elements.address.value = row?.address ?? '';
        form.elements.notes.value = row?.notes ?? '';
        showDialog('profile-dialog');
    }

    function openAssignment(row) {
        const form = byId('assignment-form');
        form.reset();
        editingAssignment = row;
        editAccount = assignmentMarketer;
        byId('assignment-title').textContent = row ? 'ویرایش پورسانت و تحویل چاپ' : 'اتصال عکاس';
        const linked = new Set(data.assignments.map(item => item.photographer_id));
        const options = row ? [{ id: row.photographer_id, name: row.name, mobile: row.mobile }]
            : data.photographers.filter(item => !linked.has(item.id));
        form.elements.photographer.replaceChildren(...options.map(item => new Option(
            [item.name || 'عکاس', item.mobile].filter(Boolean).join(' · '), item.id
        )));
        form.elements.photographer.disabled = Boolean(row);
        form.elements.rate.value = row?.rate ?? '';
        form.elements.pickup.checked = row?.handles_pickup === true;
        showDialog('assignment-dialog');
    }

    function openPayment() {
        paymentAccount = selected;
        const form = byId('payment-form');
        form.reset();
        form.elements.paidOn.value = todayISO();
        if (paymentAttempt?.account === selected) {
            for (const field of ['amount','paidOn','method','reference','note']) {
                form.elements[field].value = paymentAttempt.payload[field];
            }
        }
        showDialog('payment-dialog');
    }

    function assignments() {
        const panel = byId('assignment-panel');
        const marketer = data.marketers.find(row => row.id === assignmentMarketer);
        if (!marketer) { if (panel.open) panel.close(); return; }
        byId('assignment-heading').textContent = 'عکاس‌های متصل به ' + marketer.name;
        const linked = new Set(data.assignments.map(item => item.photographer_id));
        byId('add-assignment').disabled = !data.photographers.some(item => !linked.has(item.id));
        renderRows('assignments', data.assignments.filter(row => row.marketer_id === assignmentMarketer).map(row => ({ values: [
            row.name || 'عکاس', row.mobile, number.format(row.rate) + '٪', row.handles_pickup ? 'با بازاریاب' : 'با عکاس / مستقیم',
            actions(action('ویرایش', () => openAssignment(row)), action('قطع اتصال', button => disconnect(row, button), 'danger'))
        ] })), 5, 'عکاسی به این بازاریاب متصل نیست.');
    }

    function pagination(id, current, count) {
        const nav = byId(id);
        nav.hidden = count <= 50;
        nav.querySelector('span').textContent = number.format(current);
        nav.querySelector('[data-step="-1"]').disabled = current <= 1;
        nav.querySelector('[data-step="1"]').disabled = current * 50 >= count;
    }

    async function statement() {
        const request = ++statementRequest;
        const path = portal ? '/statement' : '/' + selected + '/statement';
        const query = new URLSearchParams({page:String(page),paymentPage:String(paymentPage)});
        if (!portal && view === 'statement' && appliedFrom && appliedTo) { query.set('from',appliedFrom); query.set('to',appliedTo); }
        const result = await api(path + '?' + query);
        
        if (request !== statementRequest) return false;
        if (!result || !Array.isArray(result.lines) || !Array.isArray(result.payments))
            throw Error('پاسخ حساب معین کامل نیست. دوباره تلاش کنید.');
        for (const field of ['total','paid','balance']) byId(field).textContent = money(result[field]);
        if (!portal) {
            byId('range-totals').hidden = !(appliedFrom && appliedTo && view === 'statement');
            if (!byId('range-totals').hidden) for (const field of ['total','paid','net']) byId('range-'+field).textContent = money(result['range_'+field]);
        }
        renderRows('lines', result.lines.map(line => ({ values: [
            formattedNumber(line.number), line.source === 'manual_invoice' ? 'دستی' : 'سفارش',
            safeDate(line.issued_at), line.photographer, number.format(line.rate) + '٪',
            money(line.invoice_total), money(line.commission)
        ] })), 7, 'پورسانتی برای این بازاریاب ثبت نشده است.');
        if (!portal && result.lines.length) {
            const rows = [...byId('lines').rows];
            result.lines.forEach((line,index) => {
                const detail = document.createElement('tr');
                detail.dataset.invoiceDetail = '';
                detail.hidden = summary;
                const cell = detail.insertCell();
                cell.colSpan = 7;
                const box = document.createElement('div');
                box.className = 'pb2223-invoice-items';
                const title = document.createElement('strong');
                title.textContent = 'جزئیات فاکتور';
                box.append(title);
                const items = Array.isArray(line.items) ? line.items : [];
                if (!items.length) {
                    const empty = document.createElement('span');
                    empty.textContent = 'جزئیات این فاکتور ثبت نشده است.';
                    box.append(empty);
                } else {
                    const grid = document.createElement('div');
                    grid.className = 'pb2223-item-grid';
                    for (const item of items) {
                        const entry = document.createElement('div');
                        const label = document.createElement('span');
                        label.textContent = item.description || [item.sizeLabel,item.printTypeLabel || item.printType,item.name].filter(Boolean).join(' · ') || 'ردیف فاکتور';
                        const quantity = document.createElement('b');
                        quantity.textContent = item.quantity != null && Number.isFinite(Number(item.quantity)) ? 'تعداد: ' + number.format(Number(item.quantity)) : 'تعداد: —';
                        entry.append(label,quantity);
                        grid.append(entry);
                    }
                    box.append(grid);
                }
                cell.append(box);
                rows[index].after(detail);
            });
        }
        renderRows('payment-rows', result.payments.map(line => ({ values: [
            safeDate(line.paid_on,true), money(line.amount),
            methods[line.method], line.reference || '—', ...(portal ? [] : [line.note || '—'])
        ] })), portal ? 4 : 5, 'واریزی ثبت نشده است.');
        pagination('invoice-pager', page, result.count);
        pagination('payment-pager', paymentPage, result.payment_count);
        account.hidden = false;
        return true;
    }

    function closePicker() {
        if (portal) return;
        const menu = byId('marketer-picker-menu');
        if (typeof menu.hidePopover === 'function' && menu.matches(':popover-open')) menu.hidePopover();
        menu.hidden = true;
        menu.removeAttribute('data-top-layer');
        byId('marketer-picker-button').setAttribute('aria-expanded','false');
    }
    function syncPicker() {
        const picker = byId('marketer-picker-button');
        const menu = byId('marketer-picker-menu');
        picker.querySelector('span').textContent = data.marketers.find(row => row.id === selected)?.name || 'انتخاب بازاریاب';
        menu.replaceChildren();
        const choices = [{id:'',name:'انتخاب بازاریاب'}, ...data.marketers];
        for (const row of choices) {
            const option = action(row.name, () => {
                closePicker();
                selectMarketer(row.id);
                picker.focus();
                void openAccount();
            });
            option.className = 'pb2223-picker-option';
            option.setAttribute('aria-pressed',String((selected || '') === row.id));
            menu.append(option);
        }
    }

    function selectMarketer(id) {
        if (selected === id) return;
        selected = id;
        page = paymentPage = 1;
        byId('account-selector').value = id || '';
        syncPicker();
    }

    async function openAccount() {
        const id = selected;
        ++statementRequest;
        const request = statementRequest;
        account.hidden = true;
        byId('retry-load').hidden = true;
        byId('add-payment').disabled = true;
        updateRangeControls();
        if (!id) {
            status.textContent = data.marketers.length ? 'یک بازاریاب را انتخاب کنید.' : 'ابتدا یک بازاریاب اضافه کنید.';
            return;
        }
        status.textContent = 'در حال دریافت اطلاعات…';
        account.setAttribute('aria-label', 'حساب ' + (data.marketers.find(row => row.id === id)?.name || 'بازاریاب'));
        try {
            const loaded = await statement();
            if (loaded && statementRequest === request + 1 && selected === id && (view === 'statement' || view === 'payments')) {
                status.textContent = '';
                byId('add-payment').disabled = false;
            }
        } catch (error) {
            if (statementRequest === request + 1 && selected === id && (view === 'statement' || view === 'payments')) {
                status.textContent = 'دریافت اطلاعات حساب انجام نشد: ' + error.message;
                byId('retry-load').hidden = false;
            }
        }
    }

    function showView() {
        const requested = requestedView();
        view = ['statement','payments','invitations','orders'].includes(requested) ? requested : 'management';
        for (const item of byId('marketer-nav').querySelectorAll('[data-view]')) {
            const active = item.dataset.view === view;
            item.classList.toggle('active', active);
            item.setAttribute('aria-selected', String(active));
            if (active) item.setAttribute('aria-current', 'page');
            else item.removeAttribute('aria-current');
        }
        const management = view === 'management';
        const invitationView = view === 'invitations';
        byId('invitations-view').hidden = !invitationView;
        byId('management-view').hidden = !management;
        const accountView = view === 'statement' || view === 'payments';
        byId('orders-view').hidden = view !== 'orders';
        byId('account-toolbar').hidden = !accountView;
        if (embedded) {
            scope.dataset.marketerView = view;
            const home = byId('account-toolbar-home');
            home._marketerToolbar = byId('account-toolbar');
            home.dataset.marketerTools = accountView ? 'active' : '';
        }
        byId('add-payment').hidden = view !== 'payments';
        byId('statement-view').hidden = view !== 'statement';
        byId('payments-view').hidden = view !== 'payments';
        if (!management && byId('assignment-panel').open) byId('assignment-panel').close();
        closeCalendar();
        closePicker();
        byId('statement-tools').hidden = view !== 'statement';
        updateRangeControls();
        if (!accountView) {
            ++statementRequest;
            account.hidden = true;
            status.textContent = '';
            if (management) assignments();
            else if (invitationView) invitations();
            else void loadOrders();
        } else {
            void openAccount();
        }
    }

    async function refresh(message) {
        try {
            data = await api();
            byId('retry-load').hidden = true;
            const select = byId('account-selector');
            select.replaceChildren(new Option('انتخاب بازاریاب', ''), ...data.marketers.map(row => new Option(row.name, row.id)));
            if (!data.marketers.some(row => row.id === selected)) selected = '';
            select.value = selected;
            syncPicker();
            directory();
            byId('workspace').hidden = false;
            byId('new-profile').disabled = false;
            if (!view) showView();
            else if (view === 'management') {
                assignments();
                if (byId('assignment-panel').open) byId('assignment-status').textContent = message || '';
                else status.textContent = message || '';
            } else if (view === 'invitations') {
                invitations();
                status.textContent = message;
            } else if (view === 'orders') {
                await loadOrders();
            } else {
                await openAccount();
                if (message && !account.hidden) status.textContent = message;
            }
        } catch (error) {
            byId('retry-load').hidden = false;
            status.textContent = [message, error.message].filter(Boolean).join(' ');
        }
    }

    async function disconnect(row, button) {
        if (!confirm('اتصال «' + (row.name || 'عکاس') + '» قطع شود؟')) return;
        button.disabled = true;
        try {
            await api('/assignments/' + row.photographer_id, 'PUT', { marketerId: null, expectedMarketerId: row.marketer_id });
            await refresh('اتصال عکاس قطع شد.');
        } catch (error) {
            await refresh(error.message);
        } finally {
            button.disabled = false;
        }
    }

    function bindForm(id, save, message) {
        const form = byId(id);
        const dialog = form.closest('dialog');
        const feedback = form.querySelector('.form-status');
        const close = form.querySelector('[data-close]');
        close.onclick = () => dialog.close();
        dialog.addEventListener('cancel', event => {
            if (close.disabled) event.preventDefault();
        });
        form.onsubmit = async event => {
            event.preventDefault();
            if (close.disabled) return;
            const button = event.submitter || form.querySelector('button');
            const fields = Object.fromEntries(new FormData(form));
            close.disabled = button.disabled = true;
            feedback.textContent = '';
            try {
                await save(fields);
                dialog.close();
                await refresh(message);
            } catch (error) {
                feedback.textContent = error.message;
            } finally {
                close.disabled = button.disabled = false;
            }
        };
    }

    for (const id of ['invoice-pager','payment-pager']) {
        byId(id).onclick = async event => {
            const step = Number(event.target.dataset.step);
            if (!step) return;
            if (id === 'invoice-pager') page += step;
            else paymentPage += step;
            try { await statement(); }
            catch (error) {
                if (id === 'invoice-pager') page -= step;
                else paymentPage -= step;
                status.textContent = error.message;
            }
        };
    }

    function invitations() {
        const labels = { none: 'بدون دسترسی', invited: 'دعوت‌نامه در انتظار پذیرش', connected: 'دسترسی فعال' };
        async function change(row, button, method) {
            const revoke = method === 'DELETE';
            if (!confirm(revoke ? `دسترسی «${row.name}» و دعوت‌نامه فعال او لغو شود؟` :
                `دعوت‌نامه به شماره ${row.mobile} پیامک شود؟`)) return;
            button.disabled = true;
            try {
                await api('/' + row.id + '/invitation', method);
                await refresh(revoke ? 'دسترسی لغو شد.' : 'دعوت‌نامه پیامک شد.');
            } catch (error) {
                status.textContent = error.message;
            } finally {
                button.disabled = false;
            }
        }
        renderRows('invitations', data.marketers.map(row => ({ values: [
            row.name, row.mobile, labels[row.access_status],
            actions(action(row.access_status === 'none' ? 'ارسال دعوت‌نامه' : 'ارسال دعوت‌نامه تازه',
                button => change(row, button, 'POST')),
            ...(row.access_status === 'none' ? [] : [action('لغو دسترسی', button => change(row, button, 'DELETE'), 'danger')]))
        ] })), 4, 'ابتدا بازاریاب را در بخش مدیریت اضافه کنید.');
    }

    async function showPortalView() {
        const requested = requestedView();
        view = ['payments', 'photographers', 'profile', 'orders','requests'].includes(requested) ? requested : 'statement';
        for (const link of byId('marketer-nav').querySelectorAll('a')) {
            if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        }
        byId('portal-photographers').hidden = view !== 'photographers';
        byId('portal-profile').hidden = view !== 'profile';
        byId('pickup-requests-view').hidden = view !== 'requests';
        byId('orders-view').hidden = view !== 'orders';
        byId('statement-view').hidden = view !== 'statement';
        byId('payments-view').hidden = view !== 'payments';
        account.hidden = true;
        ++statementRequest;
        const request = statementRequest;
        status.textContent = '';
        if (view === 'requests') { await loadPickupRequests(); return; }
        if (view === 'orders') {
            await loadOrders();
            return;
        }
        if (!['statement', 'payments'].includes(view)) return;
        try {
            status.textContent = 'در حال دریافت اطلاعات…';
            await statement();
            if (statementRequest === request + 1) status.textContent = '';
        } catch (error) {
            if (statementRequest === request + 1) status.textContent = error.message;
        }
    }

    async function openPortal() {
        const result = await api();
        byId('portal-lab').textContent = result.labName;
        byId('portal-signin').hidden = true;
        if (result.slug) localStorage.setItem('pb-marketer-lab', result.slug);
        for (const field of ['name', 'mobile', 'address']) {
            byId('portal-' + field).textContent = result.profile[field] || '—';
        }
        renderRows('portal-photographer-rows', result.photographers.map(row => ({ values: [
            row.name || 'عکاس', row.mobile, number.format(row.rate) + '٪'
        ] })), 3, 'عکاسی به حساب شما متصل نیست.');
        byId('workspace').hidden = false;
        byId('portal-logout').hidden = false;
        on('hashchange', showPortalView);
        const session=++portalSession;
        clearInterval(pickupPoll);
        void updatePickupNotice();
        pickupPoll = setInterval(() => {
            if (session!==portalSession) return;
            void updatePickupNotice();
            if (!document.hidden && view === 'orders' && ordersPage === 1) void loadOrders();
        }, 30000);
        on('pagehide', () => clearInterval(pickupPoll));
        byId('pickup-open').onclick=()=>changeView('requests');
        byId('pickup-refresh').onclick=async()=>{await loadPickupRequests();void updatePickupNotice();};
        byId('pickup-pager').onclick=event=>{
            const step=Number(event.target.dataset.step);if(!step)return;
            pickupPage=Math.max(1,pickupPage+step);void loadPickupRequests();
        };
        byId('pickup-enable-notifications').onclick=enablePickupNotifications;
        updateNotificationControl();
        showInstallOffer();
        await showPortalView();
    }

    function updateNotificationControl() {
        const supported='Notification' in window;
        const permission=supported?Notification.permission:'unsupported';
        byId('pickup-enable-notifications').hidden=permission==='granted';
        byId('pickup-enable-notifications').disabled=!supported||permission==='denied';
        byId('pickup-notification-status').textContent=permission==='granted'?'اعلان دستگاه فعال است؛ یادآوری تا تأیید درخواست ادامه دارد.':permission==='denied'?'اعلان در تنظیمات دستگاه غیرفعال است؛ یادآوری داخل برنامه فعال است.':supported?'برای دریافت اعلان دستگاه اجازه بدهید.':'یادآوری داخل برنامه فعال است.';
    }
    async function enablePickupNotifications() {
        try {
            if ('Notification' in window) {
                const permission=await Notification.requestPermission();
                if(permission==='granted'&&navigator.serviceWorker){
                    await registerMarketerWorker();
                }
            }
        } catch {}
        updateNotificationControl();lastReminder=0;void updatePickupNotice();
    }
    async function registerMarketerWorker(){
        if(!navigator.serviceWorker)return null;
        const scopeUrl=new URL('/lab/marketer',location.origin).href;
        let reg=await navigator.serviceWorker.getRegistration(scopeUrl);
        if(!reg||reg.scope!==scopeUrl)reg=await navigator.serviceWorker.register('/lab-marketer-sw-r2228.js',{scope:'/lab/marketer',updateViaCache:'none'});
        return reg;
    }
    function showInstallOffer(force=false){
        const panel=byId('portal-install');
        panel.hidden=ownApp||(!force&&sessionStorage.getItem('pb2228-install-later')==='1');
        if(ownApp)byId('portal-install-help').hidden=true;
    }
    function setupInstall(){
        const standalone=()=>navigator.standalone===true||matchMedia('(display-mode:standalone)').matches;
        if(standalone()&&new URLSearchParams(location.search).get('app')==='marketer')sessionStorage.setItem('pb2228-own-app','1');
        ownApp=standalone()&&sessionStorage.getItem('pb2228-own-app')==='1';
        on('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
        on('appinstalled',()=>{installPrompt=null;byId('portal-install').hidden=true;});
        byId('portal-install-later').onclick=()=>{sessionStorage.setItem('pb2228-install-later','1');byId('portal-install').hidden=true;};
        byId('portal-install-button').onclick=async()=>{
            if(installPrompt){
                const prompt=installPrompt;installPrompt=null;
                try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted'){byId('portal-install').hidden=true;return;}}catch{}
            }
            const help=byId('portal-install-help');help.hidden=false;
            help.textContent=/iphone|ipad|ipod/i.test(navigator.userAgent)||(/macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1)
              ?'در Safari، اشتراک‌گذاری (Share) را بزنید و Add to Home Screen / افزودن به صفحه اصلی را انتخاب کنید. اگر لازم بود در برنامه نصب‌شده دوباره وارد حساب شوید.'
              :'از منوی مرورگر، Install app / نصب برنامه یا Add to Home screen را انتخاب کنید. اگر لازم بود در برنامه نصب‌شده دوباره وارد حساب شوید.';
        };
        void registerMarketerWorker().catch(()=>{});
    }
    function pickupState(order){
        if(order.handover_confirmed_at)return ['تحویل به بازاریاب ثبت شد','done'];
        if(order.accepted_at)return ['بازاریاب تأیید کرد؛ در انتظار تحویل','accepted'];
        if(order.requested_at)return ['در انتظار تأیید بازاریاب','waiting'];
        return ['درخواست نشده','idle'];
    }
    function pickupStateNode(order){
        const [label,state]=pickupState(order),node=document.createElement('span');
        node.className='pb2228-state';node.dataset.state=state;node.textContent=label;
        if(!portal&&order.marketer_name){const holder=document.createElement('div');holder.className='pb2228-state-cell';holder.append(node);const name=document.createElement('small');name.textContent=order.marketer_name;holder.append(name);return holder;}
        return node;
    }
    function renderPickupCards(result) {
        const target=byId('pickup-request-cards');
        target.replaceChildren();
        if (!result.requests.length) {
            const empty=document.createElement('p');empty.className='pb2226-empty';empty.textContent='درخواست آماده تحویل ندارید.';target.append(empty);
        }
        const text=(tag,value,parent,className)=>{const el=document.createElement(tag);el.textContent=value;if(className)el.className=className;parent.append(el);return el};
        for(const row of result.requests){
            const card=document.createElement('article');card.className='pb2226-request-card';
            const head=document.createElement('div');head.className='pb2226-request-head';card.append(head);
            text('strong','سفارش '+formattedNumber(row.number),head);
            head.append(pickupStateNode(row));
            text('h3',row.photographer||'عکاس',card);
            if(row.mobile){const tel=text('a',row.mobile,card);tel.href='tel:'+String(row.mobile).replace(/[^+0-9]/g,'');tel.dir='ltr';}
            text('p','تاریخ درخواست: '+safeDate(row.requested_at),card);
            text('p',formattedNumber(row.files)+' فایل عکس · '+formattedNumber(row.copies)+' نسخه چاپ',card);
            if(['urgent','very_urgent'].includes(row.priority))text('p','اولویت: '+(row.priority==='very_urgent'?'خیلی فوری':'فوری'),card,'pb2226-priority');
            const details=document.createElement('details');details.className='pb2226-print-details';card.append(details);
            text('summary','جزئیات اقلام چاپ',details);
            for(const item of row.items||[])text('p',item.size+' · '+item.paper+(item.chassis?' · شاسی':'')+' — '+formattedNumber(item.copies)+' نسخه',details);
            if(!row.items?.length)text('p','جزئیات فایل در سفارش ثبت نشده است.',details);
            const steps=document.createElement('div');steps.className='pb2228-steps';
            for(const [label,done] of [['درخواست لابراتوار',true],['تأیید بازاریاب',!!row.accepted_at],['تحویل حضوری',false]]){const el=text('span',label,steps);el.dataset.done=String(done);}
            card.append(steps);
            if(!row.accepted_at){
                const button=action('تأیید دریافت درخواست',async b=>{
                    if(pendingAccepts.has(row.id))return;
                    pendingAccepts.add(row.id);b.disabled=true;
                    try{await api('/requests/'+row.id+'/accept','POST');lastPendingKey='';await loadPickupRequests();void updatePickupNotice();}
                    catch(error){status.textContent=error.message;}
                    finally{pendingAccepts.delete(row.id);if(b.isConnected)b.disabled=false;}
                },'pb2228-accept');button.disabled=pendingAccepts.has(row.id);card.append(button);
            }else text('p','تأیید شما ثبت شد؛ لابراتوار هنگام تحویل حضوری مرحله بعد را ثبت می‌کند.',card,'pb2228-confirmed-copy');
            target.append(card);
        }
        const pager=byId('pickup-pager');pager.hidden=pickupPage===1&&result.count<=50;
        pager.querySelector('span').textContent=formattedNumber(pickupPage);
        pager.querySelector('[data-step="-1"]').disabled=pickupPage===1;
        pager.querySelector('[data-step="1"]').disabled=pickupPage*50>=result.count;
    }
    async function loadPickupRequests() {
        const request=++pickupRequest,session=portalSession;
        try {
            const result=await api('/requests?page='+pickupPage);
            if(request!==pickupRequest||session!==portalSession||view!=='requests')return;
            renderPickupCards(result);status.textContent='';
        }catch(error){if(request===pickupRequest&&session===portalSession&&view==='requests')status.textContent=error.message;}
    }
    async function updatePickupNotice() {
        if(noticeInFlight)return;
        noticeInFlight=true;const session=portalSession;
        try {
            const result=await api('/requests?page=1');
            if(session!==portalSession)return;
            const count=Number(result.count)||0;
            const pending=result.requests||[];
            const unconfirmed=Number(result.unconfirmed_count??pending.filter(row=>!row.accepted_at).length)||0;
            const key=count+':'+pending.map(row=>row.id+':'+row.requested_at+':'+(row.accepted_at||'')).join(',');
            const notice=byId('pickup-notice'),badge=byId('pickup-count');
            badge.hidden=!count;badge.textContent=count?formattedNumber(count):'';
            notice.hidden=!count;
            byId('pickup-notice-text').textContent=count?formattedNumber(count)+' درخواست تحویل فعال؛ '+formattedNumber(unconfirmed)+' در انتظار تأیید شما.':'';
            if(view==='requests'&&pickupPage===1&&key!==lastPendingKey&&!pendingAccepts.size)renderPickupCards(result);
            if(!unconfirmed){
                lastReminder=0;lastPendingKey=key;
                try{const reg=await navigator.serviceWorker?.getRegistration(location.href);for(const n of await reg?.getNotifications({tag:'pb-marketer-pickup'})||[])n.close();}catch{}
                return;
            }
            const now=Date.now();
            if(key!==lastPendingKey||now-lastReminder>=120000){
                lastReminder=now;
                if('Notification' in window&&Notification.permission==='granted'){
                    const body=pending.filter(row=>!row.accepted_at).slice(0,3).map(row=>'سفارش '+formattedNumber(row.number)+' – '+row.photographer).join('، ');
                    const options={body,tag:'pb-marketer-pickup',renotify:true,dir:'rtl',lang:'fa-IR',icon:'/photobridge-native-192-r1286.png',data:{url:'/lab/marketer#requests'}};
                    try{
                        const reg=await navigator.serviceWorker?.getRegistration(location.href);
                        if(reg?.active)await reg.showNotification('PhotoBridge · '+formattedNumber(unconfirmed)+' درخواست نیازمند تأیید',options);
                        else new Notification('PhotoBridge · '+formattedNumber(unconfirmed)+' درخواست نیازمند تأیید',options);
                    }catch{}
                }
            }
            lastPendingKey=key;
        }catch(error){
            if(error.status===401&&session===portalSession){++portalSession;clearInterval(pickupPoll);location.replace(location.pathname+location.search);}
        }finally{noticeInFlight=false;}
    }

    const orderLabels = { sent: 'ارسال شده', received: 'دریافت فایل', downloaded: 'دانلود شده',
        printing: 'در حال چاپ', reviewing: 'در حال بررسی', ready_print: 'آماده چاپ',
        printed: 'چاپ شده', ready: 'آماده دریافت', completed: 'تحویل‌شده' };

    async function loadOrders({quiet=false}={}) {
        const request = ++ordersRequest;
        try {
            const result = await api('/orders?page=' + ordersPage);
            if (request !== ordersRequest || view !== 'orders') return;
            const signature=JSON.stringify(result);
            if(quiet&&signature===orderSignature)return;
            orderSignature=signature;
            renderRows('order-rows', result.orders.map(order => ({ values: [
                formattedNumber(order.number), order.photographer, orderLabels[order.status],
                safeDate(order.updated_at), pickupStateNode(order),
                ...(portal ? [] : [order.status === 'ready' && order.accepted_at && !order.handover_confirmed_at
                    ? action('ثبت تحویل به بازاریاب',async button=>{
                        if(!confirm('آیا چاپ‌ها واقعاً به بازاریاب تحویل داده شده‌اند؟'))return;
                        orderWrite=true;button.disabled=true;
                        try{await api('/orders/'+order.id+'/handover','POST');await loadOrders();status.textContent='تحویل حضوری به بازاریاب ثبت شد.';}
                        catch(error){status.textContent=error.message;button.disabled=false;}
                        finally{orderWrite=false;}
                    },'pb2228-accept')
                    : order.status === 'ready' && !order.handover_confirmed_at && !order.accepted_at && !order.sms_sent
                    ? action(order.requested_at ? 'ارسال دوباره پیامک' : 'اعلام دریافت به بازاریاب', async button => {
                        if (!confirm('درخواست دریافت در پنل بازاریاب ثبت و برای او پیامک ارسال شود؟ هزینه پیامک از کیف پول خدمات کسر می‌شود.')) return;
                        button.disabled = true;
                        try {
                            const result = await api('/orders/' + order.id + '/pickup', 'POST');
                            await loadOrders();
                            status.textContent = result.smsSent ? 'درخواست دریافت ثبت و پیامک شد.' : 'درخواست در پنل بازاریاب ثبت شد. پیامک تأیید نشد و پس از دو دقیقه می‌توانید دوباره تلاش کنید.';
                        } catch (error) {
                            status.textContent = error.message;
                            button.disabled = false;
                        }
                    }) : order.requested_at&&!order.accepted_at&&!order.handover_confirmed_at ? 'منتظر تأیید بازاریاب' : '—'])
            ] })), portal ? 5 : 6, 'سفارشی برای پیگیری چاپ و تحویل وجود ندارد.');
            const pager = byId('order-pager');
            pager.hidden = ordersPage === 1 && !result.hasMore;
            pager.querySelector('span').textContent = number.format(ordersPage);
            pager.querySelector('[data-step="-1"]').disabled = ordersPage === 1;
            pager.querySelector('[data-step="1"]').disabled = !result.hasMore;
            if(!quiet)status.textContent = '';
        } catch (error) {
            if (!quiet&&request === ordersRequest && view === 'orders') status.textContent = error.message;
        }
    }

    function startPortal() {
        setupInstall();
        const invite = new URLSearchParams(location.hash.slice(1)).get('invite');
        const signin = byId('portal-signin');
        const login = byId('portal-login');
        login.elements.slug.value = localStorage.getItem('pb-marketer-lab') || new URLSearchParams(location.search).get('lab') || '';
        async function submit(event, path, extra = {}) {
            event.preventDefault();
            const button = event.submitter;
            button.disabled = true;
            try {
                await api(path, 'POST', { ...Object.fromEntries(new FormData(event.currentTarget)), ...extra });
                byId('portal-invite').hidden = true;
                await openPortal();
                if(path==='/accept')showInstallOffer(true);
            } catch (error) {
                status.textContent = error.message;
            } finally {
                button.disabled = false;
            }
        }
        login.onsubmit = event => submit(event, '/login');
        byId('portal-existing').onclick = () => {
            byId('portal-invite').hidden = true;
            signin.hidden = false;
            status.textContent = '';
            login.elements.mobile.focus();
        };
        if (invite) {
            showInstallOffer(true);
            history.replaceState(null, '', location.pathname + location.search);
            status.textContent = '';
            byId('portal-invite').hidden = false;
            byId('portal-activation').onsubmit = event => submit(event, '/accept', { token: invite });
        } else {
            openPortal().catch(error => {
                status.textContent = error.message;
                signin.hidden = false;
            });
        }
        byId('portal-logout').onclick = async () => {
            try {
                await api('/logout', 'POST');
                ++portalSession;clearInterval(pickupPoll);
                try{const reg=await navigator.serviceWorker?.getRegistration(location.href);for(const n of await reg?.getNotifications({tag:'pb-marketer-pickup'})||[])n.close();}catch{}
                location.replace(location.pathname+location.search);
            } catch (error) {
                status.textContent = error.message;
            }
        };
    }

    byId('refresh-orders').onclick = loadOrders;
    byId('order-pager').onclick = event => {
        const step = Number(event.target.dataset.step);
        if (!step) return;
        ordersPage += step;
        void loadOrders();
    };

    if (portal) {
        on('pageshow', event => { if (event.persisted) location.reload(); });
        on('hashchange', () => {
            if (new URLSearchParams(location.hash.slice(1)).has('invite')) location.reload();
        });
        startPortal();
        return;
    }

    const labPickupPoll=setInterval(()=>{if(data&&view==='orders'&&!document.hidden&&!orderWrite&&!signal?.aborted)void loadOrders({quiet:true});},30000);
    signal?.addEventListener('abort',()=>clearInterval(labPickupPoll),{once:true});
    on('pagehide',()=>clearInterval(labPickupPoll));
    on('hashchange', () => { if (data && (!embedded || location.hash.startsWith('#marketers/'))) showView(); });
    byId('retry-load').onclick = event => { event.preventDefault(); if (data && selected && ['statement','payments'].includes(view)) void openAccount(); else void refresh(''); };
    byId('account-selector').onchange = event => {
        selectMarketer(event.target.value);
        void openAccount();
    };
    byId('marketer-picker-button').onclick = () => {
        const menu = byId('marketer-picker-menu');
        if (!menu.hidden) { closePicker(); return; }
        closeCalendar();
        menu.hidden = false;
        const trigger = byId('marketer-picker-button');
        if (typeof menu.showPopover === 'function') {
            menu.setAttribute('popover','manual');
            menu.dataset.topLayer = '';
            const rect = trigger.getBoundingClientRect();
            const width = Math.min(Math.max(rect.width, 200), 320, innerWidth - 16);
            menu.style.setProperty('--pb2224-menu-width', width+'px');
            menu.style.setProperty('--pb2224-menu-left', Math.max(8,Math.min(innerWidth-width-8,rect.right-width))+'px');
            menu.style.setProperty('--pb2224-menu-top', Math.min(rect.bottom+5,Math.max(8,innerHeight-100))+'px');
            try { menu.showPopover(); }
            catch { menu.removeAttribute('popover'); menu.removeAttribute('data-top-layer'); }
        }
        trigger.setAttribute('aria-expanded','true');
        (menu.querySelector('[aria-pressed="true"]') || menu.firstElementChild)?.focus();
    };
    document.addEventListener('pointerdown', event => {
        if (!byId('marketer-picker-menu').hidden && !byId('marketer-picker-button').parentElement.contains(event.target)) closePicker();
    }, {signal});
    document.addEventListener('keydown', event => {
        const menu = byId('marketer-picker-menu');
        if (menu.hidden) return;
        if (event.key === 'Escape') { event.preventDefault(); closePicker(); byId('marketer-picker-button').focus(); }
        if (['ArrowDown','ArrowUp','Home','End'].includes(event.key) && menu.contains(document.activeElement)) {
            event.preventDefault();
            const options = [...menu.querySelectorAll('button')], index = options.indexOf(document.activeElement);
            options[event.key === 'Home' ? 0 : event.key === 'End' ? options.length-1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length]?.focus();
        }
    }, {signal});
    on('resize', closePicker);
    signal?.addEventListener('abort', closePicker, {once:true});
    byId('new-profile').onclick = () => openProfile();
    byId('add-assignment').onclick = () => openAssignment();
    byId('close-assignments').onclick = () => byId('assignment-panel').close();
    byId('assignment-panel').addEventListener('close', () => { assignmentMarketer = undefined; });
    byId('add-payment').onclick = openPayment;
    byId('search').oninput = directory;
    byId('from-date').onclick = () => openCalendar(byId('from-date'),'from');
    byId('to-date').onclick = () => openCalendar(byId('to-date'),'to');
    byId('show-range').onclick = () => applyRange(fromDay,toDay,'range');
    byId('show-all').onclick = () => applyRange('','','all');
    byId('show-month').onclick = () => {const today=parseDay(todayISO());applyRange(isoDay(plusDays(today,-29)),isoDay(today),'month')};
    byId('show-summary').onclick = () => {summary=true;updateRangeControls()};
    byId('show-details').onclick = () => {summary=false;updateRangeControls()};
    document.addEventListener('pointerdown',event=>{if(calendar&&!calendar.node.contains(event.target)&&!calendar.trigger.contains(event.target))closeCalendar()}, {signal});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&calendar){const trigger=calendar.trigger;closeCalendar();trigger.focus()}}, {signal});

    bindForm('profile-form', fields => api(profileId ? '/' + profileId : '', profileId ? 'PUT' : 'POST',
        { ...fields, name: fields.fullName }), 'مشخصات بازاریاب ذخیره شد.');
    bindForm('assignment-form', fields => api('/assignments/' + (editingAssignment?.photographer_id ?? fields.photographer), 'PUT', {
        marketerId: editAccount, rate: fields.rate, handlesPickup: fields.pickup === 'on', expectedMarketerId: editingAssignment?.marketer_id ?? null
    }), 'انتساب و درصد پورسانت ذخیره شد.');
    bindForm('payment-form', async fields => {
        const matches = paymentAttempt?.account === paymentAccount &&
            Object.keys(fields).every(key => fields[key] === paymentAttempt.payload[key]);
        if (!matches) paymentAttempt = { account: paymentAccount, payload: { ...fields, id: crypto.randomUUID() } };
        await api('/' + paymentAccount + '/payments', 'POST', paymentAttempt.payload);
        paymentAttempt = null;
        paymentPage = 1;
    }, 'واریزی ثبت شد.');
    refresh('');
}

if (document.body.hasAttribute('data-marketer-portal')) mountMarketers(document.body, { portal: true });
if (document.body.hasAttribute('data-marketer-standalone')) mountMarketers(document.body);
