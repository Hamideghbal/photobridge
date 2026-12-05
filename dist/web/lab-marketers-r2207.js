(() => {
    const root = '/api/lab/marketers';
    const byId = id => document.getElementById(id);
    const number = new Intl.NumberFormat('fa-IR');
    const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });
    const dateInput = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', dateStyle: 'short' });
    const money = value => number.format(BigInt(value)) + ' تومان';
    const digits = value => value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10));
    const methods = { transfer: 'انتقال بانکی', cash: 'نقدی', card: 'کارتخوان', cheque: 'چک', other: 'سایر' };
    const messages = {
        not_found: 'این بخش فقط در حساب لابراتوار آزمایشی در دسترس است.',
        duplicate_mobile: 'بازاریابی با این شماره موبایل ثبت شده است.',
        invalid_profile: 'نام و شماره موبایل معتبر وارد کنید.',
        invalid_national_id: 'کد ملی معتبر ده‌رقمی وارد کنید.',
        invalid_assignment: 'یک عکاس و درصدی از صفر تا صد انتخاب کنید.',
        assignment_changed: 'انتساب عکاس تغییر کرده است. فهرست را دوباره بررسی کنید.',
        invalid_payment: 'مبلغ مثبت، تاریخ معتبر و روش پرداخت را وارد کنید.',
        payment_already_recorded: 'واریزی قبلاً ثبت شده است. صورت‌حساب را بررسی کنید.'
    };
    const status = byId('status');
    const account = byId('account');
    let data;
    let selected;
    let view = '';
    let profileId;
    let editingAssignment;
    let editAccount;
    let paymentAccount;
    let paymentAttempt;
    let page = 1;
    let paymentPage = 1;
    let statementRequest = 0;

    async function api(path = '', method = 'GET', body) {
        let response;
        try {
            response = await fetch(root + path, {
                method,
                cache: 'no-store',
                signal: AbortSignal.timeout(15000),
                headers: body ? { 'Content-Type': 'application/json' } : undefined,
                body: body ? JSON.stringify(body) : undefined
            });
        } catch (error) {
            if (error.name === 'TimeoutError') throw new Error('پاسخ سرور بیش از حد طول کشید. دوباره تلاش کنید.');
            throw new Error('ارتباط برقرار نشد. دوباره تلاش کنید.');
        }
        if (!response.ok) {
            const result = await response.json().catch(() => ({}));
            throw new Error(messages[result.error] || 'عملیات انجام نشد. دوباره تلاش کنید.');
        }
        return response.json();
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

    function directory() {
        const search = digits(byId('search').value.trim()).toLocaleLowerCase('fa');
        const counts = new Map();
        for (const row of data.assignments) counts.set(row.marketer_id, (counts.get(row.marketer_id) ?? 0) + 1);
        const matches = data.marketers.filter(row => [row.name,row.mobile,row.national_id]
            .some(value => value?.toLocaleLowerCase('fa').includes(search)));
        renderRows('directory', matches.map(row => ({ id: row.id, values: [
            row.name, row.mobile, row.national_id, row.address || '—', number.format(counts.get(row.id) ?? 0),
            money(row.total), money(row.paid), money(row.balance),
            actions(action('حساب معین', () => {
                selectMarketer(row.id);
                location.hash = 'statement';
            }), action('عکاس‌ها', () => {
                selectMarketer(row.id);
                assignments();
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
        editAccount = selected;
        byId('assignment-title').textContent = row ? 'تغییر درصد پورسانت' : 'اتصال عکاس';
        const linked = new Set(data.assignments.map(item => item.photographer_id));
        const options = row ? [{ id: row.photographer_id, name: row.name, mobile: row.mobile }]
            : data.photographers.filter(item => !linked.has(item.id));
        form.elements.photographer.replaceChildren(...options.map(item => new Option(
            [item.name || 'عکاس', item.mobile].filter(Boolean).join(' · '), item.id
        )));
        form.elements.photographer.disabled = Boolean(row);
        form.elements.rate.value = row?.rate ?? '';
        showDialog('assignment-dialog');
    }

    function openPayment() {
        paymentAccount = selected;
        const form = byId('payment-form');
        form.reset();
        form.elements.paidOn.value = dateInput.format(new Date());
        if (paymentAttempt?.account === selected) {
            for (const field of ['amount','paidOn','method','reference','note']) {
                form.elements[field].value = paymentAttempt.payload[field];
            }
        }
        showDialog('payment-dialog');
    }

    function assignments() {
        const panel = byId('assignment-panel');
        panel.hidden = !selected;
        if (!selected) return;
        byId('assignment-heading').textContent = 'عکاس‌های متصل به ' + data.marketers.find(row => row.id === selected).name;
        const linked = new Set(data.assignments.map(item => item.photographer_id));
        byId('add-assignment').disabled = !data.photographers.some(item => !linked.has(item.id));
        renderRows('assignments', data.assignments.filter(row => row.marketer_id === selected).map(row => ({ values: [
            row.name || 'عکاس', row.mobile, number.format(row.rate) + '٪',
            actions(action('تغییر درصد', () => openAssignment(row)), action('قطع اتصال', button => disconnect(row, button), 'danger'))
        ] })), 4, 'عکاسی به این بازاریاب متصل نیست.');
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
        const result = await api('/' + selected + '/statement?page=' + page + '&paymentPage=' + paymentPage);
        if (request !== statementRequest) return;
        for (const field of ['total','paid','balance']) byId(field).textContent = money(result[field]);
        renderRows('lines', result.lines.map(line => ({ values: [
            number.format(BigInt(line.number)), line.source === 'manual_invoice' ? 'دستی' : 'سفارش',
            date.format(new Date(line.issued_at)), line.photographer, number.format(line.rate) + '٪',
            money(line.invoice_total), money(line.commission)
        ] })), 7, 'پورسانتی برای این بازاریاب ثبت نشده است.');
        renderRows('payment-rows', result.payments.map(line => ({ values: [
            date.format(new Date(line.paid_on + 'T12:00:00Z')), money(line.amount),
            methods[line.method], line.reference || '—', line.note || '—'
        ] })), 5, 'واریزی ثبت نشده است.');
        pagination('invoice-pager', page, result.count);
        pagination('payment-pager', paymentPage, result.payment_count);
        account.hidden = false;
    }

    function selectMarketer(id) {
        if (selected === id) return;
        selected = id;
        page = paymentPage = 1;
        byId('account-selector').value = id || '';
        directory();
    }

    async function openAccount() {
        const id = selected;
        ++statementRequest;
        account.hidden = true;
        byId('add-payment').disabled = !id;
        if (!id) {
            status.textContent = data.marketers.length ? 'یک بازاریاب را انتخاب کنید.' : 'ابتدا یک بازاریاب اضافه کنید.';
            return;
        }
        status.textContent = 'در حال دریافت اطلاعات…';
        byId('account-title').textContent = 'حساب ' + data.marketers.find(row => row.id === id).name;
        try {
            await statement();
            if (selected === id && view !== 'management') status.textContent = '';
        } catch (error) {
            if (selected === id && view !== 'management') status.textContent = error.message;
        }
    }

    function showView() {
        const requested = location.hash.slice(1);
        view = ['statement','payments'].includes(requested) ? requested : 'management';
        for (const link of byId('marketer-nav').querySelectorAll('a')) {
            if (link.dataset.view === view) link.setAttribute('aria-current','page');
            else link.removeAttribute('aria-current');
        }
        const management = view === 'management';
        byId('management-view').hidden = !management;
        byId('account-toolbar').hidden = management;
        byId('add-payment').hidden = view !== 'payments';
        byId('statement-view').hidden = view !== 'statement';
        byId('payments-view').hidden = view !== 'payments';
        if (management) {
            ++statementRequest;
            account.hidden = true;
            status.textContent = '';
            assignments();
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
            directory();
            byId('workspace').hidden = false;
            byId('new-profile').disabled = false;
            if (!view) showView();
            else if (view === 'management') {
                assignments();
                status.textContent = message;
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

    addEventListener('hashchange', () => { if (data) showView(); });
    byId('account-selector').onchange = event => {
        selectMarketer(event.target.value);
        void openAccount();
    };
    byId('new-profile').onclick = () => openProfile();
    byId('add-assignment').onclick = () => openAssignment();
    byId('add-payment').onclick = openPayment;
    byId('search').oninput = directory;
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

    bindForm('profile-form', fields => api(profileId ? '/' + profileId : '', profileId ? 'PUT' : 'POST',
        { ...fields, name: fields.fullName }), 'مشخصات بازاریاب ذخیره شد.');
    bindForm('assignment-form', fields => api('/assignments/' + (editingAssignment?.photographer_id ?? fields.photographer), 'PUT', {
        marketerId: editAccount, rate: fields.rate, expectedMarketerId: editingAssignment?.marketer_id ?? null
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
})();
