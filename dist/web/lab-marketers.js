(() => {
    const apiRoot = '/api/lab/marketers';
    const byId = id => document.getElementById(id);
    const status = byId('status');
    const profile = byId('profile');
    const photographer = byId('photographer');
    const referrer = byId('referrer');
    const account = byId('account');
    const profileForm = byId('marketer');
    const assignForm = byId('assign');
    const number = new Intl.NumberFormat('fa-IR');
    const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });
    const money = value => number.format(BigInt(value)) + ' تومان';
    const errors = {
        not_found: 'این بخش فقط در حساب لابراتوار آزمایشی در دسترس است.',
        duplicate_mobile: 'بازاریابی با این شماره موبایل ثبت شده است.',
        invalid_profile: 'نام و شماره موبایل معتبر وارد کنید.',
        invalid_assignment: 'عکاس و بازاریاب معتبر و درصدی از صفر تا صد انتخاب کنید.'
    };
    let data;
    let page = 1;
    let statementRequest = 0;

    async function api(path = '', method = 'GET', body) {
        const response = await fetch(apiRoot + path, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
        });
        if (!response.ok) {
            const result = await response.json().catch(() => ({}));
            throw new Error(errors[result.error] || 'عملیات انجام نشد. دوباره تلاش کنید.');
        }
        return response.json();
    }

    function options(select, placeholder, rows) {
        const value = select.value;
        select.replaceChildren(new Option(placeholder, ''), ...rows.map(row => new Option(
            row.mobile ? row.name + ' (' + row.mobile + ')' : row.name, row.id
        )));
        if (rows.some(row => row.id === value)) select.value = value;
    }

    function showProfile() {
        const row = data.marketers.find(item => item.id === profile.value);
        profileForm.elements.fullName.value = row?.name ?? '';
        profileForm.elements.mobile.value = row?.mobile ?? '';
        profileForm.elements.notes.value = row?.notes ?? '';
    }

    function showAssignment() {
        const row = data.assignments.find(item => item.photographer_id === photographer.value);
        referrer.value = row?.marketer_id ?? '';
        assignForm.elements.rate.value = row?.rate ?? '';
        updateRateInput();
    }

    function updateRateInput() {
        assignForm.elements.rate.disabled = !referrer.value;
        assignForm.elements.rate.required = Boolean(referrer.value);
    }

    async function refresh() {
        data = await api();
        options(profile, 'ثبت بازاریاب جدید', data.marketers);
        options(referrer, 'بدون بازاریاب', data.marketers);
        options(account, 'انتخاب بازاریاب', data.marketers);
        // Keep existing assignments editable even after a photographer becomes inactive.
        const inactive = data.assignments.filter(row => !data.photographers.some(user => user.id === row.photographer_id))
            .map(row => ({ id: row.photographer_id, name: (row.name || 'عکاس') + ' (غیرفعال)' }));
        options(photographer, 'انتخاب عکاس', [...data.photographers, ...inactive]);
        byId('assignments').replaceChildren(...data.assignments.map(row => {
            const item = document.createElement('li');
            const marketer = data.marketers.find(person => person.id === row.marketer_id);
            item.textContent = (row.name || 'عکاس') + '، ' + marketer?.name + '، ' + number.format(row.rate) + '٪';
            return item;
        }));
        showProfile();
        showAssignment();
        byId('workspace').hidden = false;
    }

    async function showStatement() {
        const request = ++statementRequest;
        byId('lines').replaceChildren();
        byId('pager').hidden = true;
        byId('total').textContent = '';
        if (!account.value) return;
        const result = await api('/' + account.value + '/statement?page=' + page);
        if (request !== statementRequest) return;
        byId('total').textContent = 'جمع پورسانت ' + money(result.total) + ' · ' + number.format(result.count) + ' فاکتور';
        byId('lines').replaceChildren(...result.lines.map(line => {
            const row = document.createElement('tr');
            const values = [number.format(BigInt(line.number)), date.format(new Date(line.issued_at)), line.photographer,
                number.format(line.rate) + '٪', money(line.invoice_total), money(line.commission)];
            for (const value of values) row.insertCell().textContent = value;
            return row;
        }));
        byId('pager').hidden = result.count <= 50;
        byId('page').textContent = number.format(page);
        byId('prev').disabled = page <= 1;
        byId('next').disabled = page * 50 >= result.count;
    }

    async function run(action, button) {
        if (button) button.disabled = true;
        status.textContent = 'در حال دریافت اطلاعات…';
        try { status.textContent = await action() || ''; }
        catch (error) { status.textContent = error.message; }
        finally { if (button) button.disabled = false; }
    }

    profile.addEventListener('change', showProfile);
    photographer.addEventListener('change', showAssignment);
    referrer.addEventListener('change', updateRateInput);
    account.addEventListener('change', () => { page = 1; run(showStatement); });
    byId('prev').addEventListener('click', () => { page--; run(showStatement); });
    byId('next').addEventListener('click', () => { page++; run(showStatement); });

    profileForm.addEventListener('submit', event => {
        event.preventDefault();
        run(async () => {
            const fields = Object.fromEntries(new FormData(profileForm));
            const saved = await api(profile.value ? '/' + profile.value : '', profile.value ? 'PUT' : 'POST',
                { name: fields.fullName, mobile: fields.mobile, notes: fields.notes });
            await refresh();
            profile.value = saved.id;
            showProfile();
            return 'مشخصات بازاریاب ذخیره شد.';
        }, event.submitter);
    });
    assignForm.addEventListener('submit', event => {
        event.preventDefault();
        run(async () => {
            await api('/assignments/' + photographer.value, 'PUT',
                { marketerId: referrer.value || null, rate: assignForm.elements.rate.value });
            await refresh();
            return 'انتساب عکاس ذخیره شد.';
        }, event.submitter);
    });
    run(refresh);
})();
