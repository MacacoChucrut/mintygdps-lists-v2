import { readFile } from 'node:fs/promises';

const { SUPABASE_URL, SUPABASE_SECRET } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET) throw new Error('Missing SUPABASE_URL and SUPABASE_SECRET');

async function api(route, method, body, prefer) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${route}`, {
        method,
        headers: {
            apikey: SUPABASE_SECRET,
            'Content-Type': 'application/json',
            ...(prefer && { Prefer: prefer }),
        },
        body: body && JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await res.text());
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

for (const list of ['demonlist', 'pemonlist', 'challengelist', 'unratedlist', 'impossiblelist']) {
    const dir = `_${list}/levels`;
    let paths;
    try {
        paths = await readJson(`${dir}/_list.json`);
    } catch (e) {
        console.error(`Could not read ${dir}/_list.json: ${e.message}`);
        continue;
    }

    for (const [i, path] of paths.entries()) {
        try {
            const l = await readJson(`${dir}/${path}.json`);
            const text = (v) => String(v ?? '');
            const [row] = await api('levels?on_conflict=list,path', 'POST', {
                list,
                path,
                position: i + 1,
                gd_id: Number(l.id) || null,
                name: l.name,
                creators: l.creators ?? [],
                verifier: text(l.verifier),
                verification: text(l.verification),
                showcase: text(l.showcase),
                fps: text(l.fps),
                world_record: text(l.world_record ?? l.worldrecord),
                initial_placement: text(l.initial_placement),
                tags: l.tags ?? [],
            }, 'resolution=merge-duplicates,return=representation');

            await api(`records?level_id=eq.${row.id}`, 'DELETE');
            if (l.records?.length) {
                await api('records', 'POST', l.records.map((r) => ({
                    level_id: row.id,
                    username: r.user,
                    link: r.link ?? '#',
                })));
            }
            console.log(`OK ${list} #${i + 1} ${path}`);
        } catch (e) {
            console.error(`FAILED ${list}/${path}: ${e.message}`);
        }
    }
}