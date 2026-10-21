/**
 * Account administration from the server shell (works with SQLite and MongoDB):
 *   npm run admin:create                    create the owner (or a moderator) – prompts for username + hidden password
 *   npm run admin -- hash                   print a scrypt hash for OWNER_PASSWORD_HASH (the password is never stored)
 *   npm run admin -- unlock <username>      clear a lockout
 *   npm run admin -- reset-2fa <username>   force 2FA re-enrolment at next sign-in
 *   npm run admin -- disable <username>     disable an account and end its sessions
 *   npm run admin -- list
 * The password is typed interactively and never appears in shell history or process arguments.
 */
import readline from 'node:readline';
import { hashPassword, weakPasswordReason } from '../auth/crypto.js';
import { normalizeRole } from '../auth/permissions.js';
import { createUser } from '../auth/routes.js';
import { initStore, store } from '../store/index.js';
function ask(question, hidden = false) {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        if (hidden) {
            const out = rl;
            out._writeToOutput = (s) => {
                if (s.includes(question))
                    process.stdout.write(s);
                else if (s === '\r\n' || s === '\n')
                    process.stdout.write('\n');
                else
                    process.stdout.write('*');
            };
        }
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
}
async function main() {
    await initStore();
    const [cmd = 'create', name] = process.argv.slice(2);
    const find = async () => {
        const u = name ? await store.users.byUsername(name) : null;
        if (!u)
            throw new Error(`No account "${name ?? ''}"`);
        return u;
    };
    switch (cmd) {
        case 'create': {
            const username = await ask('Username (3-40, letters/digits/._-): ');
            if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username))
                throw new Error('Invalid username');
            if (await store.users.byUsername(username))
                throw new Error('Username already exists');
            const password = await ask('Password (min 12 chars): ', true);
            const weak = weakPasswordReason(password, username);
            if (weak)
                throw new Error(weak.en);
            if ((await ask('Repeat password: ', true)) !== password)
                throw new Error('Passwords do not match');
            const hasOwner = (await store.users.list()).some((u) => normalizeRole(u.role) === 'owner');
            const role = hasOwner ? 'mod' : 'owner';
            await createUser({ username, role, password, mustChangePassword: role === 'mod' });
            await store.audit.log('cli', 'admin.user_created', username, { role });
            console.log(`\nCreated ${role} "${username}". Sign in at /mod – you will be asked to set up 2FA with an authenticator app.`);
            break;
        }
        case 'hash': {
            const password = await ask('Password to hash: ', true);
            if (!password)
                throw new Error('Empty password');
            if ((await ask('Repeat: ', true)) !== password)
                throw new Error('Passwords do not match');
            // Colon form: safe in hosting panels / docker-compose that would expand "$..." (both forms are accepted).
            console.log(`\nOWNER_PASSWORD_HASH=${(await hashPassword(password)).replace(/\$/g, ':')}`);
            break;
        }
        case 'unlock': {
            const u = await find();
            await store.users.update(u.id, { failedLogins: 0, lockedUntil: 0 });
            console.log(`Unlocked ${u.username}`);
            break;
        }
        case 'reset-2fa': {
            const u = await find();
            await store.users.update(u.id, { totpEnabled: false, totpSecretEnc: null, totpLastStep: 0 });
            await store.sessions.deleteForUser(u.id);
            console.log(`2FA reset for ${u.username}; they will enrol again at next sign-in.`);
            break;
        }
        case 'disable': {
            const u = await find();
            await store.users.update(u.id, { disabled: true });
            await store.sessions.deleteForUser(u.id);
            console.log(`Disabled ${u.username}`);
            break;
        }
        case 'list':
            for (const u of await store.users.list()) {
                console.log(`${u.username.padEnd(24)} ${u.role.padEnd(6)} 2FA:${u.totpEnabled ? 'on ' : 'off'} ${u.disabled ? 'DISABLED' : ''}`);
            }
            break;
        default:
            throw new Error(`Unknown command ${cmd}`);
    }
    await store.close();
}
main().catch(async (err) => {
    console.error(`Error: ${err.message}`);
    await store.close().catch(() => { });
    process.exit(1);
});
//# sourceMappingURL=admin.js.map