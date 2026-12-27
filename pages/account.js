import { SUPABASE_URL, SUPABASE_KEY } from '../js/supabase-config.js';
import { COUNTRIES } from '../js/countries.js';
import { readSession, saveSession, getToken, endSession } from '../js/session.js';
import { fetchList, fetchPacks, fetchLeaderboard } from '../js/content.js';
import { getThumbnailFromId, getYoutubeIdFromUrl, localize } from '../js/utils.js';

const LISTS = { demonlist: 'Demonlist', pemonlist: 'Pemonlist', challengelist: 'Challenge List',
    unratedlist: 'Unrated List', impossiblelist: 'Impossible List' };
// Same users the leaderboard hides
const HIDDEN = ['None', 'ribbonera', 'Artimae', 'KanyeWestOfficial', 'Dino', 'Vertix', 'Verim',
    'ForbidBasket', 'Cash', 'Cashy', 'vukalex', 'vukalex007'];

export default {
    template: `
    <main class="page-account">
        <div v-if="!token" class="account-login">
            <h2>Account</h2>
            <p v-if="msg" class="account-msg">{{ msg }}</p>
            <label>Email<input v-model="email" type="email"></label>
            <label>Password<input v-model="password" type="password" @keyup.enter="enter('token?grant_type=password')"></label>
            <button class="account-primary" @click="enter('token?grant_type=password')">Login</button>
            <button @click="enter('signup')">Create account</button>
        </div>
        <template v-else>
            <section class="account-side">
                <p v-if="msg" class="account-msg">{{ msg }}</p>
                <div v-if="playerId" class="account-card">
                    <h2><img v-if="country" :src="'https://flagcdn.com/32x24/' + country.toLowerCase() + '.png'" :alt="country">{{ name }}</h2>
                    <p v-if="bio">{{ bio }}</p>
                    <p v-if="youtube.startsWith('https://')"><a :href="youtube" target="_blank">YouTube</a></p>
                    <p v-if="discord">Discord: {{ discord }}</p>
                </div>
                <h3>Edit profile</h3>
                <label>Name<input v-model="name" maxlength="40"></label>
                <label>Country<select v-model="country">
                    <option value="">None</option>
                    <option v-for="c in countries" :value="c.code">{{ c.name }}</option>
                </select></label>
                <label>Bio<input v-model="bio" maxlength="160"></label>
                <label>YouTube link<input v-model="youtube" placeholder="https://www.youtube.com/@you"></label>
                <label>Discord username<input v-model="discord" maxlength="40"></label>
                <button class="account-primary" @click="save">Save profile</button>
                <button @click="logout">Log out</button>
                <div class="account-code">
                    <p>Already on the lists? Don't create a new name: send this account code to an admin on Discord.</p>
                    <code v-if="showCode">{{ userId }}</code>
                    <button @click="showCode = !showCode">{{ showCode ? 'Hide' : 'Show' }} account code</button>
                </div>
            </section>
            <section class="account-main">
                <h2>Stats</h2>
                <p v-if="loadingStats">Loading...</p>
                <p v-else-if="!stats.length">No records or verifications yet.</p>
                <article v-for="s in stats" :key="s.id" class="account-list">
                    <h3>{{ s.title }}</h3>
                    <div class="account-numbers">
                        <p><strong>{{ s.rank ? '#' + s.rank : '-' }}</strong>Rank</p>
                        <p><strong>{{ localize(s.points) }}</strong>Points</p>
                        <p><strong>{{ s.records }}</strong>Records</p>
                        <p><strong>{{ s.verified }}</strong>Verified</p>
                    </div>
                    <p>Hardest: #{{ s.hardest.rank }} - {{ s.hardest.level }}</p>
                    <p>Progress: {{ s.done }} / {{ s.total }}</p>
                    <progress :value="s.done" :max="s.total"></progress>
                </article>
            </section>
        </template>
    </main>`,
    data: () => ({
        token: readSession('userSession')?.access, userId: readSession('userSession')?.userId,
        email: '', password: '', msg: '', playerId: null, name: '', country: '', countries: COUNTRIES,
        showCode: false, bio: '', youtube: '', discord: '', stats: [], loadingStats: false,
    }),
    mounted() { if (this.token) this.load(); },
    methods: {
        localize,
        async loadStats(name) {
            this.loadingStats = true;
            const me = name.toLowerCase();
            const results = await Promise.all(Object.entries(LISTS).map(async ([id, title]) => {
                try {
                    const list = await fetchList(id);
                    const [board] = await fetchLeaderboard(id);
                    const entry = board.find((p) => p.user.toLowerCase() === me);
                    if (!entry) return null;

                    const all = [...entry.completed, ...entry.verified];
                    const paths = new Set(all.map((l) => l.path));
                    const hardest = all.reduce((a, b) => (b.rank < a.rank ? b : a));
                    const video = list[hardest.rank - 1][0].verification || '';
                    const packs = (await fetchPacks(id)).map((p) => ({
                        name: p.name, total: p.levels.length, done: p.levels.filter((l) => paths.has(l)).length,
                    }));

                    return {
                        id, title, hardest, packs,
                        rank: board.filter((p) => !HIDDEN.includes(p.user)).indexOf(entry) + 1,
                        points: entry.total,
                        records: entry.completed.length,
                        verified: entry.verified.length,
                        done: paths.size,
                        total: list.length,
                        thumbnail: getThumbnailFromId(getYoutubeIdFromUrl(video)),
                    };
                } catch (err) {
                    console.warn(`Could not load stats for ${id}`, err);
                    return null;
                }
            }));
            this.stats = results.filter(Boolean);
            this.loadingStats = false;
        },
        async api(path, method = 'GET', body) {
            if (this.token) {
                this.token = await getToken('userSession');
                if (!this.token) {
                    this.logout();
                    this.msg = 'Your session expired. Log in again.';
                    throw new Error(this.msg);
                }
            }
            const res = await fetch(`${SUPABASE_URL}${path}`, {
                method,
                headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=representation',
                    ...(this.token && { Authorization: `Bearer ${this.token}` }) },
                body: body && JSON.stringify(body),
            });
            const data = await res.json().catch(() => null);
            if (res.status === 401) this.logout();
            if (!res.ok) {
                this.msg = data?.code === '23505' ? 'That name is already taken.' : data?.code === '23514' ? 'Check your YouTube link (it must start with https://).' : data?.msg || data?.message || data?.error_description || 'Error';
                throw new Error(this.msg);
            }
            return data;
        },
        async enter(route) {
            this.msg = '';
            const data = await this.api(`/auth/v1/${route}`, 'POST', { email: this.email, password: this.password });
            if (!data.access_token) { this.msg = 'Check your email to confirm your account.'; return; }
            this.token = data.access_token;
            this.userId = data.user.id;
            this.password = '';
            saveSession('userSession', data);
            await this.load();
        },
        async load() {
            const [player] = await this.api(`/rest/v1/players?user_id=eq.${this.userId}&select=id,name,country,bio,youtube,discord`);
            this.playerId = player?.id ?? null;
            this.name = player?.name ?? '';
            this.country = player?.country ?? '';
            this.bio = player?.bio ?? '';
            this.youtube = player?.youtube ?? '';
            this.discord = player?.discord ?? '';
            if (player) this.loadStats(player.name);
        },
        async save() {
            this.msg = '';
            const body = { name: this.name.trim(), country: this.country,
                bio: this.bio.trim(), youtube: this.youtube.trim(), discord: this.discord.trim() };
            if (!body.name) { this.msg = 'Name missing'; return; }
            if (!this.playerId) body.user_id = this.userId;
            const [player] = await this.api(`/rest/v1/players${this.playerId ? `?id=eq.${this.playerId}` : ''}`,
                this.playerId ? 'PATCH' : 'POST', body);
            this.playerId = player.id;
            this.msg = 'Profile saved. Reload the page to see it on the lists.';
            this.loadStats(player.name);
        },
        logout() {
            endSession('userSession');
            this.token = null;
            this.showCode = false;
        },
    },
};
