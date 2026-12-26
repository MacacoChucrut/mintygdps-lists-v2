import { readFile, readdir } from 'node:fs/promises';
const { SUPABASE_URL, SUPABASE_SECRET } = process.env;

for (const list of ['demonlist', 'pemonlist', 'challengelist', 'unratedlist', 'impossiblelist']) {
    const dir = `_${list}/packs`;
    const files = await readdir(dir).catch(() => []);
    for (const file of files.filter((f) => f.endsWith('.json') && f !== '_packs.json')) {
        try {
            const pack = JSON.parse(await readFile(`${dir}/${file}`, 'utf8'));
            const res = await fetch(`${SUPABASE_URL}/rest/v1/packs?on_conflict=list,name`, {
                method: 'POST',
                headers: { apikey: SUPABASE_SECRET, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
                body: JSON.stringify({ list, name: pack.name, levels: pack.levels }),
            });
            if (!res.ok) throw new Error(await res.text());
            console.log(`OK ${list} ${file}`);
        } catch (e) {
            console.error(`FAILED ${list}/${file}: ${e.message}`);
        }
    }
}