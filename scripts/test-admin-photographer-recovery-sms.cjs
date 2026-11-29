const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const server = fs.readFileSync('dist/api/server.js', 'utf8');
const start = server.indexOf('    const requestPasswordReset =');
const end = server.indexOf("    if (req.method === 'POST' && url.pathname === '/api/auth/password-reset/verify')", start);
assert.ok(start >= 0 && end > start);
const targetId = 'deadbeef-0000-0000-0000-000000000001';
const challengeId = 'deadbeef-0000-0000-0000-000000000002';
const mobile = '09120000000';

async function run({
    admin = true, target = true, userId = targetId, count = 0, failSms = false, selfService = false, contentType = "application/json",
} = {}) {
    const queries = [], messages = [], audits = [];
    const route = vm.runInNewContext('(async () => {' + server.slice(start, end) + '})()', {
        req: {method: 'POST', headers: {'content-type':contentType}},
        url: {pathname: selfService ? '/api/auth/password-reset/request' : '/api/admin/photographers/' + targetId + '/password-reset-sms'},
        res: {},
        a: admin ? {userId: 'admin-id', platformRole: 'platform_admin'} : null,
        requireRole: (actor, role) => actor?.platformRole === role,
        bodyJson: async () => {
            assert.ok(selfService, 'The admin route ignores any supplied recipient.');
            return {portal: 'photographer', mobile};
        },
        normalizeMobile: value => value,
        resolvedSMSSettings: async () => ({configured: true, provider: 'mock'}),
        requestIpHash: () => 'ip-hash',
        crypto: {randomUUID: () => challengeId, randomInt: () => 654321},
        pool: {
            query: async (sql, params) => {
                queries.push(sql);
                if (!sql.includes('JOIN photographer_profiles')) return {};
                assert.equal(params[0], targetId);
                return {rowCount: Number(target), rows: target ? [{id: targetId, mobile}] : []};
            },
            connect: async () => ({
                query: async (sql, params) => {
                    queries.push(sql);
                    if (sql.includes('count(*)')) return {rows: [{count}]};
                    if (sql.includes('INSERT INTO password_reset_challenges')) {
                        assert.equal(params[2], mobile);
                        assert.equal(params[5], 'hash-of-code');
                    }
                    return {};
                },
                release() {},
            }),
        },
        resolvePasswordResetUser: async (portal, recipient) => {
            assert.equal(portal, 'photographer');
            assert.equal(recipient, mobile);
            return {id: userId};
        },
        otpCodeHash: (id, code) => {
            assert.equal(id, challengeId);
            assert.equal(code, '654321');
            return 'hash-of-code';
        },
        PUBLIC_APP_URL: 'https://photobridge.example',
        withWebOtpHint: (message, code) => message + '\n@photobridge.example #' + code,
        sendSms: async sms => {
            messages.push(sms);
            if (failSms) throw Error('mock provider error');
        },
        audit: async (...values) => { audits.push(values); },
        console: {error() {}},
        sendJson: (_, status, data) => ({status, data}),
    });
    return {response: await route, queries, messages, audits};
}

test('admin sends the code and recovery link to the stored number without receiving the challenge', async () => {
    const {response, messages, audits} = await run();
    assert.equal(response.status, 200);
    assert.deepEqual(Object.keys(response.data), ['ok']);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].mobile, mobile);
    assert.match(messages[0].message, /654321/);
    assert.ok(messages[0].message.includes('/photographer/login#reset=' + challengeId));
    assert.equal(audits[0][0], 'admin-id');
    assert.equal(audits[0][4], targetId);
});

test('rejects unauthorized, missing, mismatched, and rate-limited requests', async () => {
    for (const [options, status] of [[{admin:false}, 403], [{contentType:'text/plain'}, 415], [{target:false}, 404], [{userId:'different-id'}, 409], [{count:3}, 429]]) {
        const {response, queries, messages} = await run(options);
        assert.equal(response.status, status);
        assert.equal(messages.length, 0);
        assert.ok(queries.every(sql => !sql.includes('INSERT INTO password_reset_challenges')));
        if (!options.admin && 'admin' in options) assert.equal(queries.length, 0);
    }
});

test('marks provider failures and preserves the self-service response', async () => {
    const failed = await run({failSms:true});
    assert.equal(failed.response.status, 502);
    assert.ok(failed.queries.some(sql => sql.includes("SET status='failed'")));
    const selfService = await run({admin:false, selfService:true});
    assert.equal(selfService.response.data.challengeId, challengeId);
    assert.doesNotMatch(selfService.messages[0].message, /#reset=/);
});
