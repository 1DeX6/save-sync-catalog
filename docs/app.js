"use strict";
const el = (s) => document.querySelector(s);
function read(key, fallback) { try {
    return JSON.parse(localStorage.getItem('ssc.' + key) ?? 'null') ?? fallback;
}
catch {
    return fallback;
} }
let ru = read('ru', !navigator.language.startsWith('en')), dark = read('dark', true), grid = read('grid', true);
const t = (a, b) => ru ? a : b;
const h = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", "&#39;");
const icon = (n) => `<svg class="icon" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const btn = (a, n, title, cls = '') => `<button type="button" class="square ${cls}" data-a="${a}" title="${h(title)}" aria-label="${h(title)}">${icon(n)}</button>`;
let toastTimer = 0;
function say(msg) { let e = el('#toast'); e.textContent = msg; e.hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => e.hidden = true, 5500); }
const fail = (s) => { throw Error(s); };
const errorText = (e) => e instanceof TypeError ? t('Сервис недоступен. Проверьте соединение и ссылку.', 'Service unavailable. Check your connection and link.') : String(e.message || e);
const norm = (s) => s.normalize('NFC').toLowerCase();
function path(s) {
    const p = s.trim().replaceAll('\\', '/').replace(/^(\.\/)+/, '');
    if (!p || /^[a-z]+:|^\/|[\x00-\x1f]/i.test(p) || p.split('/').some(v => !v || v === '..' || v === '.'))
        return '';
    return p;
}
const folder = (s) => s.slice(0, s.lastIndexOf('/') + 1);
const leaf = (s) => s.split('/').pop();
const enc = (s) => s.split('/').map(encodeURIComponent).join('/');
const isIA = (url) => /(^|\.)archive\.org$/.test(new URL(url).hostname);
const isYD = (url) => /^(disk(\.360)?\.yandex\.(ru|com|by|kz|com\.tr)|yadi\.sk)$/.test(new URL(url).hostname);
const isMega = (url) => /^https:\/\/(?:www\.)?mega\.nz\//i.test(url);
// Read public MEGA file links. Only the handle goes to the API.
async function megaZip(u, signal) {
    const handle = /^\/file\/([\w-]{8})\/?$/.exec(u.pathname)?.[1];
    if (!handle || !/^#[\w-]{43}$/.test(u.hash) || !crypto.subtle)
        throw Error(t('Нужна полная ссылка MEGA на ZIP с ключом после #', 'Use a full MEGA ZIP file link with its key after #'));
    const raw = Uint8Array.from(atob(u.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', raw.slice(0, 16).map((b, i) => b ^ raw[i + 16]), 'AES-CTR', false, ['decrypt']);
    const problem = () => Error(t('MEGA не выдала файл. Проверьте ссылку и лимит передачи или откройте ZIP с устройства.', 'MEGA unavailable. Check the link and transfer quota or open a local ZIP.'));
    function connectionError(api, status) {
        const msg = api ? t('Не удалось получить сведения о файле от MEGA.', 'Could not get file information from MEGA.') :
            t('Не удалось прочитать часть ZIP с сервера MEGA.', 'Could not read part of the ZIP from MEGA.');
        const Hint = !status || transient(status) ? MegaConnectionError : OpenHint;
        return new Hint(t('Не удалось открыть сборник MEGA', 'Could not open MEGA collection'), msg + (status ? ' (HTTP ' + status + ')' : ''), t('Повторите попытку позже или скачайте архив с MEGA и откройте его с устройства.', 'Try again later or download the ZIP from MEGA and open it from your device.'));
    }
    let size = 0, endpoint = '';
    async function refresh(sig) {
        const reply = await fetchSource('https://g.api.mega.co.nz/cs?id=' + Date.now(), sig, {
            method: 'POST', body: JSON.stringify([{ a: 'g', g: 1, ssl: 2, p: handle }])
        }).then(async (res) => {
            if (!res.ok)
                throw connectionError(true, res.status);
            return res.json();
        }).catch(e => {
            sig.throwIfAborted();
            if (e instanceof TypeError || e instanceof SyntaxError || e instanceof SourceFailure && !e.status)
                throw connectionError(true);
            throw e;
        });
        const item = Array.isArray(reply) ? reply[0] : reply;
        if (typeof item?.g !== 'string')
            throw problem();
        if (!item?.g || !Number.isSafeInteger(item.s) || item.s < 22 || size && size !== item.s)
            throw problem();
        if (!/^https:\/\//i.test(item.g))
            throw problem();
        const url = new URL(item.g);
        if (url.protocol !== 'https:' || !/(^|\.)mega\.(co\.nz|nz|io)$/.test(url.hostname) || url.username || url.password)
            throw problem();
        size = item.s;
        endpoint = url.href;
    }
    await refresh(signal);
    // Share adjacent ZIP reads across the visible cards, with a bounded page cache.
    const block = 512 * 1024, cache = new Map();
    async function page(start, sig) {
        const end = Math.min(start + block, size);
        async function read(retry) {
            const current = endpoint;
            try {
                const origin = new URL(current).origin;
                const pause = blockedUntil.get(origin);
                if (pause && pause.end > Date.now())
                    throw networkError(pause.status, pause.end);
                const r = await fetch(current + '/' + start + '-' + (end - 1), { signal: sig, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' });
                if (r.status === 509)
                    throw problem();
                if (r.status === 429 || !r.ok && r.headers.has('Retry-After')) {
                    const end = retryTime(r) || Date.now() + 30000;
                    blockedUntil.set(origin, { status: r.status, end });
                    throw networkError(r.status, end);
                }
                if (r.ok) {
                    const data = await (await boundedData(r, end - start)).arrayBuffer();
                    if (data.byteLength === end - start)
                        return data;
                    if (!retry)
                        throw connectionError(false);
                }
                else {
                    if (!retry || ![403, 410].includes(r.status) && !transient(r.status) || r.headers.has('Retry-After'))
                        throw connectionError(false, r.status);
                    await r.body?.cancel();
                }
            }
            catch (e) {
                sig.throwIfAborted();
                if (!(e instanceof TypeError))
                    throw e;
                if (!retry)
                    throw connectionError(false);
            }
            // A storage URL may expire or fail before the browser exposes an HTTP status.
            sig.throwIfAborted();
            if (endpoint === current)
                await refresh(sig);
            return read(false);
        }
        const bytes = await read(true);
        const counter = new Uint8Array(16);
        counter.set(raw.slice(16, 24));
        new DataView(counter.buffer).setBigUint64(8, BigInt(start / 16));
        return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CTR', counter, length: 64 }, key, bytes));
    }
    return new RemoteZip(size, undefined, undefined, (pos, length, sig) => new ReadableStream({
        async pull(ctl) {
            sig.throwIfAborted();
            const start = Math.floor(pos / block) * block;
            let data = cache.get(start);
            if (!data) {
                data = page(start, sig);
                cache.set(start, data);
                if (cache.size > 32)
                    cache.delete(cache.keys().next().value);
            }
            let bytes;
            try {
                bytes = await data;
            }
            catch (e) {
                if (cache.get(start) === data)
                    cache.delete(start);
                throw e;
            }
            sig.throwIfAborted();
            const n = Math.min(length, bytes.length - (pos - start));
            ctl.enqueue(bytes.slice(pos - start, pos - start + n));
            length -= n;
            pos += n;
            if (!length)
                ctl.close();
        }
    }));
}
function githubArchive(url) {
    const m = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/archive\/(refs\/(?:tags|heads)\/.+?)\.zip(?:[?#].*)?$/i.exec(url);
    if (!m)
        return;
    const ref = decodeURIComponent(m[2]);
    if (path(ref) !== ref || !path(m[1]))
        return;
    return m[1] + '/' + enc(ref);
}
const source = (url) => githubArchive(url) ? 'GitHub' : isMega(url) ? 'MEGA' : isIA(url) ? 'Internet Archive' : isYD(url) ? t('Яндекс Диск', 'Yandex Disk') : t('Прямая ссылка', 'Direct link');
const descriptionLimit = 1000;
function cleanDescription(value) {
    return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, descriptionLimit) : '';
}
function descriptionFields(value) {
    return { description: cleanDescription(value.description), showDescription: value.showDescription !== false };
}
function publicDescription(value) {
    return value.showDescription === false ? '' : cleanDescription(value.description);
}
function shareDescription(value) {
    const description = publicDescription(value);
    return description ? { description, showDescription: true } : {};
}
function descriptionEditor(value = {}) {
    return `<details class="description-editor"><summary>${t('Описание', 'Description')}${icon('chevron-right')}</summary>
 <div class="description-fields"><textarea id="description-input" class="full" rows="2" maxlength="${descriptionLimit}" aria-label="${t('Описание (необязательно)', 'Description (optional)')}" placeholder="${t('Описание (необязательно)', 'Description (optional)')}">${h(cleanDescription(value.description))}</textarea>
 <label class="description-toggle" for="show-description">${t('Показывать описание на странице', 'Show description on the page')}<input type="checkbox" role="switch" id="show-description" ${value.showDescription !== false ? 'checked' : ''}></label></div></details>`;
}
function readDescriptionEditor() {
    return { description: cleanDescription(el('#description-input').value), showDescription: el('#show-description').checked };
}
function descriptionLine(value) {
    const description = publicDescription(value);
    return `<p class="collection-description" ${description ? '' : 'hidden'}>${h(description)}</p>`;
}
function updateDescriptionLine(value) {
    const line = el('.collection-description');
    if (line) {
        line.textContent = publicDescription(value);
        line.hidden = !line.textContent;
    }
}
// Older bookmarks included removed paths in the total. Convert once per stored record.
function normalizeCounts(book) {
    if (book.removed !== undefined) {
        book.changes = Math.max(0, book.changes - book.removed);
        if (!book.changes)
            book.revision = '';
        delete book.removed;
    }
    return book;
}
let saved = read('saved', []).map(normalizeCounts), controller = new AbortController();
function fresh() { controller.abort(); controller = new AbortController(); return controller.signal; }
// Only replay read requests, never a writer or an already delivered stream.
class SourceFailure extends Error {
    constructor(message, status = 0, until = 0) {
        super(message);
        this.status = status;
        this.until = until;
    }
}
const transient = (status) => [408, 429, 500, 502, 503, 504].includes(status);
const blockedUntil = new Map();
function retryTime(res) {
    const value = res.headers.get('Retry-After')?.trim();
    if (value) {
        const at = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
        if (Number.isFinite(at))
            return at;
    }
    if (res.headers.get('X-RateLimit-Remaining') === '0') {
        const at = Number(res.headers.get('X-RateLimit-Reset')) * 1000;
        if (Number.isFinite(at))
            return at;
    }
    return 0;
}
function networkError(status = 0, until = 0) {
    const delay = until > Date.now() ? t(' Повторите через ', ' Retry in ') + Math.ceil((until - Date.now()) / 1000) + t(' с.', ' s.') : '';
    const msg = status === 429 || until > Date.now() ? t('Сервис просит подождать.', 'The service asks you to wait.') :
        status === 404 || status === 410 ? t('Файл или папка не найдены.', 'File or folder not found.') :
            status === 401 || status === 403 ? t('Доступ к файлу запрещён.', 'Access denied.') :
                status === 408 || status === 504 ? t('Время ожидания ответа истекло.', 'Request timed out.') :
                    status ? t('Сервис вернул ошибку.', 'The service returned an error.') :
                        t('Нет ответа от сервера. Проверьте соединение и доступ к ссылке в браузере.', 'No response. Check your connection and browser access to the link.');
    return new SourceFailure((status ? 'HTTP ' + status + ' · ' : '') + msg + delay, status, until);
}
function retryDelay(ms, signal) {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
        function stop() { clearTimeout(timer); reject(signal.reason); }
        signal.addEventListener('abort', stop, { once: true });
    });
}
async function fetchSource(url, signal, options = {}, renew) {
    for (let attempt = 0;; attempt++) {
        signal.throwIfAborted();
        const origin = new URL(url).origin;
        const pause = blockedUntil.get(origin);
        if (pause && pause.end > Date.now())
            throw networkError(pause.status, pause.end);
        blockedUntil.delete(origin);
        let res;
        try {
            res = await fetch(url, { ...options, signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        }
        catch (e) {
            signal.throwIfAborted();
            if (!(e instanceof TypeError))
                throw e;
            if (attempt >= 2)
                throw networkError();
            await retryDelay(attempt ? 1200 : 450, signal);
            if (renew) {
                url = await renew(url);
                renew = undefined;
            }
            continue;
        }
        if (res.ok)
            return res;
        const until = retryTime(res);
        const limited = res.status === 429 || res.status === 403 && until > Date.now();
        if (limited || res.status === 503 && until > Date.now()) {
            const end = Math.max(until, Date.now() + (limited && !until ? 30000 : 0));
            if (end > (blockedUntil.get(origin)?.end || 0))
                blockedUntil.set(origin, { status: res.status, end });
        }
        if (renew && attempt < 2 && !until && [401, 403, 410].includes(res.status)) {
            await res.body?.cancel();
            signal.throwIfAborted();
            url = await renew(url);
            renew = undefined;
            continue;
        }
        if (!transient(res.status) && !limited)
            return res;
        await res.body?.cancel();
        const wait = Math.max(attempt ? 1200 : 450, until - Date.now(), (blockedUntil.get(origin)?.end || 0) - Date.now());
        if (attempt >= 2 || wait > 5000 || limited && attempt)
            throw networkError(res.status, Math.max(until, blockedUntil.get(origin)?.end || 0));
        await retryDelay(wait, signal);
    }
}
async function request(url, signal, renew) {
    const res = await fetchSource(url, signal, {}, renew);
    if (!res.ok)
        throw networkError(res.status, retryTime(res));
    return res;
}
// Only complete, buffered responses can be read again after a broken body.
async function buffered(run, signal) {
    try {
        return await run();
    }
    catch (e) {
        signal.throwIfAborted();
        if (!(e instanceof TypeError))
            throw e;
        await retryDelay(500, signal);
        try {
            return await run();
        }
        catch (last) {
            signal.throwIfAborted();
            if (last instanceof TypeError)
                throw networkError();
            throw last;
        }
    }
}
async function textFile(url, signal, max = 64 * 1024 * 1024, renew) {
    return buffered(async () => {
        const r = await request(url, signal, renew);
        if (Number(r.headers.get('content-length')) > max) {
            await r.body?.cancel();
            fail(t('Слишком большой файл', 'File too large'));
        }
        const buf = await r.arrayBuffer();
        if (buf.byteLength > max)
            fail(t('Слишком большой файл', 'File too large'));
        return new TextDecoder().decode(buf);
    }, signal);
}
const api = 'https://cloud-api.yandex.net/v1/disk/public/resources';
const MiB = 1048576;
const zipBad = () => fail(t('Повреждённый или неподдерживаемый ZIP', 'Invalid or unsupported ZIP'));
const zipRange = () => fail(t('Хостинг не разрешает читать ZIP по частям (CORS / HTTP Range).', 'The host does not allow ZIP range requests (CORS / HTTP Range).'));
const zipSize = () => fail(t('Не удалось определить размер ZIP. Хостинг должен отдавать Content-Length или открывать Content-Range.', 'ZIP size unavailable. The host must provide Content-Length or expose Content-Range.'));
const dv = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const u16 = (v, i) => v.getUint16(i, true);
const u32 = (v, i) => v.getUint32(i, true);
function u64(v, i) {
    const n = Number(v.getBigUint64(i, true));
    if (!Number.isSafeInteger(n))
        zipBad();
    return n;
}
const zipCrc = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let b = 0; b < 8; b++)
        i = (i >>> 1) ^ ((i & 1) ? 0xedb88320 : 0);
    return i >>> 0;
});
function zipMime(name) {
    const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime', pdf: 'application/pdf', txt: 'text/plain' };
    return types[name.split('.').at(-1)?.toLowerCase() || ''] || 'application/octet-stream';
}
async function zipFetch(url, signal, options = {}, renew) {
    const res = await fetchSource(url, signal, options, renew);
    if (!res.ok && res.status !== 416)
        throw networkError(res.status);
    return res;
}
function totalOf(response) {
    const size = Number(response.headers.get('Content-Range')?.match(/^bytes \d+-\d+\/(\d+)$/i)?.[1]);
    return Number.isSafeInteger(size) && size > 0 ? size : 0;
}
async function directSize(url, signal) {
    try {
        const head = await zipFetch(url, signal, { method: 'HEAD' });
        const size = Number(head.headers.get('Content-Length'));
        if (head.ok && Number.isSafeInteger(size) && size > 0)
            return size;
    }
    catch (e) {
        signal.throwIfAborted();
        if (e instanceof SourceFailure && e.status && ![405, 501].includes(e.status))
            throw e;
    }
    const r = await zipFetch(url, signal, { headers: { Range: 'bytes=0-0' } });
    await r.body?.cancel();
    if (r.status !== 206)
        zipRange();
    return totalOf(r) || zipSize();
}
// Read only the ZIP index and requested members; never fall back to a full GET.
// Exact paths win. A folded key is usable only if it identifies one file.
function addPath(index, key, value) {
    index.set(key, index.has(key) ? null : value);
}
function pathIndex(items) {
    const index = new Map();
    for (const item of items)
        addPath(index, norm(item.path), item);
    return index;
}
// Per-tab metadata only. Never retain signed URLs, responses or game content.
function indexCache() {
    const entries = new Map();
    let count = 0;
    return {
        get(key) { const value = entries.get(key); return value && new Map(value); },
        put(key, files) {
            if (!key || !files.size || files.size > 30000)
                return;
            count += files.size - (entries.get(key)?.size || 0);
            entries.set(key, new Map(files));
            while (count > 30000 || entries.size > 64) {
                const first = entries.keys().next().value;
                count -= entries.get(first).size;
                entries.delete(first);
            }
        },
        clear() { entries.clear(); count = 0; }
    };
}
const iaIndexes = indexCache(), ydIndexes = indexCache();
function indexKey(source, name, item) {
    return item?.md5 && /^[a-f0-9]{32}$/i.test(item.md5) ? JSON.stringify([source, name, item.md5, item.size]) : '';
}
class RemoteZip {
    constructor(size, endpoint, localFile, range) {
        this.size = size;
        this.endpoint = endpoint;
        this.localFile = localFile;
        this.range = range;
        this.renewable = false;
        this.entries = new Map();
        this.normalized = new Map();
    }
    async span(offset, length, signal) {
        if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 1 || length > this.size - offset)
            zipBad();
        signal.throwIfAborted();
        if (this.range)
            return this.range(offset, length, signal);
        if (this.localFile)
            return this.localFile.slice(offset, offset + length).stream();
        const finish = offset + length - 1;
        const r = await zipFetch(await this.endpoint(signal), signal, { headers: { Range: 'bytes=' + offset + '-' + finish } }, this.renewable ? old => this.endpoint(signal, old) : undefined);
        const cr = r.headers.get('Content-Range'), len = r.headers.get('Content-Length');
        if (r.status !== 206) {
            await r.body?.cancel();
            return zipRange();
        }
        if (!r.body || (cr !== null && cr !== `bytes ${offset}-${finish}/${this.size}`) || (len !== null && Number(len) !== length)) {
            await r.body?.cancel();
            return zipBad();
        }
        let count = 0;
        return r.body.pipeThrough(new TransformStream({
            transform(chunk, ctl) { signal.throwIfAborted(); count += chunk.byteLength; if (count > length)
                zipBad(); ctl.enqueue(chunk); },
            flush() { if (count !== length)
                zipBad(); }
        }));
    }
    async bytes(start, length, signal) {
        const stream = await this.span(start, length, signal);
        // Reading the custom stream directly preserves the MEGA error instead of a generic TypeError.
        if (this.range) {
            const reader = stream.getReader(), out = new Uint8Array(length);
            let pos = 0;
            try {
                for (;;) {
                    const { value, done } = await reader.read();
                    signal.throwIfAborted();
                    if (done)
                        break;
                    if (value.length > length - pos)
                        zipBad();
                    out.set(value, pos);
                    pos += value.length;
                }
                if (pos !== length)
                    zipBad();
                return out;
            }
            finally {
                reader.releaseLock();
            }
        }
        let initial = stream;
        const bytes = await buffered(async () => {
            const body = initial ?? await this.span(start, length, signal);
            initial = undefined;
            return new Uint8Array(await new Response(body).arrayBuffer());
        }, signal);
        signal.throwIfAborted();
        return bytes;
    }
    async index(signal, key = '') {
        signal.throwIfAborted();
        const prior = ydIndexes.get(key);
        if (prior) {
            this.entries = prior;
            for (const [p, item] of prior)
                addPath(this.normalized, norm(p), item);
            return;
        }
        await this.readIndex(signal);
        ydIndexes.put(key, this.entries);
    }
    async readIndex(signal) {
        if (this.size < 22)
            zipBad();
        // Common ZIPs have no lengthy comment. Probe a small tail before requesting the full EOCD window.
        let length = Math.min(this.size, 4096), start = this.size - length, tail = dv(await this.bytes(start, length, signal));
        const endRecord = (v) => {
            for (let p = v.byteLength - 22; p >= 0; p--)
                if (u32(v, p) === 0x06054b50 && p + 22 + u16(v, p + 20) === v.byteLength)
                    return p;
            return -1;
        };
        let end = endRecord(tail);
        if (end < 0 && length < this.size) {
            length = Math.min(this.size, 65557);
            start = this.size - length;
            tail = dv(await this.bytes(start, length, signal));
            end = endRecord(tail);
        }
        if (end < 0 || u16(tail, end + 4) || u16(tail, end + 6) || u16(tail, end + 8) !== u16(tail, end + 10))
            zipBad();
        let count = u16(tail, end + 10), bytes = u32(tail, end + 12), offset = u32(tail, end + 16), boundary = start + end;
        if (count === 65535 || bytes === 0xffffffff || offset === 0xffffffff) {
            const locate = dv(await this.bytes(boundary - 20, 20, signal));
            if (u32(locate, 0) !== 0x07064b50 || u32(locate, 4) !== 0 || u32(locate, 16) !== 1)
                zipBad();
            boundary = u64(locate, 8);
            const z = dv(await this.bytes(boundary, 56, signal));
            if (u32(z, 0) !== 0x06064b50 || u64(z, 4) < 44 || u32(z, 16) || u32(z, 20) || u64(z, 24) !== u64(z, 32))
                zipBad();
            count = u64(z, 32);
            bytes = u64(z, 40);
            offset = u64(z, 48);
        }
        if (!count && !bytes)
            return;
        if (!count || count > 250000 || bytes > 32 * MiB || bytes < count * 46 || offset > boundary - bytes)
            zipBad();
        const cd = offset >= start && offset + bytes <= this.size
            ? new DataView(tail.buffer, tail.byteOffset + offset - start, bytes)
            : dv(await this.bytes(offset, bytes, signal));
        for (let i = 0, pos = 0; i < count; i++) {
            if (pos + 46 > bytes || u32(cd, pos) !== 0x02014b50)
                zipBad();
            const nameBytes = u16(cd, pos + 28), extra = u16(cd, pos + 30), comment = u16(cd, pos + 32), next = pos + 46 + nameBytes + extra + comment;
            if (next > bytes || u16(cd, pos + 34))
                zipBad();
            const flags = u16(cd, pos + 8), method = u16(cd, pos + 10);
            const rawName = new Uint8Array(cd.buffer, cd.byteOffset + pos + 46, nameBytes);
            const original = new TextDecoder('utf-8').decode(rawName);
            const p = original.includes('�') ? '' : path(original);
            let size = u32(cd, pos + 24), packed = u32(cd, pos + 20), local = u32(cd, pos + 42);
            if (size === 0xffffffff || packed === 0xffffffff || local === 0xffffffff) {
                let x = pos + 46 + nameBytes, found = false;
                const limit = x + extra;
                while (x + 4 <= limit) {
                    const key = u16(cd, x), n = u16(cd, x + 2), stop = x + 4 + n;
                    x += 4;
                    if (stop > limit)
                        zipBad();
                    if (key === 1) {
                        const large = () => { if (x + 8 > stop)
                            zipBad(); const val = u64(cd, x); x += 8; return val; };
                        if (size === 0xffffffff)
                            size = large();
                        if (packed === 0xffffffff)
                            packed = large();
                        if (local === 0xffffffff)
                            local = large();
                        found = true;
                        break;
                    }
                    x = stop;
                }
                if (!found)
                    zipBad();
            }
            if (p && !original.endsWith('/')) {
                if (this.entries.has(p) || local >= offset || packed > offset - local)
                    zipBad();
                const member = { name: leaf(p), path: p, type: 'file', size, packed, offset: local, method, flags, crc: u32(cd, pos + 16) };
                this.entries.set(p, member);
                const key = norm(p);
                addPath(this.normalized, key, member);
            }
            pos = next;
        }
    }
    lookup(p) { return this.entries.get(p) ?? this.normalized.get(norm(p)) ?? undefined; }
    async response(p, signal, max = Number.MAX_SAFE_INTEGER) {
        const item = this.lookup(p);
        if (!item)
            throw Error(t('Не найден файл: ', 'Missing file: ') + p);
        if (item.size > max)
            fail(t('Слишком большой файл: ', 'File too large: ') + p);
        if ((item.flags & 1) || !(item.method === 0 || item.method === 8))
            fail(t('Файл в ZIP зашифрован или сжат неподдерживаемым способом: ', 'Encrypted or unsupported ZIP member: ') + p);
        const local = dv(await this.bytes(item.offset, 30, signal));
        if (u32(local, 0) !== 0x04034b50 || u16(local, 8) !== item.method || (u16(local, 6) & 1))
            zipBad();
        const start = item.offset + 30 + u16(local, 26) + u16(local, 28);
        let stream = item.packed ? await this.span(start, item.packed, signal) : new Blob().stream();
        if (item.method === 8) {
            const inflate = new DecompressionStream('deflate-raw');
            stream = stream.pipeThrough({ readable: inflate.readable, writable: inflate.writable });
        }
        let length = 0, crc = 0xffffffff;
        stream = stream.pipeThrough(new TransformStream({
            transform(chunk, ctl) {
                signal.throwIfAborted();
                length += chunk.byteLength;
                if (length > item.size)
                    zipBad();
                for (const b of chunk)
                    crc = (crc >>> 8) ^ zipCrc[(crc ^ b) & 255];
                ctl.enqueue(chunk);
            },
            flush() { if (length !== item.size || ((crc ^ 0xffffffff) >>> 0) !== item.crc)
                zipBad(); }
        }));
        return new Response(stream, { headers: { 'Content-Length': String(item.size), 'Content-Type': zipMime(item.name) } });
    }
}
class ArchiveLoginRequired extends Error {
    constructor(item) {
        super(t('Internet Archive требует входа. Каталог открывает только общедоступные файлы.', 'Internet Archive requires sign-in. The catalog can only open public files.'));
        this.item = item;
    }
}
const discKey = (p) => norm(p).replace(/ +/g, ' ').replace(/ +(?=\.[^./]+$)/, '');
function zipName(url) {
    const name = leaf(new URL(url).pathname) || 'ZIP';
    try {
        return decodeURIComponent(name);
    }
    catch {
        return name;
    }
}
class LocalFolder {
    constructor(name) {
        this.name = name;
        this.entries = new Map();
        this.folded = new Map();
        this.size = 0;
        this.lastModified = 0;
    }
    add(p, file) {
        if (path(p) !== p || !p.startsWith(this.name + '/') || this.entries.has(p))
            fail(t('Некорректный путь: ', 'Invalid path: ') + p);
        const item = { type: 'file', path: p, name: file.name, file, size: file.size };
        this.entries.set(p, item);
        addPath(this.folded, norm(p), item);
        this.size += file.size;
        this.lastModified = Math.max(this.lastModified, file.lastModified);
    }
    lookup(p) { return this.entries.get(p) ?? this.folded.get(norm(p)) ?? undefined; }
    async response(p, signal, max = Number.MAX_SAFE_INTEGER) {
        signal.throwIfAborted();
        const item = this.lookup(p);
        if (!item)
            throw Error(t('Не найден файл: ', 'Missing file: ') + p);
        if (item.size > max)
            fail(t('Слишком большой файл: ', 'File too large: ') + p);
        return new Response(item.file, { headers: { 'Content-Length': String(item.size), 'Content-Type': zipMime(item.name) } });
    }
}
function selectedFolder(files) {
    const root = files[0]?.webkitRelativePath.split('/')[0];
    if (!root)
        throw Error(t('Выберите непустую папку с играми', 'Choose a non-empty game folder'));
    const source = new LocalFolder(root);
    for (const file of files)
        source.add(file.webkitRelativePath, file);
    return source;
}
async function droppedFolder(root, signal) {
    const source = new LocalFolder(root.name);
    const queue = [root];
    for (const dir of queue) {
        const reader = dir.createReader();
        for (;;) {
            signal.throwIfAborted();
            const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
            if (!batch.length)
                break;
            for (let i = 0; i < batch.length; i += 16) {
                signal.throwIfAborted();
                await Promise.all(batch.slice(i, i + 16).map(async (entry) => {
                    if (entry.isDirectory)
                        queue.push(entry);
                    else if (entry.isFile) {
                        const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
                        source.add(entry.fullPath.slice(1), file);
                    }
                }));
            }
        }
    }
    return source;
}
class Source {
    get incomplete() { return !!(this.unavailable.size || this.conflicts.size); }
    warning() {
        const notes = [];
        if (this.unavailable.size) {
            const names = [...this.unavailable].slice(0, 2).map(leaf).join(', ');
            notes.push(t('Не удалось проверить', 'Could not check') + ' ' + names + (this.unavailable.size > 2 ? '…' : '.'));
        }
        if (this.conflicts.size)
            notes.push(t('Неоднозначные пути', 'Ambiguous paths') + ' (' + this.conflicts.size + ').');
        return notes.join(' ');
    }
    requireComplete() { if (this.incomplete)
        fail(this.warning()); }
    match(p, record = false) {
        const exact = this.files.get(p);
        if (exact)
            return exact;
        if (this.conflicts.has(p))
            return;
        if (!this.folded || this.indexedFiles !== this.files || this.indexedCount !== this.files.size) {
            this.folded = pathIndex(this.files.values());
            this.indexedFiles = this.files;
            this.indexedCount = this.files.size;
        }
        const item = this.folded.get(norm(p));
        if (record && item === null)
            this.conflicts.add(p);
        return item ?? undefined;
    }
    githubChoices() {
        const lists = fileLists([...this.files.keys()]);
        return lists.map(xml => ({ url: this.url, xml, zip: '', remoteZip: true }));
    }
    async loadGitHub() {
        const target = this.github;
        const split = target.indexOf('/refs/');
        const data = await buffered(async () => {
            const res = await fetchSource('https://api.github.com/repos/' + target.slice(0, split) + '/git/trees/' + target.slice(split + 1) + '?recursive=1', this.signal);
            if (!res.ok)
                throw networkError(res.status);
            return res.json();
        }, this.signal);
        if (data.truncated || !Array.isArray(data.tree))
            fail(t('GitHub вернул неполный список. Откройте ZIP с устройства.', 'Incomplete GitHub file list. Open a local ZIP.'));
        this.folded = undefined;
        this.files.clear();
        for (const entry of data.tree) {
            const p = entry.path;
            if (entry.type !== 'blob' || entry.mode === '120000' || typeof p !== 'string' || !p || path(p) !== p)
                continue;
            if (/^(?:readme|changelog|contribut(?:ion|ing)|license|security|code_of_conduct|authors|changes|history)(?:[._-][a-z]{2})?\.md$/i.test(leaf(p)))
                continue;
            this.files.set(p, { name: leaf(p), path: p, size: entry.size, type: 'file', md5: entry.sha });
        }
    }
    systems() { return this.groups ??= mediaFolders(this.files.keys()); }
    cachedItem(p) { return this.folderItems.get(p); }
    constructor(url, signal, zip = '', localFile) {
        this.url = url;
        this.signal = signal;
        this.zip = zip;
        this.localFile = localFile;
        this.unavailable = new Set();
        this.conflicts = new Set();
        this.indexedCount = -1;
        this.archiveTitle = "";
        this.extraMedia = new Map();
        this.aliases = new Map();
        this.folderItems = new Map();
        this.start = '';
        this.mediaUrls = new Map();
        this.mediaCache = new Map();
        this.mediaBytes = 0;
        this.lists = new Map();
        this.files = new Map();
        this.links = new Map();
        // Resolve single-image ZIPs on demand, without fetching a listing for every game at startup.
        this.pendingDiscs = new Map();
        this.deferredMedia = new Map();
        if (localFile) {
            this.ia = false;
            this.yd = false;
            this.key = '';
            return;
        }
        const u = new URL(url);
        if (u.protocol !== 'https:' || u.username || u.password || u.port)
            fail(t('Нужна публичная HTTPS-ссылка', 'Use a public HTTPS link'));
        this.github = githubArchive(url);
        this.ia = isIA(url);
        this.yd = isYD(url);
        if (!this.ia && !this.yd) {
            this.key = '';
            return;
        }
        const m = this.ia ? u.pathname.match(/^\/(?:details|download)\/([\w.-]+)(?:\/(.*))?$/) : u.pathname.match(/^(\/[di]\/[^/]+)(?:\/(.*))?$/);
        if (!m || !(this.ia ? /^(www\.)?archive\.org$/ : /^(disk(\.360)?\.yandex\.(ru|com|by|kz|com\.tr)|yadi\.sk)$/).test(u.hostname))
            throw Error(t('Поддерживаются ссылки Яндекс Диска и Internet Archive', 'Use a Yandex Disk or Internet Archive link'));
        this.key = this.ia ? m[1] : u.origin + m[1];
        this.start = decodeURIComponent(m[2] || '').replace(/\/+$/, '');
    }
    async json(url, signal = this.signal) { return buffered(async () => (await request(url, signal)).json(), signal); }
    async list(dir) {
        const k = dir.replace(/\/$/, '');
        if (!this.lists.has(k))
            this.lists.set(k, this.loadFolder(k).catch(e => { this.lists.delete(k); throw e; }));
        return this.lists.get(k);
    }
    async loadFolder(dir) {
        const out = [];
        for (;;) {
            const q = new URLSearchParams({ public_key: this.key, limit: '1000', offset: String(out.length), fields: 'name,type,path,size,md5,_embedded.total,_embedded.items.name,_embedded.items.type,_embedded.items.path,_embedded.items.size,_embedded.items.md5' });
            if (dir)
                q.set('path', '/' + dir);
            const obj = await this.json(api + '?' + q);
            if (obj.type === 'file')
                return [{ name: obj.name, path: dir, type: 'file', size: obj.size, md5: obj.md5 }];
            const page = obj._embedded;
            if (!page?.items)
                fail(noGames());
            for (const v of page.items)
                out.push({ ...v, path: (dir ? dir + '/' : '') + v.name });
            if (!page.items.length || out.length >= page.total)
                break;
        }
        for (const item of out)
            this.folderItems.set(item.path, item);
        return out;
    }
    archiveBase() { return 'https://archive.org/download/' + this.key + '/'; }
    async archive(version) {
        this.signal.throwIfAborted();
        this.folded = undefined;
        this.files.clear();
        if (this.zip) {
            const key = indexKey(this.key, this.zip, version);
            const prior = iaIndexes.get(key);
            if (prior) {
                this.files = prior;
                return;
            }
            const html = await textFile(this.archiveBase() + enc(this.zip) + '/', this.signal);
            // View Archive rows contain relative member names. Never insert remote markup into the page.
            const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
            for (const row of rows) {
                const ref = row.match(/href="([^"]+)"/i)?.[1];
                if (!ref)
                    continue;
                const u = new URL(ref, 'https://archive.org'), prefix = '/download/' + this.key + '/' + this.zip + '/';
                const decoded = decodeURIComponent(u.pathname);
                if (!decoded.startsWith(prefix))
                    continue;
                const p = path(decoded.slice(prefix.length));
                if (p)
                    this.files.set(p, { path: p, name: leaf(p), type: 'file', size: Number(row.match(/id="size">([0-9]+)/)?.[1]) || undefined });
            }
            iaIndexes.put(key, this.files);
        }
        else {
            const meta = await this.json('https://archive.org/metadata/' + this.key);
            if (typeof meta.metadata?.title === 'string')
                this.archiveTitle = meta.metadata.title;
            if (String(meta.metadata?.['access-restricted-item']) === 'true') {
                if ([meta.metadata.collection].flat().includes('loggedin'))
                    throw new ArchiveLoginRequired(this.key);
                fail(t('Internet Archive ограничил доступ к файлам сборника.', 'Internet Archive restricts access to this item.'));
            }
            if (!meta.files)
                fail(t('Нет открытых файлов', 'No public files'));
            for (const f of meta.files)
                if (f.source === 'original' && path(f.name))
                    this.files.set(f.name, { name: leaf(f.name), type: 'file', size: Number(f.size), fileCount: Number(f.filecount), path: f.name, md5: f.md5 });
        }
    }
    async mountZip(file) {
        if (this.remote)
            return;
        if (this.localFile) {
            this.zip = this.localFile.name;
            if (this.localFile instanceof LocalFolder) {
                this.remote = this.localFile;
                this.files = new Map(this.localFile.entries);
                return;
            }
            const zip = new RemoteZip(this.localFile.size, undefined, this.localFile);
            await zip.index(this.signal);
            this.remote = zip;
            this.files = zip.entries;
            return;
        }
        const u = new URL(this.url);
        if (isMega(this.url)) {
            const zip = await megaZip(u, this.signal);
            this.zip = u.pathname.split('/')[2] + '.zip';
            await zip.index(this.signal);
            this.remote = zip;
            this.files = zip.entries;
            return;
        }
        let cacheKey = '';
        let endpoint, size;
        if (this.yd) {
            const q = new URLSearchParams({ public_key: this.key });
            if (this.start)
                q.set('path', '/' + this.start);
            const item = file || await this.json(api + '?' + q);
            if (item.type !== 'file' || !/\.zip$/i.test(item.name))
                fail(t('Укажите публичную ссылку на один ZIP-файл', 'Use a public link to one ZIP file'));
            size = Number(item.size);
            cacheKey = indexKey(this.key, this.start, item);
            let link, pending;
            endpoint = async (signal, old) => {
                if (old && link?.url === old)
                    link = undefined;
                if (link && link.expires > Date.now())
                    return link.url;
                if (!pending)
                    pending = (async () => {
                        const obj = await this.json(api + '/download?' + q, signal);
                        if (typeof obj?.href !== 'string' || !/^https:\/\//i.test(obj.href))
                            fail(t('Нет ссылки на ZIP', 'ZIP download link unavailable'));
                        const dl = new URL(obj.href);
                        if (dl.protocol !== 'https:' || dl.username || dl.password)
                            fail(t('Нет ссылки на ZIP', 'ZIP download link unavailable'));
                        link = { url: dl.href, expires: Date.now() + 240000 };
                        return dl.href;
                    })().finally(() => { pending = undefined; });
                return pending;
            };
            this.zip = item.name;
        }
        else {
            if (archiveFormat.test(u.pathname))
                throw singleFileHint(zipName(this.url));
            size = await directSize(this.url, this.signal);
            endpoint = async () => this.url;
            this.zip = zipName(this.url);
        }
        if (!Number.isSafeInteger(size) || size <= 0)
            zipSize();
        const zip = new RemoteZip(size, endpoint);
        zip.renewable = !!this.yd;
        await zip.index(this.signal, cacheKey);
        this.remote = zip;
        this.files = zip.entries;
    }
    // Some IA collections keep the game list in media.zip and the ROMs in sibling ZIPs.
    async archiveParts(zips) {
        const parts = new Map();
        let cursor = 0;
        const worker = async () => {
            while (cursor < zips.length) {
                const zip = zips[cursor++], part = new Source(this.url, this.signal, zip);
                try {
                    await part.archive(this.files.get(zip));
                    if (part.files.size)
                        parts.set(zip, part.files);
                }
                catch {
                    this.signal.throwIfAborted();
                }
            }
        };
        await Promise.all(Array.from({ length: Math.min(4, zips.length) }, worker));
        return parts;
    }
    deferDisc(full, zip) {
        let pending;
        const resolve = async () => {
            const part = new Source(this.url, this.signal, zip);
            await part.archive(this.files.get(zip));
            const matches = part.files.has(full) ? [part.files.get(full)] : [...part.files.values()].filter(f => discKey(leaf(f.path)) === discKey(leaf(full)));
            if (matches.length !== 1)
                return;
            const item = { ...matches[0], path: full, archiveZip: zip, member: matches[0].path };
            this.files.set(full, item);
            this.folded = undefined;
            this.pendingDiscs.delete(full);
            return item;
        };
        this.files.set(full, { path: full, name: leaf(full), type: 'file', archiveZip: zip });
        this.pendingDiscs.set(full, () => pending ??= resolve().catch(e => { pending = undefined; throw e; }));
    }
    async indexDiscZips(base, paths) {
        if (!this.ia || this.zip)
            return;
        const files = new Map();
        for (const name of this.files.keys()) {
            const key = norm(name);
            files.set(key, files.has(key) ? '' : name);
        }
        const wanted = new Map(), groups = new Set(), missing = new Set();
        const dirs = new Set();
        for (const p of paths) {
            const full = base + p;
            if (!/\.(iso|cdi|chd|m3u)$/i.test(p) || files.has(norm(full)))
                continue;
            const target = full.replace(/\.[^.]+$/, '.zip');
            const zip = this.files.has(target) ? target : files.get(norm(target));
            if (zip === '') {
                this.conflicts.add(target);
                continue;
            }
            if (zip && !isList(zip)) {
                if (/\.(cdi|chd)$/i.test(p) && this.files.get(zip)?.fileCount === 1)
                    this.deferDisc(full, zip);
                else
                    wanted.set(zip, full);
            }
            else if (/\.(cdi|chd)$/i.test(p)) {
                missing.add(full);
                if (p.includes('/'))
                    dirs.add(norm(p.split('/')[0]));
            }
        }
        const other = [...this.files.keys()].filter(p => folder(p) === base && /\.zip$/i.test(p) && !isList(p) && !wanted.has(p));
        for (const zip of other) {
            const stem = norm(leaf(zip).slice(0, -4));
            if (dirs.has(stem) || dirs.has(stem.replace(/[-_]\d+$/, '')))
                groups.add(zip);
        }
        // An archive name may have a different spelling. Only accept confirmed member paths.
        if (missing.size && this.pendingDiscs.size) {
            const used = new Set([...this.pendingDiscs.keys()].map(p => this.files.get(p)?.archiveZip));
            const rest = other.filter(z => !used.has(z) && this.files.get(z)?.fileCount === 1);
            if (rest.length <= 4)
                for (const z of rest)
                    groups.add(z);
        }
        if (groups.size > 24) {
            for (const zip of [...groups].sort().slice(24)) {
                groups.delete(zip);
                this.unavailable.add(zip);
            }
        }
        if (!wanted.size && !groups.size)
            return;
        const requested = [...wanted.keys(), ...groups];
        const parts = await this.archiveParts(requested);
        for (const zip of requested)
            if (!parts.has(zip))
                this.unavailable.add(zip);
        const indexed = new Map();
        for (const [zip, part] of parts) {
            const full = wanted.get(zip);
            for (const item of part.values()) {
                const rel = full && !part.has(full) && discKey(leaf(item.path)) === discKey(leaf(full)) ? full : base + item.path;
                if (!/\.(iso|cdi|chd|m3u)$/i.test(rel) || this.files.has(rel))
                    continue;
                addPath(indexed, rel, { ...item, archiveZip: zip, member: item.path, path: rel });
            }
        }
        const relaxed = new Map();
        for (const [key, item] of indexed) {
            if (!item) {
                this.conflicts.add(key);
                relaxed.set(discKey(key), null);
                continue;
            }
            this.files.set(key, item);
            addPath(relaxed, discKey(key), item);
        }
        for (const full of missing) {
            if (indexed.has(full))
                continue;
            const item = relaxed.get(discKey(full));
            if (item === null)
                this.conflicts.add(full);
            else if (item)
                this.files.set(full, { ...item, path: full });
        }
    }
    async completeMedia(outer, zips, parts = new Map()) {
        if (!/^_?media\.zip$/i.test(leaf(this.zip)) || [...this.files.keys()].some(playable))
            return;
        const siblings = zips.filter(z => z !== this.zip && folder(z) === folder(this.zip)).sort();
        const needed = siblings.slice(0, 24).filter(z => !parts.has(z));
        if (needed.length)
            for (const [z, files] of await outer.archiveParts(needed))
                parts.set(z, files);
        this.joinParts(siblings, parts);
    }
    joinParts(zips, parts) {
        if (!/^_?media\.zip$/i.test(leaf(this.zip)) || [...this.files.keys()].some(playable))
            return;
        const unique = new Map();
        for (const zip of zips) {
            if (zip === this.zip || folder(zip) !== folder(this.zip))
                continue;
            const files = parts.get(zip);
            if (!files) {
                this.unavailable.add(zip);
                continue;
            }
            if ([...files.keys()].some(isList))
                continue;
            for (const [name, item] of files) {
                if (!playable(name))
                    continue;
                addPath(unique, name, { ...item, archiveZip: zip });
            }
        }
        for (const [name, item] of unique) {
            if (this.files.has(name))
                continue;
            if (item)
                this.files.set(name, item);
            else
                this.conflicts.add(name);
        }
    }
    async loadKnown(c) {
        if (this.github)
            return this.loadGitHub();
        if (this.ia) {
            await this.archive();
            if (/^_?media\.zip$/i.test(leaf(this.zip)) && isList(c.xml) && ![...this.files.keys()].some(playable)) {
                const outer = new Source(this.url, this.signal);
                await outer.archive();
                const zips = [...outer.files.keys()].filter(p => folder(p) === folder(this.zip) && !isList(p) && /\.zip$/i.test(p));
                await this.completeMedia(outer, zips);
            }
        }
        else if (c.remoteZip || !this.yd)
            await this.mountZip();
    }
    async read(p, signal = this.signal, max = 64 * MiB) {
        if (this.ia && !this.zip && /\.xml$/i.test(p) && path(p) === p) {
            // IA's download redirects can omit CORS headers even on public XML.
            try {
                const xml = await textFile('https://archive.org/cors/' + this.key + '/' + enc(p), signal, max);
                if (!/^\s*(?:<!doctype html|<html)/i.test(xml))
                    return xml;
            }
            catch (e) {
                signal.throwIfAborted();
                if (e instanceof SourceFailure && (e.status === 429 || e.until > Date.now()))
                    throw e;
            }
        }
        if (!this.remote)
            return textFile(await this.link(p, signal), signal, max, this.renewal(p, signal));
        return (await this.remote.response(p, signal, max)).text();
    }
    async retrieve(p, signal, max = Number.MAX_SAFE_INTEGER) {
        await this.deferredMedia.get(p)?.();
        const ext = this.extraMedia.get(p);
        if (ext)
            return ext.source.retrieve(ext.path, signal, max);
        p = this.aliases.get(p) || p;
        return this.remote ? this.remote.response(p, signal, max) : request(await this.link(p, signal), signal, this.renewal(p, signal));
    }
    async discover() {
        if (this.github) {
            await this.loadGitHub();
            const lists = this.githubChoices();
            if (!lists.length)
                throw missingGames(this.files.keys());
            return lists;
        }
        const result = [];
        const record = (p) => result.push({ url: this.url, xml: p, zip: this.zip, ...(this.localFile ? { localFile: this.localFile } : this.remote ? { remoteZip: true } : {}) });
        if (!this.ia) {
            if (!this.yd)
                await this.mountZip();
            else {
                const initial = await this.list(this.start);
                const file = initial.find(f => f.type === 'file' && f.path === this.start);
                if (file && !/\.zip$/i.test(file.name))
                    throw singleFileHint(file.name);
                if (file)
                    await this.mountZip(file);
            }
            if (this.remote) {
                fileLists([...this.files.keys()]).forEach(record);
                if (!result.length)
                    for (const base of this.systems().keys())
                        record(base + '@muos');
                if (!result.length)
                    throw missingGames(this.files.keys());
                return result;
            }
        }
        if (this.ia) {
            await this.archive();
            const all = [...this.files.keys()].filter(p => !this.start || p === this.start || p.startsWith(this.start + '/') || this.start.startsWith(p + '/'));
            const zips = all.filter(p => !isList(p) && /\.zip$/i.test(p));
            const outer = new Map(this.files);
            const targets = zips.length <= 12 ? zips : zips.filter(z => /^_?media\.zip$/i.test(leaf(z))).sort().slice(0, 24);
            if (!all.some(isList) && targets.length) {
                const parts = await this.archiveParts(targets);
                for (const z of targets) {
                    const entries = parts.get(z);
                    if (!entries)
                        continue;
                    const members = [...entries.keys()];
                    if (members.some(isList) || (zips.length === 1 && members.filter(playable).length > 1)) {
                        this.zip = z;
                        fileLists(members).forEach(record);
                    }
                }
                if (result.length) {
                    this.zip = result[0].zip;
                    const parent = new Source(this.url, this.signal);
                    parent.files = outer;
                    this.files = parts.get(this.zip);
                    if (result.length === 1)
                        await this.completeMedia(parent, zips, parts);
                    return result;
                }
                this.zip = '';
                this.files = outer;
            }
            fileLists(all).forEach(record);
        }
        else {
            const base = this.start ? this.start + '/' : '';
            fileLists(await collectFolder(this, base, false), base).forEach(record);
        }
        if (!result.length)
            throw missingGames(this.yd ? (await this.list(this.start)).map(f => f.name) : this.files.keys());
        return result;
    }
    renewal(p, signal) {
        if (!this.yd || this.remote || this.extraMedia.has(p))
            return;
        const key = this.aliases.get(p) || p;
        return async (old) => {
            if (this.links.get(key)?.url === old)
                this.links.delete(key);
            return this.link(p, signal);
        };
    }
    async link(p, signal = this.signal) {
        await this.deferredMedia.get(p)?.();
        const ext = this.extraMedia.get(p);
        if (ext)
            return ext.source.link(ext.path);
        p = this.aliases.get(p) || p;
        if (!path(p))
            fail(t('Недопустимый путь', 'Invalid path'));
        if (this.github) {
            if (!this.files.has(p))
                fail(t('Нет файла: ', 'Missing file: ') + p);
            return 'https://raw.githubusercontent.com/' + this.github + '/' + enc(p);
        }
        if (this.remote) {
            const old = this.mediaUrls.get(p);
            if (old)
                return old;
            const signal = this.signal;
            const get = (async () => {
                const r = await this.remote.response(p, signal, 32 * MiB), blob = await r.blob();
                signal.throwIfAborted();
                const url = URL.createObjectURL(blob);
                const clear = () => { URL.revokeObjectURL(url); signal.removeEventListener('abort', clear); };
                signal.addEventListener('abort', clear, { once: true });
                this.mediaCache.set(p, { url, size: blob.size });
                this.mediaBytes += blob.size;
                while (this.mediaBytes > 64 * MiB || this.mediaCache.size > 100) {
                    const key = this.mediaCache.keys().next().value;
                    const entry = this.mediaCache.get(key);
                    this.mediaCache.delete(key);
                    this.mediaUrls.delete(key);
                    this.mediaBytes -= entry.size;
                    // Existing image decoders can finish; free bytes once the current frame has loaded.
                    setTimeout(() => URL.revokeObjectURL(entry.url), 5000);
                }
                return url;
            })().catch(e => { this.mediaUrls.delete(p); throw e; });
            this.mediaUrls.set(p, get);
            return get;
        }
        if (this.ia) {
            const item = this.pendingDiscs.has(p) ? await this.lookup(p) : this.files.get(p);
            if (!item && this.pendingDiscs.has(p))
                fail(t('Не найден файл: ', 'Missing file: ') + p);
            const zip = item?.archiveZip || this.zip;
            return this.archiveBase() + (zip ? enc(zip) + '/' : '') + enc(item?.member || p);
        }
        const old = this.links.get(p);
        if (old && old.until > Date.now())
            return old.url;
        const obj = await this.json(api + '/download?' + new URLSearchParams({ public_key: this.key, path: '/' + p }), signal);
        if (!obj.href?.startsWith('https://'))
            fail(t('Нет ссылки на файл', 'File link unavailable'));
        this.links.set(p, { url: obj.href, until: Date.now() + 240000 });
        return String(obj.href);
    }
    async lookup(p) {
        await this.deferredMedia.get(p)?.();
        const ext = this.extraMedia.get(p);
        if (ext)
            return ext.source.lookup(ext.path);
        p = this.aliases.get(p) || p;
        if (this.remote)
            return this.remote.lookup(p);
        if (this.ia || this.github) {
            const item = this.match(p);
            const pending = item && this.pendingDiscs.get(item.path);
            return pending ? pending() : item;
        }
        const files = await this.list(folder(p));
        return this.folderItems.get(p) ?? pathIndex(files).get(norm(p)) ?? undefined;
    }
}
const isDescriptor = (p) => /\.(m3u|gdi|ccd|cue)$/i.test(p);
// A Source lives for one scan. Do not retain old playlists after a refresh.
const discLists = new WeakMap();
function discRefs(s, p) {
    let cache = discLists.get(s);
    if (!cache)
        discLists.set(s, cache = new Map());
    const prior = cache.get(p);
    if (prior)
        return prior;
    const job = s.read(p, s.signal, MiB).then(text => refs(text, p));
    cache.set(p, job);
    job.catch(() => cache.delete(p));
    return job;
}
function refs(text, p) {
    const ext = norm(p.split('.').pop()), lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(x => x.trim()).filter(x => x && !x.startsWith('#'));
    const bad = () => fail(t('Повреждён список дисков: ', 'Invalid disc list: ') + p);
    if (ext === 'ccd')
        return [leaf(p).slice(0, -4) + '.img'];
    if (ext === 'm3u')
        return lines.length ? lines : bad();
    if (ext === 'cue') {
        const files = lines.filter(x => /^FILE\s/i.test(x)).map(x => { const m = x.match(/^FILE\s+(?:"([^"]+)"|(\S+))\s+\S+$/i); return m ? m[1] || m[2] : bad(); });
        return files.length ? files : bad();
    }
    const n = Number(lines.shift());
    if (!n || lines.length !== n)
        bad();
    return lines.map((x, i) => { const m = x.match(/^(\d+)\s+\d+\s+\d+\s+\d+\s+(?:"([^"]+)"|(\S+))\s+\d+$/); return m && Number(m[1]) === i + 1 ? m[2] || m[3] : bad(); });
}
// File-only collections share a stable virtual list path with the background checker.
async function boundedData(r, max) {
    if (!r.body || Number(r.headers.get('content-length')) > max) {
        await r.body?.cancel();
        fail(t('Слишком большой файл', 'File too large'));
    }
    const reader = r.body.getReader(), chunks = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done)
            break;
        if ((size += value.length) > max) {
            await reader.cancel();
            fail(t('Слишком большой файл', 'File too large'));
        }
        chunks.push(new Uint8Array(value));
    }
    return new Blob(chunks);
}
async function readGameXML(s, p) {
    const raw = await readGameData(s, p);
    const root = externalRoot(p);
    if (!root)
        return raw;
    const system = norm(leaf(root.slice(0, -1)));
    return raw.replace(/<(path|image|thumbnail|video|marquee|manual)>\s*(?:~\/|\/)(?:[^<>\n]*?\/)?roms\/([^/<>]+)\/([^<>]+)<\/\1>/gi, (all, k, sys, rel) => norm(sys) === system && path(rel) ? '<' + k + '>./' + rel + '</' + k + '>' : all);
}
async function readGameData(s, p) {
    if (!/gamelist\.zip$/i.test(p))
        return s.read(p);
    const limit = 32 * MiB;
    const response = s.ia && !s.zip && path(p) === p
        ? await request('https://archive.org/cors/' + s.key + '/' + enc(p), s.signal).catch(e => {
            s.signal.throwIfAborted();
            if (e instanceof SourceFailure && (e.status === 429 || e.until > Date.now()))
                throw e;
            return s.retrieve(p, s.signal, limit);
        })
        : await s.retrieve(p, s.signal, limit);
    const file = new File([await boundedData(response, limit)], 'gamelist.zip');
    const z = new RemoteZip(file.size, undefined, file);
    await z.index(s.signal);
    const member = z.lookup('gamelist.xml');
    if (!member)
        fail(t('В gamelist.zip нет gamelist.xml', 'Missing gamelist.xml in gamelist.zip'));
    return (await z.response('gamelist.xml', s.signal, 64 * MiB)).text();
}
// Rebase only known system folders in the same public source.
function externalRoot(p) {
    const m = /^(.*?)(?:\.emulationstation\/|emulationstation\/)?gamelists\/([^/]+)\/[^/]+$/i.exec(p);
    return m ? m[1] + 'roms/' + m[2] + '/' : '';
}
async function catalogBase(s, c) {
    const original = folder(c.xml), target = externalRoot(c.xml);
    if (!target || (s.yd && !s.remote && s.start && !target.startsWith(s.start + '/')))
        return original;
    if (!s.yd || s.remote) {
        const match = [...s.files.keys()].find(p => norm(p).startsWith(norm(target)) && playable(p));
        return match ? match.slice(0, target.length) : original;
    }
    const root = folder(folder(target.slice(0, -1)).slice(0, -1));
    const roms = (await s.list(root)).find(f => f.type === 'dir' && norm(f.name) === 'roms');
    if (roms) {
        const sys = (await s.list(roms.path)).find(f => f.type === 'dir' && norm(f.path + '/') === norm(target));
        if (sys)
            return sys.path + '/';
    }
    return original;
}
async function readSmall(s, p, limit) {
    return (await boundedData(await s.retrieve(p, s.signal, limit), limit)).text();
}
async function readNames(s, p) {
    const names = new Map();
    for (const line of (await readSmall(s, p, 2 * MiB)).split(/\r?\n/)) {
        const [file, name] = line.split('\t');
        if (file && name?.trim())
            names.set(norm(file), name.trim());
    }
    return names;
}
const muAliases = new Map(Object.entries({
    nes: 'Nintendo NES - Famicom', snes: 'Nintendo SNES - SFC', gb: 'Nintendo Game Boy', gbc: 'Nintendo Game Boy Color',
    gba: 'Nintendo Game Boy Advance', n64: 'Nintendo N64', nds: 'Nintendo DS', fds: 'Nintendo Famicom Disk System',
    megadrive: 'Sega Mega Drive - Genesis', genesis: 'Sega Mega Drive - Genesis', saturn: 'Sega Saturn',
    sg1000: 'Sega SG-1000', psx: 'Sony PlayStation', neogeo: 'SNK Neo Geo'
}));
const muPattern = /^((?:.*\/)?)roms\/([^/]+)\/$/i;
async function muMedia(s, base) {
    const match = muPattern.exec(base);
    const result = new Map();
    if (!match || s.yd && !s.remote && s.start && !match[1].startsWith(s.start + '/'))
        return result;
    const root = match[1] + 'MUOS/info/catalogue/';
    const alt = muAliases.get(norm(match[2]));
    let expected = root + match[2] + '/';
    let paths;
    if (s.yd && !s.remote) {
        let dir = match[1];
        for (const name of ['MUOS', 'info', 'catalogue', match[2]]) {
            const dirs = (await s.list(dir)).filter(f => f.type === 'dir');
            const f = dirs.find(f => norm(f.name) === norm(name)) || (alt && norm(dir) === norm(root) ? dirs.find(f => norm(f.name) === norm(alt)) : undefined);
            if (!f)
                return result;
            dir = f.path + '/';
        }
        expected = dir;
        paths = await collectFolder(s, dir, true);
    }
    else {
        const catalogues = [...s.files.keys()].filter(p => norm(p).startsWith(norm(root)));
        paths = catalogues.filter(p => norm(p).startsWith(norm(expected)));
        if (!paths.length && alt) {
            expected = root + alt + '/';
            paths = catalogues.filter(p => norm(p).startsWith(norm(expected)));
        }
    }
    for (const p of paths) {
        const m = /^(box|preview|text|manual)\/([^/]+)\.(png|jpe?g|webp|txt|pdf)$/i.exec(p.slice(expected.length));
        if (!m || !path(p))
            continue;
        const kind = norm(m[1]), ext = norm(m[3]), key = norm(m[2]);
        if (kind === 'manual' ? !['pdf', 'txt'].includes(ext) : kind === 'text' ? ext !== 'txt' : ['pdf', 'txt'].includes(ext))
            continue;
        if (!result.has(key))
            result.set(key, {});
        result.get(key)[kind] = p;
    }
    return result;
}
const mediaOnly = (c) => leaf(c.xml) === '@muos';
function mediaFolders(paths) {
    const groups = new Map();
    for (const p of paths) {
        const m = /^((?:.*\/)?MUOS\/info\/catalogue\/([^/]+)\/)(box|preview|text)\/([^/]+)\.(png|jpg|jpeg|webp|txt)$/i.exec(p);
        if (!m || path(p) !== p || !safeCatalogue(m[2]) || /[<>:"|?*]/.test(m[4]))
            continue;
        const role = norm(m[3]);
        if ((role === 'text') !== (norm(m[5]) === 'txt'))
            continue;
        if (!groups.has(m[1]))
            groups.set(m[1], new Map());
        const group = groups.get(m[1]), key = norm(m[4]);
        if (!group.has(key))
            group.set(key, { name: m[4] });
        const entry = group.get(key);
        if (entry[role])
            throw Error(t('Дублируются медиа: ', 'Duplicate media: ') + p);
        entry[role] = p;
    }
    return groups;
}
const virtualList = '@files';
const fromFiles = (c) => leaf(c.xml) === virtualList;
const listRank = (p) => ['gamelist.xml', 'miyoogamelist.xml', 'gamelist.zip'].indexOf(norm(leaf(p)));
const isList = (p) => listRank(p) >= 0;
// Shared links, playlists and bookmark backups use the same virtual lists as discovery.
function validListRef(xml, remoteZip, local = false) {
    if (!xml || path(xml) !== xml)
        return false;
    if (isList(xml) || leaf(xml) === virtualList)
        return true;
    const mu = /^(?:.*\/)?MUOS\/info\/catalogue\/([^/]+)\/@muos$/i.exec(xml);
    return (remoteZip || local) && leaf(xml) === '@muos' && !!mu && safeCatalogue(mu[1]);
}
const skipDir = /^(?:__macosx|bios|saves?|states?|cheats?|\.git|system volume information)$/i;
const artworkDir = /^(?:\.media|imgs|images?|covers?|boxart|screenshots?|snaps?|thumbs?|thumbnails?|videos?|manuals?|media|downloaded_images|downloaded_videos|marquees?|logos?|wheels?|fanart|titleshots?|cartridges?|mix|box|preview)$/i;
const playable = (p) => !isList(p) && path(p) === p && !p.split('/').some(v => v.startsWith('.') || skipDir.test(v) || artworkDir.test(v)) &&
    /\.(?:zip|7z|nes|unf|unif|fds|sfc|smc|gb|gbc|gba|gbx|sgb|md|mdx|smd|gen|bin|32x|sms|gg|sg|z64|n64|v64|nds|3ds|pce|ngp|ngc|ws|wsc|a26|a52|a78|lnx|j64|jag|vec|vb|col|int|rom|d64|t64|tap|tzx|z80|adf|dsk|chd|iso|cso|zso|pbp|m3u|gdi|ccd|cue|img|cdi|rvz|gcz|wbfs|wad|dol|gcm|nsp|xci|vpk|neo)$/i.test(p);
class OpenHint extends Error {
    constructor(heading, message, advice) {
        super(message);
        this.heading = heading;
        this.advice = advice;
    }
}
class MegaConnectionError extends OpenHint {
}
function canRetry(e) {
    return e instanceof MegaConnectionError || e instanceof SourceFailure && (!e.status || transient(e.status) || e.until > Date.now());
}
const archiveFormat = /\.(7z|rar|tar(?:\.gz)?|tgz|xz|gz|bz2)$/i;
function singleFileHint(name) {
    if (archiveFormat.test(name))
        return new OpenHint(t('Не удалось открыть архив', 'Unsupported archive format'), t('Каталог открывает сборники в формате ZIP.', 'The catalog supports ZIP archives.'), t('Распакуйте архив и откройте папку с играми или укажите ссылку на сборник в формате ZIP.', 'Extract the archive and open the game folder, or enter a link to a ZIP collection.'));
    return new OpenHint(t('Выбран отдельный файл', 'Single file selected'), isList(name) ? t('Для открытия сборника одного списка игр недостаточно.', 'A game list alone is not enough to open a collection.') :
        t('Этот файл нельзя открыть как сборник.', 'This file cannot be opened as a collection.'), isList(name) ? t('Откройте папку со списком и играми.', 'Open the folder containing the list and the games.') :
        t('Откройте папку с играми или ZIP со сборником.', 'Open a game folder or a ZIP collection.'));
}
function missingGames(paths) {
    const media = Array.from(paths).some(p => /\.(?:png|jpe?g|webp|mp4|avi|mkv|pdf)$/i.test(p) || artworkDir.test(leaf(p)));
    return new OpenHint(t('Игры не найдены', 'No games found'), media ? t('Найдены медиафайлы или папки для них, но каталог не распознал игры.', 'Media files or media folders were found, but no games were recognized.') :
        t('В этом сборнике не удалось распознать файлы игр.', 'No game files were recognized in this collection.'), t('Откройте папку с играми для одной системы или ZIP с этими играми.', 'Open a folder containing games for one system or a ZIP with those games.'));
}
const noGames = () => t('Игры не найдены. Выберите папку с ROM или ZIP со сборником.', 'No games found. Choose a ROM folder or a collection ZIP.');
function fileLists(paths, base = '') {
    const dirs = new Map(), roots = new Set();
    for (const p of paths) {
        if (!p.startsWith(base) || path(p) !== p || p.split('/').some(v => skipDir.test(v)))
            continue;
        if (isList(p)) {
            if (!dirs.has(folder(p)) || listRank(p) < listRank(dirs.get(folder(p))))
                dirs.set(folder(p), p);
        }
        else if (playable(p))
            roots.add(folder(p));
    }
    const parents = (r, contains) => {
        while (!contains(r)) {
            if (!r)
                return false;
            r = folder(r.slice(0, -1));
        }
        return true;
    };
    const detached = new Set([...dirs.values()].map(externalRoot).filter(Boolean).map(norm));
    const raw = [...roots].filter(r => !parents(r, d => dirs.has(d) || detached.has(norm(d))));
    const known = /^(nes|snes|psx|ps[12p]|megadrive|genesis|gb[ac]?|n64|nds|arcade|mame|fbneo|dreamcast|saturn|sega32x|mastersystem|gamegear|segacd|pcengine|wii|gc)$/i;
    const groups = new Set(raw.map(r => {
        const sys = /^((?:.*\/)?roms\/[^/]+\/)/i.exec(r);
        if (sys && sys[1].startsWith(base))
            return sys[1];
        const parts = r.slice(base.length).split('/'), i = parts.findIndex(v => known.test(v));
        return i < 0 ? base : base + parts.slice(0, i + 1).join('/') + '/';
    }));
    // Never combine an XML catalogue with loose files from a sibling directory.
    const loose = [...new Set(raw.map(r => {
            const sys = /^((?:.*\/)?roms\/[^/]+\/)/i.exec(r)?.[1];
            if (sys && sys.startsWith(base))
                return sys;
            if (!dirs.size && groups.size <= 1)
                return [...groups][0];
            let first = r;
            parents(r, d => { if (roots.has(d))
                first = d; return false; });
            return first;
        }))];
    return [...dirs.values(), ...loose.map(d => d + virtualList)];
}
async function collectFolder(s, base, withArt) {
    const paths = [], queue = [base.replace(/\/$/, '')];
    for (let i = 0; i < queue.length;) {
        if (queue.length > 350)
            fail(t('Слишком много папок. Откройте ссылку на отдельную систему.', 'Too many folders. Open one system folder.'));
        const pages = await Promise.all(queue.slice(i, i + 3).map(d => s.list(d)));
        const next = [];
        for (const page of pages) {
            const indexed = page.some(f => f.type === 'file' && isList(f.path));
            for (const f of page) {
                if (f.type === 'file') {
                    paths.push(f.path);
                    continue;
                }
                if (indexed || skipDir.test(f.name) || (!withArt && artworkDir.test(f.name)))
                    continue;
                next.push(f.path);
            }
        }
        queue.push(...next);
        i += pages.length;
    }
    return paths;
}
async function filesAsGames(s, c) {
    const base = folder(c.xml);
    const allPaths = (s.yd && !s.remote ? await collectFolder(s, base, true) : [...s.files.keys()])
        .filter(p => p.startsWith(base)).map(p => p.slice(base.length));
    const paths = allPaths.filter(p => path(p) === p);
    const nested = paths.filter(isList).map(folder).filter(Boolean);
    const candidates = paths.filter(p => playable(p) && !nested.some(d => p.startsWith(d)));
    const linked = new Set();
    const rename = new Map(), mu = await muMedia(s, base);
    for (const p of paths.filter(p => norm(leaf(p)) === 'map.txt' && !artworkDir.test(leaf(folder(p).slice(0, -1))))) {
        for (const [file, title] of await readNames(s, base + p))
            rename.set(norm(folder(p)) + file, title);
    }
    const { names, art, stem } = indexArtwork(paths.filter(p => !nested.some(d => p.startsWith(d))), candidates);
    const descriptors = candidates.filter(isDescriptor);
    for (let i = 0; i < descriptors.length; i += 3)
        await Promise.all(descriptors.slice(i, i + 3).map(async (p) => {
            try {
                for (const f of await discRefs(s, base + p))
                    if (path(f))
                        linked.add(folder(p) + path(f));
            }
            catch {
                s.signal.throwIfAborted();
            }
        }));
    // RetroArch stores artwork beside roms/, with one namespace per system.
    const raRoot = muPattern.exec(base);
    const ra = new Map();
    if (raRoot && (!s.yd || s.remote)) {
        const prefix = raRoot[1] + 'thumbnails/' + raRoot[2] + '/';
        for (const p of s.files.keys()) {
            if (!norm(p).startsWith(norm(prefix)))
                continue;
            const m = /^Named_(Snaps|Titles|Boxarts)\/([^/]+)\.(?:png|jpe?g|webp)$/i.exec(p.slice(prefix.length));
            if (!m)
                continue;
            const key = norm(m[2]), kind = norm(m[1]) === 'snaps' ? 'screenshot' : norm(m[1]) === 'titles' ? 'titleshot' : 'boxart';
            if (!ra.has(key))
                ra.set(key, {});
            ra.get(key)[kind] = p;
        }
    }
    const rows = [];
    for (const p of candidates) {
        const mapped = rename.get(norm(p));
        if (linked.has(p) || mapped?.startsWith('.'))
            continue;
        const item = await s.lookup(base + p), name = mapped || leaf(p).replace(/\.[^.]+$/, '');
        const unique = names.get(stem(p)) === 1;
        const assets = { ...art.get(unique ? stem(p) : norm(folder(p)) + stem(p)) };
        const extras = unique ? mu.get(stem(p)) : undefined;
        if (extras) {
            for (const [role, k] of [['box', 'boxart'], ['preview', 'screenshot'], ['manual', 'manual']]) {
                const target = extras[role];
                if (!target)
                    continue;
                const alias = 'media/' + role + '/' + leaf(target);
                s.aliases.set(base + alias, target);
                assets[k] = alias;
            }
        }
        if (unique)
            for (const [kind, target] of Object.entries(ra.get(stem(p)) || {})) {
                if (assets[kind])
                    continue;
                const alias = 'media/' + kind + '/' + leaf(target);
                if (s.files.has(base + alias))
                    continue;
                s.aliases.set(base + alias, target);
                assets[kind] = alias;
            }
        const fingerprint = item && 'crc' in item ? item.crc : item?.md5 || '';
        const parts = [p, item?.size, fingerprint, Object.entries(assets).sort()];
        if (mapped)
            parts.push(mapped);
        if (extras)
            for (const name of Object.values(extras).sort()) {
                const f = await s.lookup(name);
                parts.push(name, f?.size, f && 'crc' in f ? f.crc : f?.md5);
            }
        rows.push({ size: item?.size, path: p, name, assets, description: extras?.text, signature: hashText(JSON.stringify(parts)) });
    }
    if (!rows.length)
        fail(noGames());
    // Supplement display metadata without reporting existing ROMs as updates.
    addThumbnails(s, base, allPaths.filter(p => !nested.some(d => p.startsWith(d))), rows);
    return rows;
}
// Use only unambiguous title matches in cover folders. Keep sequel numbers.
function coverTitle(name) {
    let prior = '';
    name = norm(name).trim();
    while (name !== prior) {
        prior = name;
        name = name.replace(/(?:[ _-]+(?:v?\d+(?:\.\d+)+|rus|eng|ru|en|multilang|1[cс]|4[xх]3|sub(?:\+voice)?|android(?: version)?|analog|mod|fix)|[ _-]*\((?:multi ?lang|[a-z]{2}(?: [a-z]{2})+|1-rus, 2-eng|1[cс]|fix(?: control)?|unlock(?: fps)?|font\d+|patch|beta|alpha|gog|rip|repack|all episode|andrey (?:k|pack)|nextos|\d+\.\d+)\))$/i, '').trim();
    }
    return name.replace(/[\s._'’–—-]+/g, '');
}
function addThumbnails(s, base, paths, rows) {
    const matches = new Map();
    for (const p of paths) {
        const dir = norm(folder(p).split('/').at(-2) || '').trim();
        if (!/^(?:миниатюры(?: обложек(?: для игр)?)?|обложки(?: для игр)?|thumbs?|thumbnails?|covers?|boxart|box|imgs|images?|\.media)$/.test(dir))
            continue;
        if (!/\.(?:png|webp|jpe?g|avif|bmp|gif)$/i.test(p) || path('./' + p) !== p || !path(p))
            continue;
        const key = coverTitle(leaf(p).replace(/\.[^.]+$/, ''));
        if (key)
            matches.set(key, matches.has(key) ? null : p);
    }
    if (!matches.size)
        return;
    const used = new Set(rows.flatMap(r => Object.values(r.assets)));
    const pending = new Map();
    for (const row of rows) {
        if (['image', 'boxart', 'thumbnail'].some(k => row.assets[k]))
            continue;
        const file = matches.get(coverTitle(row.name));
        if (file && !used.has(file))
            pending.set(file, pending.has(file) ? null : row);
    }
    const occupied = new Set(paths);
    for (const [file, row] of pending) {
        if (!row)
            continue;
        const rel = path(file);
        if (rel !== file) {
            if (occupied.has(rel) || s.aliases.has(base + rel))
                continue;
            s.aliases.set(base + rel, base + file);
        }
        row.assets.thumbnail = rel;
    }
}
function indexArtwork(paths, candidates) {
    const art = new Map(), names = new Map();
    const stem = (p) => norm(leaf(p).replace(/\.[^.]+$/, ''));
    for (const p of candidates)
        names.set(stem(p), (names.get(stem(p)) || 0) + 1);
    for (const p of paths) {
        if (!/\.(png|jpe?g|webp|gif|bmp|avif|mp4|webm|mkv|avi|pdf)$/i.test(p) || p.includes('__MACOSX/') || /(^|\/)muos\/info\//i.test(p) || !path(p))
            continue;
        const dirs = folder(p).split('/').filter(Boolean);
        const suffix = stem(p).match(/[-_.](image|thumb|thumbnail|boxart|box|cover|snap|screenshot|marquee|wheel|logo|title(?:shot)?|fanart|video|manual|cartridge|mix)$/);
        const rawRole = suffix?.[1] || norm(dirs.at(-1) || '').replace(/s$/, '');
        const role = rawRole === 'thumb' ? 'thumbnail' : rawRole === 'snap' ? 'screenshot' : rawRole === 'downloaded_image' ? 'image' : rawRole;
        const k = /\.pdf$/i.test(p) ? 'manual' : /\.(mp4|webm|avi|mkv)$/i.test(p) ? 'video' :
            /^(boxart|box|cover)$/.test(role) ? 'boxart' : /^(screenshot|preview)$/.test(role) ? 'screenshot' :
                /^(wheel|logo)$/.test(role) ? 'wheel' : role === 'title' ? 'titleshot' :
                    /^(thumbnail|marquee|titleshot|fanart|cartridge|mix)$/.test(role) ? role : 'image';
        const name = suffix && !names.has(stem(p)) ? stem(p).slice(0, -suffix[0].length) : stem(p);
        if (!names.has(name))
            continue;
        const key = names.get(name) === 1 ? name : [...dirs.filter(d => !artworkDir.test(d)).map(norm), name].join('/');
        if (!art.has(key))
            art.set(key, {});
        const roles = art.get(key);
        if (!roles[k] || p < roles[k])
            roles[k] = p;
    }
    return { names, art, stem };
}
function hashText(text) {
    let hash = 0;
    for (const c of text)
        hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0;
    return hash;
}
function compareList(book, prev, current, mark) {
    const old = new Map(prev), delta = [];
    let added = 0;
    current.forEach(([p, hash], i) => {
        const state = !old.has(p) ? 'new' : old.get(p) !== hash ? 'changed' : '';
        if (state === 'new')
            added++;
        if (state)
            delta.push(JSON.stringify([p, hash]));
        mark?.(i, state);
    });
    book.added = added;
    delete book.removed;
    book.changes = delta.length;
    book.revision = delta.length ? String(hashText(JSON.stringify(delta.sort()))) : '';
    book.count = current.length;
    book.stamp = Date.now();
}
const id = (c) => JSON.stringify([c.url, c.xml, c.zip, ...(c.localFile ? [c.localFile.size, c.localFile.lastModified] : [])]);
const memory = new Map();
let indexDB;
function indexStore() {
    return indexDB ??= new Promise((resolve, reject) => {
        const req = indexedDB.open('ssc-search-' + new URL('.', location.href).pathname, 1);
        req.onupgradeneeded = () => req.result.createObjectStore('lists');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}
async function remember(s, games) {
    const key = id(s), data = games ? { stamp: s.stamp, items: games.map(g => [g.name, g.path]) } : undefined;
    if (typeof document !== 'undefined') {
        if (data)
            memory.set(key, data);
        else
            memory.delete(key);
    }
    try {
        const store = (await indexStore()).transaction('lists', 'readwrite').objectStore('lists');
        if (data)
            store.put(data, key);
        else
            store.delete(key);
        await new Promise((resolve, reject) => {
            store.transaction.oncomplete = () => resolve();
            store.transaction.onabort = () => reject(store.transaction.error);
        });
    }
    catch { /* Memory is sufficient for the current session. */ }
}
// watch.js imports the source readers and comparison logic without running the UI.
if (typeof document !== 'undefined')
    startCatalog();
function safeCatalogue(s) {
    return Boolean(s && s.length <= 100 && !/[<>:"/\\|?*\x00-\x1f]/.test(s) && !/[. ]$/.test(s) &&
        !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(s));
}
function mediaRows(s, base) {
    const sets = s.systems().get(base);
    if (!sets?.size)
        throw Error(noGames());
    return [...sets.values()].map(item => {
        const assets = {};
        if (item.box)
            assets.boxart = item.box.slice(base.length);
        if (item.preview)
            assets.screenshot = item.preview.slice(base.length);
        const files = [item.box, item.preview, item.text].filter((x) => !!x);
        const size = files.reduce((sum, p) => sum + (s.files.get(p)?.size || 0), 0);
        return { path: files[0].slice(base.length), name: item.name, assets, description: item.text, size,
            signature: hashText(JSON.stringify(files.map(p => [p, s.remote?.lookup(p)?.crc, size]))) };
    });
}
function startCatalog() {
    function collectionDescription(c) {
        return findSaved(c) ?? { description: c.sharedDescription };
    }
    function mediaDownload(games) {
        const options = [['boxart', t('Обложки', 'Covers')], ['screenshot', t('Превью', 'Previews')], ['description', t('Описания', 'Descriptions')]];
        popup(t('Скачать медиа muOS', 'Download muOS media'), `<div class="export-fields">${options.filter(([key]) => games.some(g => key === 'description' ? g.description : mediaPath(g.node, key))).map(([key, title]) => `<label><input type="checkbox" name="media" value="${key}" checked> ${title}</label>`).join('')}</div>
 <div class="actions"><button data-a="files">${t('По файлам', 'Individual files')}</button><button class="primary" data-a="zip">${icon('download')}ZIP</button></div>`);
    }
    async function mediaPlan(cat, games, kinds, signal) {
        const { files, add } = filePlanner(cat, 'muOS', signal, false);
        const root = 'MUOS/info/catalogue/' + titleOf(cat.c) + '/';
        for (const g of games)
            for (const k of kinds) {
                const p = k === 'description' ? g.description?.slice(cat.base.length) : mediaPath(g.node, k);
                if (p)
                    await add(p, root + p);
            }
        if (!files.size)
            fail(t('Выберите медиа', 'Select media'));
        return { files: [...files.values()], xml: new Uint8Array(), outputName: '' };
    }
    void indexStore().catch(() => { });
    const app = el('#app'), modal = el('dialog'), root = document.documentElement;
    function write(key, value) { try {
        localStorage.setItem('ssc.' + key, JSON.stringify(value));
    }
    catch {
        say(t('Нет места в браузере для сохранения', 'Browser storage is full'));
    } }
    const media = 'image thumbnail marquee wheel boxart boxback cartridge titleshot screenshot fanart mix map bezel video manual magazine box logo maps tips'.split(' ');
    const field = (g, tag) => g.querySelector(tag)?.textContent?.trim() || '';
    const mediaPath = (g, k) => k === 'maps' ? path(g.querySelector('maps > map')?.getAttribute('path') || field(g, k)) : path(field(g, k));
    function parse(raw) {
        if (/<!DOCTYPE/i.test(raw))
            fail(t('XML с DTD не поддерживается', 'DTD is unsupported'));
        const parseXML = (s) => new DOMParser().parseFromString(s, 'application/xml');
        let xml = parseXML(raw);
        if (xml.querySelector('parsererror'))
            xml = parseXML(raw.replace(/&(?!#\d+;|#x[\da-f]+;|\w+;)/gi, '&amp;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''));
        if (xml.querySelector('parsererror') || norm(xml.documentElement.tagName) !== 'gamelist')
            fail(t('Ошибка чтения gamelist.xml', 'Invalid gamelist.xml'));
        const hidden = new Set(), seen = new Set(), games = [];
        const nodes = [...xml.documentElement.children].filter(g => g.tagName === 'game');
        for (const n of nodes)
            if (/^(1|true)$/i.test(field(n, 'hidden')))
                hidden.add(path(field(n, 'path')));
        for (const node of nodes) {
            const p = path(field(node, 'path'));
            if (!p || seen.has(p) || hidden.has(p))
                continue;
            seen.add(p);
            games.push({ node, path: p, name: field(node, 'name') || leaf(p).replace(/\.[^.]+$/, ''), year: field(node, 'releasedate').slice(0, 4), genre: field(node, 'genre'), players: field(node, 'players'), cover: ['thumbnail', 'boxart', 'box', 'image', 'screenshot', 'mix', 'titleshot', 'marquee'].map(k => mediaPath(node, k)).find(Boolean) || '', mark: '' });
        }
        return { xml, games };
    }
    const titleMap = { ps2: 'PlayStation 2', switch: 'Nintendo Switch', psx: 'PlayStation', gb: 'Game Boy', gbc: 'Game Boy Color', nes: 'NES', snes: 'SNES', megadrive: 'Mega Drive', n64: 'Nintendo 64', psp: 'PSP', sega32x: 'Sega 32X', mastersystem: 'Master System', gamegear: 'Game Gear', segacd: 'Sega CD', pcengine: 'PC Engine', saturn: 'Sega Saturn',
        arcade: 'Arcade', atari2600: 'Atari 2600', atarilynx: 'Atari Lynx', fds: 'Famicom Disk System', gba: 'Game Boy Advance', genesis: 'Sega Genesis', msx: 'MSX', msx2: 'MSX2', ngpc: 'Neo Geo Pocket Color', 'sg-1000': 'SG-1000', virtualboy: 'Virtual Boy', wonderswan: 'WonderSwan', wonderswancolor: 'WonderSwan Color', zxspectrum: 'ZX Spectrum', piersolar: 'Pier Solar' };
    const titleOf = (c) => folder(c.xml).split('/').at(-2) || c.zip.replace(/\.zip$/i, '') || (c.url && isIA(c.url) ? new URL(c.url).pathname.split('/')[2] : 'Catalog');
    const findSaved = (c) => c.localFile ? undefined : saved.find(s => id(s) === id(c));
    function count(n) { return n + ' ' + t(n % 100 >= 11 && n % 100 <= 14 ? 'игр' : n % 10 === 1 ? 'игра' : [2, 3, 4].includes(n % 10) ? 'игры' : 'игр', n === 1 ? 'game' : 'games'); }
    const maxAge = 30 * 86400000;
    let pictureDB;
    function openPictures() {
        return pictureDB ??= new Promise((resolve, reject) => {
            const req = indexedDB.open('ssc-pictures', 1);
            req.onupgradeneeded = () => {
                req.result.createObjectStore('bytes');
                req.result.createObjectStore('meta').createIndex('used', 'used');
            };
            req.onblocked = req.onerror = () => reject();
            req.onsuccess = () => {
                const db = req.result;
                db.onversionchange = () => { db.close(); pictureDB = undefined; };
                resolve(db);
            };
        });
    }
    async function pictures(run) {
        try {
            const db = await openPictures();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(['meta', 'bytes'], 'readwrite');
                tx.oncomplete = () => resolve();
                tx.onabort = () => reject();
                run(tx.objectStore('meta'), tx.objectStore('bytes'));
            });
            return true;
        }
        catch {
            return false;
        }
    }
    function prunePictures(book, versions) {
        return pictures((meta, bytes) => {
            const total = meta.get('total');
            total.onsuccess = () => {
                let size = total.result || 0;
                const target = size > 200 * MiB ? 160 * MiB : size;
                const rows = book ? meta.openCursor(IDBKeyRange.bound([book], [book, []])) : meta.index('used').openCursor();
                rows.onsuccess = () => {
                    const row = rows.result;
                    if (!row || (!book && size <= target && row.value.used > Date.now() - maxAge)) {
                        if (size !== total.result)
                            meta.put(size, 'total');
                        return;
                    }
                    if (!book || versions?.get(row.primaryKey[1]) !== row.value.version) {
                        size -= row.value.size;
                        bytes.delete(row.primaryKey);
                        row.delete();
                    }
                    row.continue();
                };
            };
        });
    }
    void prunePictures();
    async function readPicture(key, version) {
        let blob;
        await pictures((meta, bytes) => {
            const get = meta.get(key);
            get.onsuccess = () => {
                const m = get.result, now = Date.now();
                if (!m || m.version !== version || now - m.created >= maxAge)
                    return;
                const file = bytes.get(key);
                file.onsuccess = () => { blob = file.result; };
                meta.put({ ...m, used: now }, key);
            };
        });
        return blob;
    }
    async function storePicture(key, version, blob) {
        let over = false;
        await pictures((meta, bytes) => {
            const total = meta.get('total'), old = meta.get(key);
            old.onsuccess = () => {
                const now = Date.now(), size = (total.result || 0) - (old.result?.size || 0) + blob.size;
                bytes.put(blob, key);
                meta.put({ version, size: blob.size, created: now, used: now }, key);
                meta.put(size, 'total');
                over = size > 200 * MiB;
            };
        });
        if (over)
            void prunePictures();
    }
    function pictureVersions(s, c, games, base) {
        const versions = new Map();
        if (c.localFile)
            return versions;
        for (const game of games) {
            const revision = hashText(game.node.textContent || '');
            for (const node of game.node.children) {
                if (!media.includes(node.tagName) || ['video', 'manual', 'magazine', 'tips'].includes(node.tagName))
                    continue;
                const p = path(node.tagName === 'maps' ? node.querySelector('map')?.getAttribute('path') || '' : node.textContent || '');
                if (!/\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(p))
                    continue;
                const full = base + p, item = s.files.get(s.aliases.get(full) || full);
                const companion = s.extraMedia.get(full);
                const digest = companion ? s.files.get(companion.source.zip)?.md5 : item?.md5;
                versions.set(full, [revision, digest, s.remote?.lookup(s.aliases.get(full) || full)?.crc, item?.size].join('/'));
            }
        }
        void prunePictures(id(c), versions);
        return versions;
    }
    const pendingPictures = new WeakMap();
    async function picture(cat, p) {
        const version = cat.versions.get(p), s = cat.s;
        if (!version)
            return s.link(p);
        let pending = pendingPictures.get(s);
        if (!pending)
            pendingPictures.set(s, pending = new Map());
        const existing = pending.get(p);
        if (existing)
            return existing;
        const load = async () => {
            const key = [id(cat.c), p], cached = await readPicture(key, version);
            s.signal.throwIfAborted();
            if (cached)
                return { blob: cached };
            const url = await s.link(p);
            try {
                const res = await request(url, s.signal, s.renewal(p, s.signal));
                const max = 8 * MiB;
                if (!res.body || Number(res.headers.get('Content-Length')) > max) {
                    void res.body?.cancel();
                    return url;
                }
                const reader = res.body.getReader(), chunks = [];
                let size = 0;
                try {
                    for (;;) {
                        const { value, done } = await reader.read();
                        if (done)
                            break;
                        size += value.length;
                        if (size > max) {
                            void reader.cancel();
                            return url;
                        }
                        chunks.push(value);
                    }
                }
                finally {
                    reader.releaseLock();
                }
                if (!size)
                    return url;
                const ext = p.split('.').pop().toLowerCase().replace(/^jpg$/, 'jpeg');
                const blob = makeBlob(chunks, 'image/' + ext);
                return { blob, save() {
                        if (!s.signal.aborted && cat.versions.get(p) === version)
                            void storePicture(key, version, blob);
                    } };
            }
            catch (e) {
                s.signal.throwIfAborted();
                if (e instanceof SourceFailure && e.status)
                    throw e;
                return url; // Some hosts allow embedding but block cross-origin reads.
            }
        };
        const job = load().finally(() => pending.delete(p));
        pending.set(p, job);
        return job;
    }
    // Sample the whole illustration, weighting each color by its visible area.
    function tintCover(img, ctx) {
        const art = img.parentElement;
        if (!art)
            return;
        const n = 32;
        ctx.canvas.width = ctx.canvas.height = n;
        ctx.drawImage(img, 0, 0, n, n);
        const data = ctx.getImageData(0, 0, n, n).data;
        function tone(bottom) {
            let r = 0, g = 0, b = 0, total = 0;
            for (let i = 0; i < data.length; i += 4) {
                const y = (Math.floor(i / (4 * n)) + .5) / n;
                const weight = data[i + 3] * (.1 + (bottom ? y : 1 - y) ** 2);
                r += data[i] * weight;
                g += data[i + 1] * weight;
                b += data[i + 2] * weight;
                total += weight;
            }
            if (!total)
                return '';
            return 'rgb(' + [r, g, b].map(v => Math.round(v / total)).join(' ') + ')';
        }
        const top = tone(false);
        if (!top)
            return;
        art.style.setProperty('--art-top', top);
        art.style.setProperty('--art-bottom', tone(true));
        art.classList.add('tinted');
    }
    // Inspect native pixels in bounded tiles so transparent edges survive the check.
    async function opaqueCover(img) {
        const tile = document.createElement('canvas'), w = img.naturalWidth, h = img.naturalHeight;
        tile.width = Math.min(w, 512);
        tile.height = Math.min(h, 512);
        const ctx = tile.getContext('2d', { willReadFrequently: true });
        if (!ctx)
            return false;
        ctx.globalCompositeOperation = 'copy';
        let started = performance.now();
        try {
            for (let y = 0; y < h; y += tile.height)
                for (let x = 0; x < w; x += tile.width) {
                    const dx = Math.min(w - x, tile.width), dy = Math.min(h - y, tile.height);
                    ctx.drawImage(img, x, y, dx, dy, 0, 0, dx, dy);
                    const pixels = ctx.getImageData(0, 0, dx, dy).data;
                    for (let i = 3; i < pixels.length; i += 4)
                        if (pixels[i] !== 255) {
                            tintCover(img, ctx);
                            return false;
                        }
                    if (performance.now() - started > 8) {
                        await new Promise(resolve => setTimeout(resolve, 0));
                        if (!img.isConnected)
                            return false;
                        started = performance.now();
                    }
                }
            return true;
        }
        catch {
            // Cross-origin covers can be displayed even when pixel reads are blocked.
            return false;
        }
        finally {
            tile.width = 0;
        }
    }
    async function revealCover(img, file) {
        await img.decode();
        if (!img.isConnected)
            return;
        img.classList.add('loaded');
        const w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h)
            return;
        if (!/\.jpe?g$/i.test(file) && !await opaqueCover(img))
            return;
        // A centered 3:4 crop removes at most 3% per edge on near-matching covers.
        const fill = Math.abs(4 * w - 3 * h) <= Math.max(4 * w, 3 * h) * 0.06;
        img.classList.toggle('fill-cover', fill);
        if (fill)
            return;
        const bg = document.createElement('canvas');
        bg.width = 12;
        bg.height = 16;
        bg.setAttribute('aria-hidden', 'true');
        const ctx = bg.getContext('2d');
        if (!ctx)
            return;
        const scale = Math.max(bg.width / w, bg.height / h);
        ctx.drawImage(img, (bg.width - w * scale) / 2, (bg.height - h * scale) / 2, w * scale, h * scale);
        img.before(bg);
    }
    function setPicture(img, source) {
        if (typeof source === 'string') {
            img.src = source;
            return;
        }
        const url = URL.createObjectURL(source.blob), release = () => URL.revokeObjectURL(url);
        img.addEventListener('load', () => { release(); source.save?.(); source.save = undefined; }, { once: true });
        img.addEventListener('error', release, { once: true });
        img.src = url;
    }
    let cur = null, selected = new Set(), shown = [], limit = 45, search = '', genre = '', sort = 'name', onlyNew = false;
    let choiceSource;
    const folderMedia = (c) => mediaOnly(c) && norm(titleOf(c)) === 'folder';
    function mediaCount(c, n) {
        if (!folderMedia(c))
            return count(n);
        const word = n % 100 >= 11 && n % 100 <= 14 ? 'систем' : n % 10 === 1 ? 'система' : [2, 3, 4].includes(n % 10) ? 'системы' : 'систем';
        return n + ' ' + t(word, n === 1 ? 'system' : 'systems');
    }
    const systemCode = (item) => norm(item.name.replace(/\.zip$/i, ''));
    function systemMenu(key, entries) {
        // Only group unambiguous sets. A ZIP normally represents a single game.
        if (entries.some(f => isList(f.name)))
            return;
        const items = entries.filter(f => f.type === 'dir' ? !skipDir.test(f.name) && !artworkDir.test(f.name) && !f.name.startsWith('.') :
            playable(f.name) && !/^(?:batocera[-_])?bios(?:[-_]pack)?(?:[-_]v?[\d.]+)?\.zip$/i.test(f.name));
        const systems = new Set(items.filter(f => f.type === 'file' && /\.zip$/i.test(f.name) && Object.hasOwnProperty.call(titleMap, systemCode(f))));
        if (systems.size < 2)
            return;
        return { key, items: items.filter(f => f.type === 'dir' || systems.has(f)) };
    }
    const systemsButton = () => `<button class="back" data-a="systems">${icon('folder-open')}${t('Сменить систему', 'Switch system')}</button>`;
    // A bookmark points to one child ZIP or directory. Rebuild the sibling menu
    // independently so a slow or unavailable parent never blocks that child.
    async function restoreYdMenu(s) {
        const parent = folder(s.start);
        const items = await s.list(parent).catch(() => undefined);
        if (!items || s.signal.aborted)
            return;
        const group = systemMenu(s.key, items);
        if (!group?.items.some(item => item.path === s.start))
            return;
        s.ydMenu = group;
        if (cur?.s === s) {
            const nav = app.querySelector('.catalog-nav');
            if (nav && !nav.querySelector('[data-a="systems"]'))
                nav.insertAdjacentHTML('beforeend', systemsButton());
        }
    }
    function showYdMenu(menu) {
        popup(t('Выберите систему', 'Choose system'), menu.items.map(item => {
            const code = systemCode(item), name = Object.hasOwnProperty.call(titleMap, code) ? titleMap[code] : item.name;
            return `<button class="choice system-choice" type="button">${icon('folder-open')}<span>${h(name)}</span><small>${item.type === 'dir' ? t('Папка', 'Folder') : romSize(item.size)}</small></button>`;
        }).join(''));
        modal.querySelectorAll('.system-choice').forEach((button, i) => {
            button.onclick = () => void openURL(menu.key + '/' + enc(menu.items[i].path), undefined, undefined, undefined, undefined, undefined, menu);
        });
    }
    function showChoices(s, candidates) {
        choices = candidates;
        choiceSource = s.remote || s.github || s.ydMenu ? s : undefined;
        const githubSystems = !!s.github && choices.every(c => fromFiles(c) && muPattern.test(folder(c.xml)));
        const systems = githubSystems || choices.every(mediaOnly);
        popup(systems ? t('Выберите систему', 'Choose system') : t('Выберите каталог', 'Choose catalog'), choices.map((c, i) => {
            if (systems) {
                const amount = githubSystems ? [...s.files.keys()].filter(p => p.startsWith(folder(c.xml)) && playable(p)).length : s.systems().get(folder(c.xml)).size;
                const name = folderMedia(c) ? t('Системы', 'Systems') : titleMap[norm(titleOf(c))] || titleOf(c);
                return `<button class="choice system-choice" data-a="choose:${i}">${icon('folder-open')}<span>${h(name)}</span><small>${mediaCount(c, amount)}</small></button>`;
            }
            const name = (c.zip ? c.zip + '/' : '') + (fromFiles(c) ? folder(c.xml) + t('По файлам', 'From files') : c.xml);
            return `<button class="choice" data-a="choose:${i}">${icon('folder-open')}${h(name)}</button>`;
        }).join(''));
    }
    let choices = [], editing = -1, detail;
    const THEME_ICON_SUN = "<svg class=\"theme-sun\" width=\"1em\" height=\"1em\" aria-hidden=\"true\" style=\"display:block\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"30.4 24.1 464.0 464.0\" transform=\"rotate(180)\"><g class=\"sun-rays\" stroke=\"#ffb300\" stroke-width=\"16\" stroke-linecap=\"round\"><line pathLength=\"1\" x1=\"262.4\" y1=\"80.1\" x2=\"262.4\" y2=\"34.1\"/><line pathLength=\"1\" x1=\"329.7\" y1=\"93.5\" x2=\"338.9\" y2=\"71.3\"/><line pathLength=\"1\" x1=\"386.8\" y1=\"131.6\" x2=\"419.3\" y2=\"99.1\"/><line pathLength=\"1\" x1=\"425.0\" y1=\"188.7\" x2=\"447.1\" y2=\"179.6\"/><line pathLength=\"1\" x1=\"438.4\" y1=\"256.1\" x2=\"484.4\" y2=\"256.1\"/><line pathLength=\"1\" x1=\"425.0\" y1=\"323.4\" x2=\"447.1\" y2=\"332.6\"/><line pathLength=\"1\" x1=\"386.8\" y1=\"380.5\" x2=\"419.3\" y2=\"413.1\"/><line pathLength=\"1\" x1=\"329.7\" y1=\"418.7\" x2=\"338.9\" y2=\"440.9\"/><line pathLength=\"1\" x1=\"262.4\" y1=\"432.1\" x2=\"262.4\" y2=\"478.1\"/><line pathLength=\"1\" x1=\"195.0\" y1=\"418.7\" x2=\"185.8\" y2=\"440.9\"/><line pathLength=\"1\" x1=\"137.9\" y1=\"380.5\" x2=\"105.4\" y2=\"413.1\"/><line pathLength=\"1\" x1=\"99.7\" y1=\"323.4\" x2=\"77.6\" y2=\"332.6\"/><line pathLength=\"1\" x1=\"86.4\" y1=\"256.1\" x2=\"40.4\" y2=\"256.1\"/><line pathLength=\"1\" x1=\"99.7\" y1=\"188.7\" x2=\"77.6\" y2=\"179.6\"/><line pathLength=\"1\" x1=\"137.9\" y1=\"131.6\" x2=\"105.4\" y2=\"99.1\"/><line pathLength=\"1\" x1=\"195.0\" y1=\"93.5\" x2=\"185.8\" y2=\"71.3\"/></g><g><g><circle style=\"fill:#f7c931;\" cx=\"262.352\" cy=\"256.091\" r=\"148.94\"/></g><g><path style=\"fill:#ffb300;\" d=\"M166.905,256.091c0-73.127,52.701-133.942,122.194-146.544c-8.678-1.574-17.617-2.4-26.748-2.4 c-82.26,0-148.944,66.684-148.944,148.944s66.684,148.944,148.944,148.944c9.131,0,18.071-0.826,26.748-2.4 C219.607,390.033,166.905,329.218,166.905,256.091z\"/><path style=\"fill:#ffb300;\" d=\"M367.456,300.387c-0.807,0-1.629-0.125-2.438-0.39c-4.115-1.345-6.36-5.772-5.016-9.887 c3.58-10.952,5.395-22.398,5.395-34.019c0-4.329,3.51-7.84,7.84-7.84s7.84,3.51,7.84,7.84c0,13.279-2.076,26.364-6.17,38.89 C373.825,298.287,370.755,300.387,367.456,300.387z\"/><path style=\"fill:#ffb300;\" d=\"M281.708,378.606c-3.579,0-6.811-2.467-7.638-6.104c-0.96-4.223,1.686-8.423,5.908-9.381 c24.888-5.654,47.207-20.014,62.847-40.436c2.634-3.437,7.555-4.09,10.991-1.458c3.438,2.633,4.09,7.553,1.458,10.991 c-17.863,23.324-43.369,39.729-71.822,46.193C282.869,378.542,282.284,378.606,281.708,378.606z\"/></g></g></svg>";
    const THEME_ICON_MOON = "<svg width=\"1em\" height=\"1em\" aria-hidden=\"true\" style=\"display:block\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><g transform=\"rotate(-90 256 256)\"><g><g><path style=\"fill:#FCE4A8;\" d=\"M90.822,60.408c105.574-92.296,264.984-76,357.28,29.574s84.138,262.286-21.436,354.583 S158.688,529.26,66.392,423.687S-14.752,152.704,90.822,60.408z\"/><path style=\"fill:#F6D89C;\" d=\"M107.702,89.331c99.918-87.352,248.823-74.176,333.823,23.051s75.389,243.385-24.528,330.736 c-99.918,87.352-251.733,82.319-336.733-14.909S7.784,176.683,107.702,89.331z\"/><g><path style=\"fill:#F0C684;\" d=\"M244.034,141.578C226.114,178.849,181.001,192.92,143.73,175 c-37.271-17.92-53.236-61.358-35.316-98.629c17.92-37.271,62.836-54.047,100.107-36.127 C245.792,58.164,261.954,104.307,244.034,141.578z\"/><path style=\"opacity:0.06;fill:#040000;\" d=\"M128.089,97.737c17.92-37.271,62.836-54.047,100.107-36.127 c4.127,1.984,7.995,4.316,11.586,6.943c-7.335-11.909-17.951-21.909-31.261-28.309c-37.271-17.92-82.187-1.144-100.107,36.127 c-15.805,32.873-5.247,70.539,23.036,91.267C118.965,147.179,116.792,121.234,128.089,97.737z\"/></g><path style=\"fill:#F0C684;\" d=\"M217.126,218.456c-1.17-5.733,2.71-11.178,8.442-12.348c5.733-1.17,11.248,2.359,12.418,8.092 s-2.456,11.466-8.189,12.636C224.065,228.005,218.296,224.189,217.126,218.456z\"/><path style=\"opacity:0.5;fill:#FFFFFF;\" d=\"M363.159,97.031c-1.17-5.733,2.71-11.178,8.442-12.348s11.248,2.359,12.418,8.092 c1.17,5.733-2.456,11.466-8.189,12.636C370.097,106.581,364.328,102.764,363.159,97.031z\"/><path style=\"fill:#F0C684;\" d=\"M282.758,398.482c8.691-7.598,21.813-6.256,29.411,2.434c7.598,8.691,6.926,21.591-1.765,29.189 c-8.691,7.598-22.06,6.972-29.658-1.719C273.149,419.697,274.067,406.08,282.758,398.482z\"/><path style=\"opacity:0.5;fill:#FFFFFF;\" d=\"M58.328,221.051c-1.17-5.733,2.71-11.178,8.442-12.348 c5.733-1.17,11.248,2.359,12.418,8.092c1.17,5.733-2.456,11.466-8.189,12.636C65.267,230.6,59.498,226.784,58.328,221.051z\"/><path style=\"fill:#F0C684;\" d=\"M468.957,281.792c-3.725,36.65-37.257,62.1-73.907,58.374c-36.65-3.725-63.179-35.28-59.453-71.93 c3.725-36.65,36.273-64.306,72.923-60.581C445.17,211.381,472.683,245.142,468.957,281.792z\"/><g><path style=\"fill:#F0C684;\" d=\"M173.243,331.228c14.631,25.328,4.867,57.296-20.461,71.927 c-25.328,14.631-57.072,6.642-71.703-18.687c-14.631-25.328-6.526-58.259,18.802-72.89 C125.209,296.946,158.611,305.899,173.243,331.228z\"/><path style=\"opacity:0.06;fill:#040000;\" d=\"M112.82,324.421c18.464-10.666,41.211-8.787,57.856,2.82 c-15.693-22.239-46.848-29.497-70.796-15.664c-25.328,14.631-33.433,47.562-18.802,72.89c4.04,6.993,9.388,12.657,15.541,16.895 c-0.915-1.299-1.789-2.644-2.602-4.052C79.387,371.983,87.492,339.052,112.82,324.421z\"/></g><path style=\"opacity:0.06;fill:#040000;\" d=\"M349.708,282.184c3.725-36.65,36.272-64.306,72.923-60.581 c12.217,1.242,23.416,5.824,32.783,12.736c-11.007-14.534-27.695-24.731-46.895-26.682c-36.65-3.725-69.197,23.931-72.922,60.581 c-2.465,24.248,8.316,46.262,26.507,59.465C352.784,315.151,347.977,299.219,349.708,282.184z\"/></g><path style=\"opacity:0.1;fill:#040000;\" d=\"M254.816,381.8c-105.36,0-198.423-52.065-254.726-131.657 C-2.613,349.865,55.643,444.482,154.03,486.89c128.776,55.508,279.654,1.534,335.162-127.242 c15.267-35.419,21.657-72.749,20.289-109.419C453.171,329.772,360.138,381.8,254.816,381.8z\"/></g></g></svg>";
    function chrome(animateSun = false) {
        root.lang = ru ? 'ru' : 'en';
        root.dataset.theme = dark ? 'dark' : 'light';
        const homeLink = el('#home-link');
        homeLink.setAttribute('aria-label', t('Save Sync: главная страница', 'Save Sync: home page'));
        if (cur || shelf)
            homeLink.removeAttribute('aria-current');
        else
            homeLink.setAttribute('aria-current', 'page');
        document.title = "Save Sync Catalog";
        el('#options').innerHTML = `<button data-a="lang">${icon('globe')}${t('RU', 'EN')}</button>`;
        const theme = el('#theme-toggle');
        const themeLabel = dark ? t('Включить светлую тему', 'Switch to light theme') : t('Включить тёмную тему', 'Switch to dark theme');
        theme.setAttribute('aria-label', themeLabel);
        theme.title = themeLabel;
        theme.innerHTML = dark ? THEME_ICON_MOON : THEME_ICON_SUN;
        if (animateSun && !dark) {
            const sun = theme.querySelector('svg');
            if (sun) {
                sun.querySelectorAll('.sun-rays line').forEach((line, i) => { line.style.animationDelay = (((i + 8) % 16) * .03) + 's'; });
                sun.classList.add('sun-rays-anim');
            }
        }
        el('footer').innerHTML = `<span>${t("Save Sync для Batocera, KNULLI и Recalbox: облачная синхронизация сохранений, копирование и загрузка ромов.", "Save Sync for Batocera, KNULLI and Recalbox: cloud save synchronization, ROM copying and downloads.")}</span><nav class="footer-links" aria-label="GitHub"><a href="https://github.com/1DeX6/save-sync" target="_blank" rel="noopener noreferrer">${icon('github')} Save Sync ${icon('external-link')}</a><a href="https://github.com/1DeX6/save-sync-catalog" target="_blank" rel="noopener noreferrer">${icon('github')} Save Sync Catalog ${icon('external-link')}</a></nav>`;
    }
    async function indexed(s) {
        const key = id(s);
        let data = memory.get(key);
        if (data?.stamp === s.stamp)
            return data;
        try {
            const db = await indexStore();
            data = await new Promise((resolve, reject) => {
                const req = db.transaction('lists').objectStore('lists').get(key);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        }
        catch { }
        return data?.stamp === s.stamp ? data : undefined;
    }
    const numerals = 'i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi xvii xviii xix xx'.split(' ');
    function terms(text) {
        return (norm(text).replaceAll('ё', 'е').match(/\p{L}+|\p{N}+/gu) || []).map(word => {
            const n = numerals.indexOf(word);
            return n < 0 ? word : String(n + 1);
        });
    }
    const searchIndex = new WeakMap();
    function ranked(rows, text) {
        const words = terms(text);
        if (!words.length)
            return text.trim() ? [] : rows;
        const literal = norm(text.trim()), query = words.join(''), buckets = [[], [], [], [], []];
        for (const row of rows) {
            let key = searchIndex.get(row);
            if (!key) {
                const name = terms(row.name), all = name.concat(terms(row.path));
                key = { title: name.join(''), full: all.join(' '), numbers: new Set(all.filter(w => /^\d/.test(w))) };
                searchIndex.set(row, key);
            }
            if (!words.every(w => /^\d/.test(w) ? key.numbers.has(w) : key.title.includes(w) || key.full.includes(w)))
                continue;
            buckets[norm(row.name) === literal ? 0 : key.title === query ? 1 : key.title.startsWith(query) ? 2 : key.title.includes(query) ? 3 : 4].push(row);
        }
        return buckets.flat();
    }
    let homeY = 0;
    history.scrollRestoration = 'manual';
    function captureView() {
        if (!cur)
            return;
        const rows = el('#games').children;
        let lo = 0, hi = Math.min(limit, rows.length);
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (rows[mid].getBoundingClientRect().bottom <= 0)
                lo = mid + 1;
            else
                hi = mid;
        }
        return { search, genre, extra, onlyNew, anchor: shown[lo]?.path || '', offset: rows[lo]?.getBoundingClientRect().top || 0, y: scrollY };
    }
    function restoreView(view) {
        const i = view?.anchor ? shown.findIndex(g => g.path === view.anchor) : -1;
        if (i < 0) {
            scrollTo(0, view?.y || 0);
            return;
        }
        if (limit < i + 16 && limit < shown.length)
            more(i + 45 - limit);
        scrollTo(0, scrollY + el('#games').children[i].getBoundingClientRect().top - view.offset);
    }
    // Check the current Archive metadata or compare the complete XML before reuse.
    const parsedLists = new Map();
    async function readList(s, c) {
        const key = id(c), cached = parsedLists.get(key);
        const revision = s.ia || s.github ? s.files.get(c.xml)?.md5 : undefined;
        const raw = revision && cached?.revision === revision ? cached.raw : await readGameXML(s, c.xml);
        s.signal.throwIfAborted();
        const data = cached?.raw === raw ? cached.data : parse(raw);
        parsedLists.delete(key);
        if (raw.length <= 4 * MiB && data.games.length <= 6000) {
            if (parsedLists.size >= 3)
                parsedLists.delete(parsedLists.keys().next().value);
            parsedLists.set(key, { raw, revision, data });
        }
        return { xml: data.xml, games: data.games.map(g => ({ ...g })) };
    }
    async function searchBooks() {
        popup(t('Поиск по сборникам', 'Search collections'), '<label class="input full">' + icon('search') + '<input type="search" id="everywhere" placeholder="' + t('Название или файл', 'Game or file') + '"></label><small id="coverage"></small><div id="hits"></div>');
        const input = el('#everywhere'), host = el('#hits'), status = el('#coverage');
        const entries = [];
        input.focus();
        let ready = 0;
        function draw() {
            const q = norm(input.value.trim());
            host.replaceChildren();
            if (!q)
                return;
            const hits = ranked(entries, q);
            if (!hits.length)
                host.textContent = t('Игр не найдено', 'No games found');
            let pos = 0;
            function page() {
                for (const hit of hits.slice(pos, pos + 40)) {
                    const b = document.createElement('button');
                    b.className = 'hit';
                    b.type = 'button';
                    b.innerHTML = '<b>' + h(hit.name) + '</b><small>' + h(hit.book.title) + ' · ' + h(hit.path) + '</small>';
                    b.onclick = () => void openURL(hit.book.url, hit.book, undefined, hit.path);
                    host.append(b);
                }
                pos += 40;
                if (pos < hits.length) {
                    const more = document.createElement('button');
                    more.textContent = t('Ещё', 'More') + ' · ' + (hits.length - pos);
                    more.onclick = () => { more.remove(); page(); };
                    host.append(more);
                }
            }
            page();
        }
        input.oninput = draw;
        const books = saved.slice();
        status.textContent = t('Читаем индекс…', 'Loading index…');
        for (const book of books) {
            const data = await indexed(book);
            if (!host.isConnected)
                return;
            if (!data)
                continue;
            ready++;
            for (const [name, path] of data.items)
                entries.push({ name, path, book });
        }
        status.textContent = t('В поиске сборников: ', 'Collections indexed: ') + ready + ' / ' + books.length +
            (ready < books.length ? t('. Откройте или проверьте остальные сборники, чтобы добавить их в поиск.', '. Open or check other collections to include them.') : '');
        draw();
    }
    function chooseBookmarks(books, importing) {
        const existing = new Set(importing ? saved.map(id) : []), seen = new Set();
        const rows = books.map((book, i) => {
            const key = id(book);
            const status = existing.has(key) ? t('Уже добавлено', 'Already added') : seen.has(key) ? t('Повтор в файле', 'Duplicate in file') : '';
            seen.add(key);
            const location = [book.zip, fromFiles(book) || mediaOnly(book) ? folder(book.xml) : book.xml].filter(Boolean).join(' / ');
            const interval = book.days ? ' · ' + book.days + t(' дн.', ' d') : '';
            return `<label class="book-row${status ? ' duplicate' : ''}">
   <input type="checkbox" value="${i}" ${status ? 'disabled' : 'checked'}>
   <span><b>${h(book.title)}</b>${status ? '<small>' + status + '</small>' : ''}
   <small>${h(source(book.url) + interval)}${location ? ' · ' + h(location) : ''}</small>
   <small class="book-url" title="${h(book.url)}">${h(book.url)}</small></span></label>`;
        });
        const action = importing ? t('Импортировать', 'Import') : t('Экспортировать', 'Export');
        popup(importing ? t('Импорт закладок', 'Import bookmarks') : t('Экспорт закладок', 'Export bookmarks'), `<div class="book-picker">
   <label class="book-row"><input type="checkbox" id="all-books"><b>${t('Выбрать всё', 'Select all')}</b></label>
   <div id="book-list">${rows.join('')}</div>
   <small id="selection-note" role="status"></small>
   <div class="actions"><button data-a="close">${t('Отмена', 'Cancel')}</button><button class="primary" id="commit-books"></button></div>
  </div>`);
        const all = el('#all-books'), submit = el('#commit-books'), note = el('#selection-note');
        const inputs = [...modal.querySelectorAll('#book-list input:enabled')];
        const selectedBooks = () => inputs.filter(x => x.checked).map(x => books[Number(x.value)]);
        function updateCount() {
            const selected = selectedBooks(), n = selected.length;
            all.disabled = !inputs.length;
            all.checked = n > 0 && n === inputs.length;
            all.indeterminate = n > 0 && n < inputs.length;
            submit.disabled = !n;
            submit.textContent = action + ' · ' + n;
            const scheduled = selected.filter(book => book.days).length;
            note.textContent = !inputs.length ? t('Новых закладок нет', 'No new bookmarks') :
                importing && scheduled ? t('С автопроверкой: ', 'With automatic checks: ') + scheduled : '';
        }
        all.onchange = () => { for (const input of inputs)
            input.checked = all.checked; updateCount(); };
        el('#book-list').onchange = updateCount;
        updateCount();
        submit.onclick = () => {
            const selected = selectedBooks();
            if (!selected.length)
                return;
            try {
                if (!importing) {
                    const records = selected.map(book => { const { url, title, zip, xml, days, remoteZip } = book; return { url, title, zip, xml, days: days || 0, remoteZip: !!remoteZip, ...descriptionFields(book) }; });
                    const blob = new Blob([JSON.stringify({ format: 'ssc-bookmarks-1', books: records }, null, 2)], { type: 'application/json' });
                    if (records.length > 1000 || blob.size > 2 * MiB) {
                        note.textContent = t('Слишком большой файл. Выберите меньше закладок.', 'File too large. Select fewer bookmarks.');
                        return;
                    }
                    saveBlob(blob, 'Save-Sync-Bookmarks.json');
                    cancel();
                    return;
                }
                // Another tab may have added bookmarks while the picker was open.
                const current = JSON.parse(localStorage.getItem('ssc.saved') || '[]').map(normalizeCounts);
                const keys = new Set(current.map(id)), added = selected.filter(s => !keys.has(id(s)));
                if (!added.length) {
                    saved = current;
                    chooseBookmarks(books, true);
                    return;
                }
                for (const s of added)
                    if (s.days)
                        s.token = bookmarkToken();
                const next = current.concat(added);
                localStorage.setItem('ssc.saved', JSON.stringify(next));
                saved = next;
                home();
                say(t('Добавлено: ', 'Added: ') + added.length);
                void autoCheck();
            }
            catch {
                note.textContent = t('Не удалось сохранить. Проверьте свободное место.', 'Could not save. Check available storage.');
            }
        };
    }
    function backup() {
        popup(t('Закладки и подборки', 'Bookmarks and playlists'), '<p>' + t('Импорт принимает файлы закладок и подборок. ', 'Import accepts bookmark and playlist files. ') + t('Выберите сборники для переноса. Ссылки, названия, описания (в том числе скрытые) и интервалы проверок сохранятся.', 'Choose collections to transfer with their links, titles, descriptions (including hidden ones) and check intervals.') + '</p>' +
            '<div class="actions"><button id="load-books">' + icon('folder-open') + t('Импорт', 'Import') + '</button><button id="send-books" class="primary">' + icon('download') + t('Экспорт', 'Export') + '</button></div><input hidden type="file" id="json-books" accept=".json,application/json"><small id="backup-note"></small>');
        const output = el('#send-books'), input = el('#json-books'), note = el('#backup-note');
        output.disabled = !saved.length;
        if (lists.length) {
            output.parentElement.insertAdjacentHTML('afterend', '<button class="full" id="send-lists">' + icon('library-big') + t('Экспорт подборок', 'Export playlists') + '</button>');
            el('#send-lists').onclick = () => transferLists(lists);
        }
        output.onclick = () => chooseBookmarks(saved.slice(), false);
        el('#load-books').onclick = () => input.click();
        input.onchange = async () => {
            const file = input.files?.[0];
            input.value = '';
            if (!file)
                return;
            try {
                if (file.size > 8 * MiB)
                    throw Error();
                const data = JSON.parse(await file.text());
                if (!note.isConnected)
                    return;
                if (data?.format === 'ssc-playlists-1') {
                    transferLists(importLists(data.lists), true);
                    return;
                }
                if (file.size > 2 * MiB || data?.format !== 'ssc-bookmarks-1' || !Array.isArray(data.books) || data.books.length > 1000)
                    throw Error();
                const incoming = [];
                for (const row of data.books) {
                    const { url, xml, zip, title, days, remoteZip } = row;
                    if (![url, xml, zip, title].every(v => typeof v === 'string' && v.length <= 8192) || !title.trim() ||
                        !/^https:\/\//i.test(url) || !validListRef(xml, remoteZip) ||
                        (zip && path(zip) !== zip) || ![0, 1, 7, 30].includes(days) || typeof remoteZip !== 'boolean')
                        throw Error();
                    const source = new Source(url, new AbortController().signal, zip);
                    if ((!source.yd && !source.ia && !remoteZip) || source.ia && remoteZip)
                        throw Error();
                    const book = { url, xml, zip, title: title.trim(), days, remoteZip, stamp: 0, changes: 0, count: 0, notify: false, ...descriptionFields(row) };
                    incoming.push(book);
                }
                if (!incoming.length) {
                    note.textContent = t('В файле нет закладок', 'No bookmarks in this file');
                    return;
                }
                chooseBookmarks(incoming, true);
            }
            catch {
                note.textContent = t('Импорт не выполнен. Проверьте файл и свободное место в браузере.', 'Import failed. Check the file and browser storage.');
            }
        };
    }
    const extraKeys = ['players', 'lang'];
    let extra = {};
    const valuesCache = new WeakMap();
    function valuesFor(g, k) {
        let fields = valuesCache.get(g);
        if (!fields) {
            fields = {};
            valuesCache.set(g, fields);
        }
        if (fields[k])
            return fields[k];
        const raw = k === 'players' ? g.players : field(g.node, k) || (k === 'lang' ? field(g.node, 'language') || field(g.node, 'languages') : '');
        return fields[k] = raw.split(/[,;|/]+/).map(x => norm(x.trim())).filter(Boolean);
    }
    function gameFilters(games, genres) {
        const labels = { players: t('Игроки', 'Players'), lang: t('Язык', 'Language') };
        const controls = [`<select id="sort" aria-label="${t('Сортировка', 'Sort')}"><option value="name">${t('По названию', 'Name')}</option><option value="year">${t('По году', 'Year')}</option><option value="orig">${t('Как в сборнике', 'Original order')}</option></select>`];
        if (!genres.includes(genre))
            genre = '';
        if (genres.length)
            controls.push('<select id="genre" aria-label="' + t('Жанр', 'Genre') + '"><option value="">' + t('Все жанры', 'All genres') + '</option>' +
                genres.map(v => '<option value="' + h(v) + '" ' + (v === genre ? 'selected' : '') + '>' + h(v) + '</option>').join('') + '</select>');
        for (const k of extraKeys) {
            const values = [...new Set(games.flatMap(g => valuesFor(g, k)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
            if (!values.includes(extra[k] || ''))
                delete extra[k];
            if (!values.length)
                continue;
            controls.push('<select aria-label="' + labels[k] + '" data-extra="' + k + '"><option value="">' + labels[k] + '</option>' +
                values.map(v => '<option value="' + h(v) + '" ' + (extra[k] === v ? 'selected' : '') + '>' + h(v.toUpperCase()) + '</option>').join('') + '</select>');
        }
        const split = controls.length > 2 ? controls.length - 1 : 0;
        return { options: split ? '<div class="filter-options">' + controls.slice(0, split).join('') + '</div>' : '', last: controls.slice(split).join('') };
    }
    function bindFilters() {
        const panel = el('.game-filters'), input = el('#q'), reset = el('#clear-filters');
        const controls = [...panel.querySelectorAll('#genre,[data-extra]')];
        function update() {
            for (const select of controls)
                select.classList.toggle('filtered', !!select.value);
            reset.hidden = !(genre || Object.keys(extra).length);
        }
        input.oninput = () => { search = input.value; render(); };
        for (const select of controls)
            select.onchange = () => {
                const key = select.dataset.extra;
                if (!key)
                    genre = select.value;
                else if (select.value)
                    extra[key] = select.value;
                else
                    delete extra[key];
                update();
                render();
            };
        reset.onclick = () => {
            genre = '';
            extra = {};
            onlyNew = false;
            for (const select of controls)
                select.value = '';
            const changed = app.querySelector('[data-a="new"]');
            changed?.classList.remove('active');
            changed?.setAttribute('aria-pressed', 'false');
            update();
            render();
        };
        update();
    }
    let lists = read('picks', []);
    const pickKey = (p) => JSON.stringify([p.url, p.xml, p.zip, p.bytes, p.path, !!p.directory]);
    const playlistKeys = () => new Set(lists.flatMap(l => l.games.map(pickKey)));
    let pickedGames = playlistKeys();
    function inPlaylist(c, g) {
        return pickedGames.has(pickKey({ url: c.url, xml: c.xml, zip: c.zip, bytes: c.localFile?.size, directory: c.localFile instanceof LocalFolder, path: g.path }));
    }
    function markPlaylist(title, c, g) {
        const mark = title.querySelector('.playlist-star');
        if (!inPlaylist(c, g)) {
            mark?.remove();
            return;
        }
        if (mark)
            return;
        const star = document.createElement('span');
        star.className = 'playlist-star';
        star.title = t('В подборке', 'In a playlist');
        star.setAttribute('role', 'img');
        star.setAttribute('aria-label', star.title);
        star.innerHTML = icon('star');
        title.prepend(star);
    }
    function updatePlaylistMarks() {
        pickedGames = playlistKeys();
        const cat = cur;
        if (!cat)
            return;
        for (const box of app.querySelectorAll('#games [data-index]')) {
            const g = shown[Number(box.dataset.index)];
            const title = box.closest('.game')?.querySelector('.caption b');
            if (g && title)
                markPlaylist(title, cat.c, g);
        }
    }
    const localArchives = new Map();
    const listTitle = () => t('Мои подборки', 'My playlists');
    const addTitle = () => t('В подборку', 'Add to playlist');
    function listWarning(text) {
        if (!modal.open) {
            say(text);
            return;
        }
        let message = modal.querySelector('.list-error');
        if (!message) {
            message = document.createElement('p');
            message.className = 'list-error';
            message.setAttribute('role', 'alert');
            modal.querySelector('.modal-head').after(message);
        }
        message.textContent = text;
        message.scrollIntoView({ block: 'nearest' });
    }
    function persistLists(next) {
        try {
            localStorage.setItem('ssc.picks', JSON.stringify(next));
        }
        catch {
            listWarning(t('Не удалось сохранить подборки. Проверьте свободное место.', 'Cannot save playlists. Check available space.'));
            return false;
        }
        lists = next;
        updatePlaylistMarks();
        if (shelf)
            shelf.dirty = true;
        else if (!cur)
            el('#playlists').innerHTML = listTiles();
        return true;
    }
    function listTiles() {
        return '<div class="section"><h3>' + icon('library-big') + listTitle() + '</h3>' + btn('create-list', 'plus', t('Создать подборку', 'New playlist')) + '</div>' +
            '<div class="saved">' + lists.map((l, i) => '<article><button class="savedMain" data-a="playlist:' + i + '"><span class="system c' + i % 4 + '">' + icon('star') + '</span><span class="book-info"><b class="book-title">' + h(l.name) + '</b><small>' + count(l.games.length) + '</small></span></button>' + btn('edit-list:' + i, 'settings-2', t('Редактировать', 'Edit playlist')) + '</article>').join('') + '</div>' +
            (lists.length ? '' : `<div class="empty"><span class="library">${icon('star')}</span><div><b>${t('Здесь будут ваши подборки', 'Your playlists will appear here')}</b><p>${t('Создайте подборку и добавьте в неё любимые игры из сборников.', 'Create a playlist and add your favorite games from collections.')}</p></div></div>`);
    }
    function toPick(c, g) {
        const { url, xml, zip, remoteZip, localFile } = c.c;
        if (localFile) {
            const key = JSON.stringify([zip, localFile.size, localFile instanceof LocalFolder]);
            if (!localArchives.has(key) && localArchives.size >= 6)
                localArchives.delete(localArchives.keys().next().value);
            localArchives.set(key, localFile);
        }
        return { url, xml, zip, remoteZip: !!remoteZip, bytes: localFile?.size, directory: localFile instanceof LocalFolder || undefined, title: c.title, name: g.name, path: g.path };
    }
    function nameBusy(name, except = -1) {
        if (lists.some((l, i) => i !== except && norm(l.name) === norm(name))) {
            listWarning(t('Подборка с таким названием уже есть', 'Playlist name already in use'));
            return true;
        }
        return false;
    }
    function mergeGames(a, b) {
        const games = new Map(a.map(g => [pickKey(g), g]));
        for (const g of b)
            games.set(pickKey(g), g);
        return [...games.values()];
    }
    function pickDialog(items, single) {
        const keys = new Set(items.map(pickKey));
        const rows = lists.map(l => {
            const n = l.games.filter(g => keys.has(pickKey(g))).length;
            return '<label class="book-row"><input type="checkbox" ' + (n === items.length ? 'checked' : n ? 'data-mixed' : '') + '><span>' + h(l.name) + '<small>' + count(l.games.length) + '</small></span></label>';
        });
        const create = t('Новая подборка', 'New playlist');
        popup(items.length ? addTitle() : create, '<form id="pick-form" class="book-picker">' +
            (items.length ? '<strong>' + h(single?.name || count(items.length)) + '</strong>' + (rows.length ? '<div id="book-list">' + rows.join('') + '</div>' : '') : '') +
            '<label>' + (items.length ? create : t('Название', 'Name')) + '<input id="pick-name" maxlength="80" class="full" placeholder="' + t('Например: Любимые игры, Хочу пройти, Для двоих, Игры детства', 'For example: Favorites, Play later, Two-player, Childhood games') + '"></label>' +
            descriptionEditor() +
            '<div class="actions"><button type="button" id="pick-back">' + t('Отмена', 'Cancel') + '</button><button class="primary">' + t('Сохранить', 'Save') + '</button></div></form>');
        const boxes = [...modal.querySelectorAll('#book-list input')];
        for (const box of boxes)
            box.indeterminate = box.hasAttribute('data-mixed');
        const back = () => single ? showGame(single) : cancel();
        el('#pick-back').onclick = back;
        el('#pick-form').onsubmit = e => {
            e.preventDefault();
            const name = el('#pick-name').value.trim();
            if (!name && (!items.length || !boxes.length)) {
                el('#pick-name').focus();
                return;
            }
            if (name && nameBusy(name))
                return;
            const next = lists.map((l, i) => {
                const box = boxes[i];
                if (!box || box.indeterminate)
                    return l;
                return { ...l, games: box.checked ? mergeGames(l.games, items) : l.games.filter(g => !keys.has(pickKey(g))) };
            });
            if (name)
                next.push({ name, games: items, ...readDescriptionEditor() });
            if (persistLists(next)) {
                back();
                say(t('Подборки сохранены', 'Playlists saved'));
            }
        };
    }
    const archiveKey = (g) => JSON.stringify([g.zip, g.bytes, !!g.directory]);
    const sourceKey = (g) => JSON.stringify([g.url, g.xml, g.zip, g.bytes, !!g.directory]);
    const originalLabel = (g) => g.directory ? t('Исходная папка', 'Original folder') : t('Исходный ZIP', 'Original ZIP');
    const localPickerAttr = (g) => g.directory ? 'webkitdirectory multiple' : 'accept=".zip"';
    function originalSource(input, g) {
        try {
            if (!input.files?.length)
                return;
            const source = g.directory ? selectedFolder(input.files) : input.files[0];
            if (source.name === g.zip && source.size === g.bytes)
                return source;
        }
        catch { }
    }
    const sourceTitle = (g) => findSaved(g)?.title || g.title || g.zip;
    let shelf;
    function loadSource(page, g) {
        const key = sourceKey(g), existing = page.cache.get(key);
        if (existing) {
            page.cache.delete(key);
            page.cache.set(key, existing);
            return existing;
        }
        if (page.cache.size >= 8)
            page.cache.delete(page.cache.keys().next().value);
        const job = readPickSource(g, page.signal);
        page.cache.set(key, job);
        return job;
    }
    async function readPickSource(g, signal) {
        const localFile = g.url ? undefined : localArchives.get(archiveKey(g));
        if (!g.url && !localFile)
            fail(originalLabel(g));
        const c = { url: g.url, xml: g.xml, zip: g.zip, remoteZip: g.remoteZip, localFile };
        const s = new Source(c.url, signal, c.zip, localFile);
        await s.loadKnown(c);
        const data = await scan(s, c);
        signal.throwIfAborted();
        return { ...data, title: sourceTitle(g) };
    }
    function showPickSize(label, game) {
        const size = romSize(game.size);
        if (!size || !label.isConnected)
            return;
        const value = document.createElement('span');
        value.className = 'pick-size';
        value.textContent = size;
        label.append(value);
    }
    async function shelfCover(img, page) {
        const g = page.items[Number(img.dataset.pick)];
        const cat = await loadSource(page, g).catch(() => {
            if (img.isConnected)
                img.closest('.card').querySelector('small').textContent = sourceTitle(g) + ' · ' + t('Недоступно', 'Unavailable');
            return undefined;
        });
        if (!cat || !img.isConnected || shelf !== page)
            return;
        const game = cat.games.find(row => row.path === g.path);
        if (!game) {
            img.closest('.card').querySelector('small').textContent = t('Нет в сборнике', 'Missing from collection');
            return;
        }
        const label = img.closest('.card').querySelector('small');
        const description = grid ? '' : await readDescription(cat, game).catch(() => '');
        if (description) {
            const summary = document.createElement('span');
            summary.className = 'rom-desc';
            summary.textContent = description;
            label.after(summary);
        }
        if (needsSize(game)) {
            sizeQueue.push({ label, cat, g: game });
            fillSizes();
        }
        else
            showPickSize(label, game);
        if (!game.cover)
            return;
        const image = await picture(cat, cat.base + game.cover);
        if (!img.isConnected)
            return;
        setPicture(img, image);
        await revealCover(img, game.cover);
    }
    async function openPick(g) {
        const page = shelf;
        if (!g.url && !localArchives.has(archiveKey(g))) {
            popup(originalLabel(g), '<p>' + h(g.zip) + '</p><input type="file" ' + localPickerAttr(g) + ' id="pick-file" class="full">');
            const input = el('#pick-file');
            input.onchange = () => {
                const f = originalSource(input, g);
                if (!f) {
                    input.value = '';
                    listWarning(t('Имя или размер источника не совпадает', 'Source name or size does not match'));
                    return;
                }
                page.cache.delete(sourceKey(g));
                localArchives.set(archiveKey(g), f);
                drawShelf(true);
                void openPick(g);
            };
            return;
        }
        const sig = busy(t('Открываем игру', 'Opening game'));
        try {
            const cat = await loadSource(page, g);
            if (sig.aborted || page !== shelf)
                return;
            const game = cat.games.find(x => x.path === g.path);
            if (!game)
                fail(t('Игра больше не найдена в сборнике', 'Game no longer in this collection'));
            task = undefined;
            page.cat = cat;
            page.active = g;
            showGame(game);
        }
        catch (e) {
            page.cache.delete(sourceKey(g));
            if (!sig.aborted && page === shelf)
                errorPopup(e);
        }
    }
    function nextFolder(xml) {
        const dir = folder(xml);
        return /(?:^|\/)roms\/(.+)\/$/i.exec(dir)?.[1] || leaf(dir.slice(0, -1));
    }
    function nextZipDialog(l) {
        const sources = new Map(l.games.map(g => [sourceKey(g), g]));
        const unsupported = l.games.find(mediaOnly);
        if (unsupported)
            return errorPopup(Error(t('В подборке есть медиа без ROM. Для скачивания нужна сама игра — ', 'Media without a ROM. The game is required for ') + unsupported.name));
        const missing = new Map(l.games.filter(g => !g.url && !localArchives.has(archiveKey(g))).map(g => [archiveKey(g), g]));
        popup('NextUI · ' + l.name, '<p>' + count(l.games.length) + ' · ' + t('В ZIP войдёт вся подборка. Укажите названия папок систем внутри Roms на карте памяти. Список игр появится в Collections.', 'The ZIP includes the entire playlist. Enter your system folder names under Roms on the SD card. The game list goes in Collections.') + '</p>' +
            '<form class="book-picker" id="next-folders">' + [...sources.values()].map(g => '<label>' + h(sourceTitle(g)) + '<input class="full" type="text" required value="' + h(nextFolder(g.xml) || sourceTitle(g)) + '"></label>').join('') +
            [...missing.values()].map(g => '<label>' + originalLabel(g) + ' · ' + h(g.zip) + '<input type="file" class="full" required ' + localPickerAttr(g) + '></label>').join('') +
            '<label class="book-row"><input type="checkbox" checked id="next-art">' + t('Добавить обложки', 'Include covers') + '</label>' +
            '<button class="primary">' + icon('download') + t('Скачать ZIP', 'Download ZIP') + '</button></form>');
        const form = el('#next-folders');
        form.onsubmit = e => {
            e.preventDefault();
            const fields = form.querySelectorAll('input[type=text]');
            const dirs = new Map([...sources.keys()].map((key, i) => [key, fields[i].value.trim()]));
            for (const [i, dir] of [...dirs.values()].entries()) {
                if (!safeCatalogue(dir) || path(dir) !== dir) {
                    fields[i].focus();
                    listWarning(t('Проверьте имя папки системы', 'Check the system folder name'));
                    return;
                }
            }
            const inputs = form.querySelectorAll('input[type=file]');
            for (const [i, [key, g]] of [...missing].entries()) {
                const file = originalSource(inputs[i], g);
                if (!file) {
                    listWarning(originalLabel(g) + ' · ' + g.zip);
                    return;
                }
                localArchives.set(key, file);
            }
            void nextZip(l, dirs, el('#next-art').checked);
        };
    }
    async function nextZip(l, dirs, covers) {
        const clean = l.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim();
        const title = safeCatalogue(clean) ? clean : '_' + clean;
        const name = title + '.zip', signal = busy(t('Проверка файлов', 'Checking files'), true);
        let writer;
        try {
            if (typeof window.showSaveFilePicker === 'function') {
                const handle = await window.showSaveFilePicker({ suggestedName: name });
                signal.throwIfAborted();
                writer = await handle.createWritable();
            }
            const files = [], names = new Set(), lines = new Map();
            const groups = new Map();
            for (const pick of l.games) {
                const key = sourceKey(pick);
                if (!groups.has(key))
                    groups.set(key, []);
                groups.get(key).push(pick);
            }
            for (const [key, picks] of groups) {
                signal.throwIfAborted();
                const first = picks[0], prefix = 'Roms/' + dirs.get(key) + '/';
                el('#status').textContent = sourceTitle(first);
                const cat = await readPickSource(first, signal);
                const byPath = new Map(cat.games.map(g => [g.path, g]));
                const games = picks.map(p => byPath.get(p.path) ?? fail(t('Игра не найдена — ', 'Game not found — ') + p.name));
                const result = await plan(cat, games, { profile: 'NextUI', art: 'boxart', kinds: covers ? ['image'] : [] }, signal, false, true);
                for (const file of result.files) {
                    const dest = prefix + file.name;
                    if (path(dest) !== dest || names.has(norm(dest)))
                        fail(t('Проверьте совпадающие пути — ', 'Check conflicting paths — ') + dest);
                    names.add(norm(dest));
                    files.push({ ...file, name: dest });
                }
                for (const [i, pick] of picks.entries())
                    lines.set(pick, '/' + prefix + result.destinations[i]);
            }
            if (new Set(lines.values()).size !== l.games.length)
                fail(t('В подборке повторяются пути к играм', 'Duplicate game paths in playlist'));
            const text = l.games.map(g => lines.get(g)).join('\n') + '\n';
            files.push({ name: 'Collections/' + title + '.txt', text, size: new TextEncoder().encode(text).length, url: '' });
            signal.throwIfAborted();
            el('#modal-title').textContent = t('Создание ZIP', 'Creating ZIP');
            await pack(files, new Uint8Array(), '', name, signal, writer, true);
            cancel();
            say(t('ZIP сформирован', 'ZIP prepared'));
        }
        catch (e) {
            await writer?.abort().catch(() => { });
            if (signal.aborted)
                return;
            if (e.name === 'AbortError') {
                cancel();
                return;
            }
            errorPopup(e);
        }
    }
    function nextPaths(text) {
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        const paths = lines.map(line => path(line.replace(/^\/Roms\//i, '')));
        if (!lines.length || lines.length > 20000 || lines.some((line, i) => !/^\/Roms\//i.test(line) || !paths[i]))
            throw Error();
        return paths;
    }
    function nextPrefix(cat) {
        const s = cat.s;
        const root = cat.base.match(/^((?:.*\/)?)roms\//i)?.[1] ?? (s.start ? s.start + '/' : '');
        const publicBase = s.yd && !s.remote && s.start ? s.start + '/' : '';
        return root.startsWith(publicBase) ? root : publicBase;
    }
    const availableNext = new WeakMap();
    async function hasNext(cat) {
        const s = cat.s, prefix = nextPrefix(cat);
        let entries;
        if (s.yd && !s.remote) {
            const dir = (await s.list(prefix)).find(f => f.type === 'dir' && norm(f.name) === 'collections');
            if (!dir)
                return false;
            entries = await s.list(dir.path);
        }
        else
            entries = [...s.files.values()];
        const txt = entries.filter(f => f.type === 'file' && f.path.startsWith(prefix) && /^collections\/[^/.][^/]*\.txt$/i.test(f.path.slice(prefix.length)) && path(f.path) && f.size !== 0 && (f.size ?? 0) <= 2 * MiB);
        const map = txt.find(f => norm(f.name) === 'map.txt');
        if (!txt.some(f => f !== map))
            return false;
        const names = map ? await readNames(s, map.path) : new Map();
        for (const f of txt) {
            if (f === map || (names.get(norm(f.name)) || fileStem(f.path)).startsWith('.'))
                continue;
            try {
                nextPaths(await readSmall(s, f.path, 2 * MiB));
                return true;
            }
            catch {
                s.signal.throwIfAborted();
            }
        }
        return false;
    }
    async function showNextImport(cat, bar) {
        let check = availableNext.get(cat);
        if (!check)
            availableNext.set(cat, check = hasNext(cat).catch(() => false));
        if (!await check || cur !== cat || !bar.isConnected)
            return;
        bar.insertAdjacentHTML('beforebegin', '<details><summary>NextUI Collections</summary><button id="next-import">' + t('Импорт подборки', 'Import playlist') + '</button></details>');
        el('#next-import').onclick = () => { if (cur)
            void nextCollections(cur); };
    }
    async function nextCollections(cat) {
        const sig = busy(t('Ищем подборки', 'Looking for collections'));
        try {
            const c = cat.c, s = new Source(c.url, sig, c.zip, c.localFile);
            s.remote = cat.s.remote;
            s.files = cat.s.files;
            s.extraMedia = cat.s.extraMedia;
            s.deferredMedia = cat.s.deferredMedia;
            const prefix = nextPrefix(cat);
            const files = s.yd && !s.remote ? await collectFolder(s, prefix, false) : [...s.files.keys()].filter(p => p.startsWith(prefix));
            const txt = files.filter(p => /^collections\/[^/]+\.txt$/i.test(p.slice(prefix.length)) && norm(leaf(p)) !== 'map.txt' && !!path(p));
            const map = files.find(p => norm(p.slice(prefix.length)) === 'collections/map.txt' && !!path(p));
            const names = map ? await readNames(s, map) : new Map();
            const title = (p) => names.get(norm(leaf(p))) || fileStem(p);
            const choices = txt.filter(p => !leaf(p).startsWith('.') && !title(p).startsWith('.'));
            sig.throwIfAborted();
            popup('NextUI Collections', '<p>' + t('Выберите подборку из сборника или TXT с устройства. Игры сопоставляются по путям внутри Roms.', 'Choose a collection or a local TXT. Games are matched by path under Roms.') + '</p><div class="book-picker">' + choices.map((p, i) => '<button data-next="' + i + '">' + h(title(p)) + '</button>').join('') + '<input class="full" type="file" accept=".txt" id="next-file"></div>');
            async function load(name, read) {
                try {
                    modal.querySelector('.book-picker').innerHTML = icon('loader-circle');
                    const paths = nextPaths(await read());
                    const lookup = new Map(), wanted = new Set(paths.map(norm));
                    const directories = new Set();
                    for (const p of paths) {
                        const parts = p.split('/');
                        if (p.length > 8192 || parts.length > 64)
                            throw Error();
                        for (let i = 1; i < parts.length; i++)
                            directories.add(norm(parts.slice(0, i).join('/')));
                    }
                    const candidates = new Set([c.xml, ...fileLists(files, prefix)]);
                    for (const xml of candidates) {
                        const dir = nextFolder(xml);
                        if (!dir || !directories.has(norm(dir)))
                            continue;
                        const item = { ...c, xml };
                        const other = xml === c.xml ? cat : { ...await scan(s, item), title: dir };
                        for (const g of other.games) {
                            const key = norm(dir + '/' + g.path);
                            if (wanted.has(key))
                                lookup.set(key, lookup.has(key) ? null : toPick(other, g));
                        }
                    }
                    const games = paths.map(p => lookup.get(norm(p))).filter((g) => !!g);
                    sig.throwIfAborted();
                    if (!games.length) {
                        errorPopup(Error(t('Пути не совпали с играми сборника.', 'No paths matched the collection.')));
                        return;
                    }
                    const l = { name: name.trim().slice(0, 80) || 'NextUI', games: mergeGames([], games) };
                    transferLists([l], true);
                    if (games.length < paths.length)
                        listWarning(t('Пропущено путей без точного совпадения: ', 'Unmatched paths skipped: ') + (paths.length - games.length));
                }
                catch {
                    if (!sig.aborted)
                        errorPopup(Error(t('Проверьте формат TXT и доступность исходных игр.', 'Check TXT format and source availability.')));
                }
            }
            modal.querySelectorAll('[data-next]').forEach((b, i) => b.onclick = () => load(title(choices[i]), () => readSmall(s, choices[i], 2 * MiB)));
            const input = el('#next-file');
            input.onchange = () => {
                const f = input.files?.[0];
                if (!f)
                    return;
                if (f.size > 2 * MiB) {
                    listWarning(t('Допустимо до 2 МБ', 'Maximum 2 MB'));
                    return;
                }
                void load(fileStem(f.name), () => f.text());
            };
        }
        catch (e) {
            if (!sig.aborted)
                errorPopup(e);
        }
    }
    function questionActions(action, id) {
        return `<div class="actions question-actions"><button type="button" class="question-cancel" autofocus>${t('Отмена', 'Cancel')}</button><button type="button" class="primary" id="${id}">${h(action)}</button></div>`;
    }
    function linkQuestion(title, body, action, id = 'read-share') {
        popup(title, body + questionActions(action, id));
        modal.querySelector('.question-cancel').onclick = cancel;
    }
    function confirmRemoval(title, message, action = t('Удалить', 'Delete')) {
        const box = document.createElement('dialog');
        box.setAttribute('aria-labelledby', 'removal-title');
        box.setAttribute('aria-describedby', 'removal-message');
        box.innerHTML = `<div class="section modal-head"><h3 id="removal-title">${h(title)}</h3><button type="button" class="square" aria-label="${t('Закрыть', 'Close')}">${icon('x')}</button></div><p id="removal-message">${h(message)}</p>${questionActions(action, 'confirm-removal')}`;
        document.body.append(box);
        return new Promise(resolve => {
            const dismiss = () => box.close();
            const parent = modal.open ? modal : undefined;
            parent?.addEventListener('close', dismiss);
            window.addEventListener('popstate', dismiss);
            box.querySelector('.square').onclick = dismiss;
            box.querySelector('.question-cancel').onclick = dismiss;
            box.querySelector('#confirm-removal').onclick = () => box.close('yes');
            box.onclose = () => {
                parent?.removeEventListener('close', dismiss);
                window.removeEventListener('popstate', dismiss);
                box.remove();
                resolve(box.returnValue === 'yes' && (!parent || parent.open));
            };
            closeOnBackdrop(box, dismiss);
            box.showModal();
        });
    }
    function editPlaylist(i) {
        const l = lists[i];
        popup(t('Настройки подборки', 'Playlist settings'), '<form class="book-picker" id="rename-list"><label>' + t('Название', 'Name') + '<input class="full" maxlength="80" required value="' + h(l.name) + '"></label>' + descriptionEditor(l) + '<small>' + count(l.games.length) + '</small><div class="actions"><button type="button" id="remove-list">' + icon('trash-2') + t('Удалить', 'Delete') + '</button><button class="primary">' + t('Сохранить', 'Save') + '</button></div></form>');
        el('#rename-list').onsubmit = e => {
            e.preventDefault();
            const name = el('#rename-list input').value.trim();
            if (name && !nameBusy(name, i) && persistLists(lists.map(x => x === l ? { ...l, name, ...readDescriptionEditor() } : x))) {
                cancel();
                if (shelf) {
                    el('.heading h2').textContent = name;
                    updateDescriptionLine(lists[shelf.index]);
                }
            }
        };
        el('#remove-list').onclick = async () => {
            if (await confirmRemoval(t('Удалить подборку?', 'Delete playlist?'), t('Подборка «', 'Playlist “') + l.name + t('» будет удалена. Файлы игр останутся на месте.', '” will be deleted. Game files will be kept.')) && lists.includes(l) && persistLists(lists.filter(x => x !== l))) {
                if (shelf)
                    shelf.dirty = false;
                cancel();
                if (shelf)
                    history.back();
            }
        };
    }
    async function removePick(g) {
        const page = shelf, l = lists[page.index];
        if (!await confirmRemoval(t('Убрать игру из подборки?', 'Remove game from playlist?'), t('«', '“') + g.name + t('» исчезнет из подборки «', '” will be removed from “') + l.name + t('».', '”.'), t('Убрать', 'Remove')) || page !== shelf || lists[page.index] !== l)
            return;
        if (persistLists(lists.map(x => x === l ? { ...l, games: l.games.filter(p => pickKey(p) !== pickKey(g)) } : x))) {
            page.dirty = false;
            cancel();
            drawShelf(true);
        }
    }
    function viewList(i, redraw = false) {
        homeY = scrollY;
        shelf = { index: i, signal: fresh(), cache: new Map(), items: [], limit: 0 };
        if (!redraw)
            history.pushState({ playlist: true }, '');
        chrome();
        app.className = 'container catalog shelf';
        document.body.classList.add('inCatalog');
        app.innerHTML = '<button class="back" data-a="back">' + icon('arrow-left') + listTitle() + '</button>' +
            '<div class="heading"><h2>' + h(lists[i].name) + '</h2><span></span><div class="tools">' + (lists[i].games.length ? btn('next-zip', 'download', t('Скачать для NextUI', 'Download for NextUI')) + shareButton('list') : '') + btn('reload-list', 'refresh-cw', t('Обновить', 'Refresh')) + btn('edit-list:' + i, 'settings-2', t('Редактировать', 'Edit')) + '</div></div>' + descriptionLine(lists[i]) +
            '<div class="filters"><div class="input">' + icon('search') + '<input type="search" id="q" placeholder="' + t('Поиск по играм', 'Search games') + '"></div>' +
            '<select id="origin" aria-label="' + t('Сборник', 'Collection') + '"></select>' +
            '<select id="sort" aria-label="' + t('Сортировка', 'Sort') + '"><option value="orig">' + t('По порядку', 'Date added') + '</option><option value="name">' + t('По названию', 'Name') + '</option></select>' +
            '<div class="views">' + btn('list', 'list', t('Список', 'List')) + btn('grid', 'layout-grid', t('Плитка', 'Grid')) + '</div></div><div id="games"></div>';
        el('#q').oninput = () => drawShelf();
        el('#origin').onchange = () => drawShelf();
        el('#sort').onchange = () => drawShelf();
        drawShelf();
        scrollTo(0, 0);
    }
    function drawShelf(keep = false) {
        const page = shelf, games = lists[page.index].games, origin = el('#origin');
        const sources = new Map(games.map(g => [sourceKey(g), sourceTitle(g)]));
        const prior = origin.value;
        origin.replaceChildren(new Option(t('Все сборники', 'All collections'), ''));
        for (const [key, name] of sources)
            origin.add(new Option(name, key));
        origin.value = sources.has(prior) ? prior : '';
        const rows = games.filter(g => !origin.value || sourceKey(g) === origin.value);
        if (el('#sort').value === 'name') {
            const cmp = new Intl.Collator(ru ? 'ru' : 'en', { numeric: true });
            rows.sort((a, b) => cmp.compare(a.name, b.name));
        }
        page.items = ranked(rows, el('#q').value);
        el('.heading span').textContent = count(games.length);
        for (const mode of ['list', 'grid']) {
            const b = el('[data-a="' + mode + '"]'), on = mode === (grid ? 'grid' : 'list');
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', String(on));
        }
        observer.disconnect();
        covers = [];
        const host = el('#games');
        host.className = grid ? 'grid' : 'rows';
        host.replaceChildren();
        const n = keep ? Math.max(page.limit, 45) : 45;
        page.limit = 0;
        if (page.items.length)
            morePicks(n);
        else
            host.textContent = games.length ? t('Игр не найдено', 'No games found') : t('Нажмите звезду в карточке игры, чтобы добавить её в подборку.', 'Tap the star on a game to add it to this playlist.');
    }
    // Derive the placeholder from the ROM path so sorting and playlists keep its color.
    function artStart(p) {
        const hues = [222, 19, 336, 142, 194, 258, 164, 36];
        const hue = hues[Math.imul(hashText(norm(p)), 0x9e3779b1) >>> 29];
        return '<span class="art" style="--art-hue:' + hue + '">';
    }
    function morePicks(n = 45) {
        const page = shelf, host = el('#games');
        host.querySelector('.more')?.remove();
        const end = Math.min(page.items.length, page.limit + n);
        for (; page.limit < end; page.limit++) {
            const i = page.limit, g = page.items[i], row = document.createElement('article');
            const local = !g.url && !localArchives.has(archiveKey(g));
            row.className = 'game';
            row.innerHTML = '<button class="card" data-a="open-pick:' + i + '">' + artStart(g.path) + icon(local ? 'folder-open' : 'gamepad-2') + (local ? '' : '<img alt="" data-pick="' + i + '">') + '</span><span class="caption"><b>' + h(g.name) + '</b><small class="pick-meta"><span>' + h(sourceTitle(g)) + (local ? ' · ' + (g.directory ? t('Папка', 'Folder') : 'ZIP') : '') + '</span></small></span></button>' + btn('unpick:' + i, 'x', t('Убрать из подборки', 'Remove from playlist') + ' · ' + g.name);
            host.append(row);
            const img = row.querySelector('img');
            if (img)
                observer.observe(img);
        }
        if (end < page.items.length)
            host.insertAdjacentHTML('beforeend', '<button class="more" data-a="more">' + t('Показать ещё', 'Show more') + ' · ' + end + ' / ' + page.items.length + '</button>');
    }
    function importLists(data) {
        if (!Array.isArray(data) || !data.length)
            throw Error();
        return data.map((record) => {
            const { name, games } = record;
            if (typeof name !== 'string' || !name.trim() || name.length > 80 || !Array.isArray(games))
                throw Error();
            return { name: name.trim(), ...descriptionFields(record), games: games.map(g => {
                    const { url, zip, xml, bytes, title, name, path: p, remoteZip } = g;
                    if (![url, zip, xml, title, name, p].every(s => typeof s === 'string' && s.length <= 8192) || !p || path(p) !== p || !validListRef(xml, remoteZip === true, !url) || (zip && path(zip) !== zip) || typeof remoteZip !== 'boolean')
                        throw Error();
                    if (url) {
                        const u = new URL(url);
                        if (u.protocol !== 'https:' || u.username || u.password || bytes !== undefined)
                            throw Error();
                        const src = new Source(url, new AbortController().signal, zip);
                        if (!src.ia && !src.yd && !remoteZip || src.ia && remoteZip)
                            throw Error();
                    }
                    else if (!zip || !Number.isSafeInteger(bytes) || !bytes || bytes < 0 || remoteZip)
                        throw Error();
                    return { url, zip, xml, bytes, title, name, path: p, remoteZip, directory: !url && g.directory === true || undefined };
                }) };
        });
    }
    const shareLabel = () => t('Поделиться', 'Share');
    const shareButton = (type) => btn('share-' + type, 'link-2', shareLabel());
    const shareRoot = () => location.origin + location.pathname + '#';
    function packedLink(data) {
        const bytes = fflate.deflateSync(new TextEncoder().encode(JSON.stringify(data)));
        if (bytes.length > 1470)
            return '';
        return shareRoot() + 'playlist/' + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    }
    // Keep the public source distinct from the folder containing its game list.
    // A root link with psx/gamelist.xml must still match the original bookmark.
    const gameSuffix = /\/game\/([a-z0-9]+-[a-z0-9]+)$/;
    // Compact only exact muOS folder names. Other layouts keep the original list path.
    const muShareNames = new Map([
        ['psx', 'Sony PlayStation'], ['gba', 'Nintendo Game Boy Advance'], ['gbc', 'Nintendo Game Boy Color'],
        ['gb', 'Nintendo Game Boy'], ['nes', 'Nintendo NES - Famicom'], ['snes', 'Nintendo SNES - SFC'],
        ['megadrive', 'Sega Mega Drive - Genesis'], ['atari2600', 'Atari 2600'], ['nds', 'Nintendo DS'],
        ['n64', 'Nintendo N64'], ['saturn', 'Sega Saturn'], ['psp', 'Sony PlayStation Portable']
    ]);
    const muSharePath = (name) => 'MUOS/info/catalogue/' + name + '/@muos';
    // Escape each segment once, preserving the original spelling of signed URLs.
    function shareAddress(url) {
        const address = enc(url.replace(/^https:\/\//i, ''));
        return address.replace(gameSuffix, '/%67ame/$1');
    }
    function externalRoute(c, q) {
        const mega = /^https:\/\/(www\.)?mega\.nz\/file\/([\w-]{8})(\/?)#([\w-]{43})$/.exec(c.url);
        const git = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/archive\/refs\/(heads|tags)\/([^?#]+)\.zip$/.exec(c.url);
        let route, zip, xml = 'gamelist.xml';
        if (mega) {
            route = 'mega/' + mega[2] + '/' + mega[4];
            zip = mega[2] + '.zip';
            if (mega[1])
                q.set('www', '1');
            if (mega[3])
                q.set('slash', '1');
            for (const [code, name] of muShareNames) {
                if (c.xml === muSharePath(name)) {
                    route += '/' + code;
                    xml = c.xml;
                    break;
                }
            }
        }
        else if (git) {
            route = 'github/' + git[1] + '/' + encodeURIComponent(git[3]);
            zip = '';
            if (git[2] === 'heads')
                q.set('branch', '1');
        }
        else {
            route = 'zip/' + shareAddress(c.url);
            zip = zipName(c.url);
        }
        if (c.xml !== xml) {
            if (fromFiles(c)) {
                const dir = folder(c.xml).slice(0, -1);
                if (dir)
                    q.set('files', dir);
            }
            else
                q.set('list', c.xml);
        }
        if (c.zip !== zip)
            q.set('zip', c.zip);
        return route;
    }
    function readExternalLink(route, q) {
        const [kind, ...parts] = route.split('/');
        const token = kind === 'github' && parts.length === 3 ? undefined : gameSuffix.exec(route)?.[1];
        if (token)
            parts.splice(-2);
        let url, zip, xml = 'gamelist.xml';
        if (kind === 'mega') {
            const [id, key, code] = parts;
            if (parts.length < 2 || parts.length > 3 || !/^[\w-]{8}$/.test(id) || !/^[\w-]{43}$/.test(key))
                throw Error();
            url = 'https://' + (q.has('www') ? 'www.' : '') + 'mega.nz/file/' + id + (q.has('slash') ? '/' : '') + '#' + key;
            zip = id + '.zip';
            if (parts.length === 3) {
                const name = muShareNames.get(code);
                if (!name || q.has('list') || q.has('files'))
                    throw Error();
                xml = muSharePath(name);
            }
        }
        else if (kind === 'github') {
            const [owner, repo, value] = parts;
            if (parts.length !== 3 || !value || ![owner, repo].every(x => /^[\w.-]+$/.test(x) && path(x) === x))
                throw Error();
            const ref = decodeURIComponent(value);
            if (!ref || /[?#]/.test(ref) || path(decodeURIComponent(ref)) !== decodeURIComponent(ref))
                throw Error();
            url = 'https://github.com/' + owner + '/' + repo + '/archive/refs/' + (q.has('branch') ? 'heads/' : 'tags/') + ref + '.zip';
            zip = '';
        }
        else {
            if (!parts[0] || !parts[0].trim())
                throw Error();
            url = 'https://' + decodeURIComponent(parts.join('/'));
            zip = zipName(url);
        }
        const files = q.get('files');
        if (files !== null) {
            if (!files || q.has('list'))
                throw Error();
            xml = (files === '.' ? '' : files + '/') + virtualList;
        }
        if (token && q.has('game'))
            throw Error();
        return { autoList: !q.has('list') && xml === 'gamelist.xml', url, xml: q.get('list') ?? xml, zip: q.get('zip') ?? zip, remoteZip: true, path: q.get('game') ?? undefined, token, description: cleanDescription(q.get('description')) };
    }
    function shortLink(c, g) {
        const q = new URLSearchParams();
        const disk = /^https:\/\/disk\.yandex\.ru\/d\/([\w-]+)(\/[^?#]*)?$/.exec(c.url);
        const item = /^https:\/\/archive\.org\/details\/([\w.-]+)$/.exec(c.url)?.[1];
        let route = '';
        if (disk || item) {
            route = disk ? 'yandex/' + disk[1] : 'archive/' + item;
            const dir = folder(c.xml).slice(0, -1);
            const list = leaf(c.xml);
            if (gameSuffix.test('/' + dir))
                q.set('list', c.xml);
            else {
                if (dir)
                    route += '/' + enc(dir);
                if (list !== 'gamelist.xml' && !fromFiles(c))
                    q.set('list', list);
            }
            const child = disk?.[2]?.slice(1);
            if (child && c.remoteZip && decodeURIComponent(child) === c.zip && enc(c.zip) === child) {
                q.set('file', c.zip);
            }
            else {
                if (child)
                    q.set('source', child);
                if (c.zip)
                    q.set('zip', c.zip);
                if (c.remoteZip)
                    q.set('remote', '1');
            }
        }
        else {
            route = externalRoute(c, q);
        }
        if (g) {
            const token = gameToken(g.path);
            const unique = currentCatalog()?.games.filter(other => gameToken(other.path) === token).length === 1;
            if (unique)
                route += '/game/' + token;
            else
                q.set('game', g.path);
        }
        if (!g) {
            const description = publicDescription(collectionDescription(c));
            if (description)
                q.set('description', description);
        }
        const args = q.toString();
        return shareRoot() + route + (args ? '?' + args : '');
    }
    function gameToken(p) {
        let a = 2166136261, b = 5381;
        for (let i = 0; i < p.length; i++) {
            a = Math.imul(a ^ p.charCodeAt(i), 16777619);
            b = Math.imul(b, 33) ^ p.charCodeAt(i);
        }
        return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
    }
    function publishedLink(url) {
        const key = /^https:\/\/disk\.yandex\.ru\/d\/([\w-]+)$/.exec(url)?.[1];
        return shareRoot() + 'playlist/' + (key ? 'yandex/' + key : 'json/' + shareAddress(url));
    }
    function readCatalogLink(route, q) {
        const [kind, key, ...dirs] = route.split('/');
        const token = gameSuffix.exec('/' + dirs.join('/'))?.[1];
        if (token)
            dirs.splice(-2);
        const disk = kind === 'yandex';
        if (!key || !(disk ? /^[\w-]+$/ : /^[\w.-]+$/).test(key) || key === '.' || key === '..')
            throw Error();
        const file = q.get('file');
        if (file !== null && (!disk || !file || path(file) !== file || q.has('source') || q.has('zip') || q.has('remote')))
            throw Error();
        const source = file ? enc(file) : q.get('source') || '';
        if (source && (!disk || /[?#]/.test(source) || path(decodeURIComponent(source)) !== decodeURIComponent(source)))
            throw Error();
        const url = disk ? 'https://disk.yandex.ru/d/' + key + (source ? '/' + source : '') : 'https://archive.org/details/' + key;
        const list = q.get('list') ?? 'gamelist.xml';
        const xml = [...dirs.map(d => decodeURIComponent(d)), list].join('/');
        if (token && q.has('game'))
            throw Error();
        return { autoList: !q.has('list'), url, xml, zip: file || q.get('zip') || '', remoteZip: !!file || q.get('remote') === '1', path: q.get('game') ?? undefined, token, description: cleanDescription(q.get('description')) };
    }
    function decodeShare(raw) {
        if (raw.startsWith('ssc1='))
            return JSON.parse(decodeURIComponent(raw.slice(5)));
        if (raw.startsWith('playlist/')) {
            const value = raw.slice('playlist/'.length);
            if (value.startsWith('json/'))
                return { published: 'https://' + decodeURIComponent(value.slice(5)) };
            if (/^yandex\/[\w-]+$/.test(value))
                return { published: 'https://disk.yandex.ru/d/' + value.slice(7) };
            if (!/^[\w-]+$/.test(value))
                throw Error();
            raw = 's/' + value;
        }
        const [route, args] = raw.split('?'), kind = route.slice(0, 1), key = route.slice(2);
        if (raw.split('?').length > 2)
            throw Error();
        if (/^(mega|github|zip)\//.test(route))
            return readExternalLink(route, new URLSearchParams(args));
        if (/^(yandex|archive)\//.test(route)) {
            return readCatalogLink(route, new URLSearchParams(args));
        }
        if (!key || route[1] !== '/')
            throw Error();
        if (kind === 's') {
            if (key.length > 2000 || !/^[\w-]+$/.test(key))
                throw Error();
            const buf = Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
            const result = fflate.inflateSync(buf, { out: new Uint8Array(256 * 1024 + 1) });
            if (result.length > 256 * 1024)
                throw Error();
            const data = JSON.parse(new TextDecoder().decode(result));
            if (data?.format !== 'ssc-playlists-1')
                throw Error();
            return data;
        }
        if (kind === 'j')
            return { published: decodeURIComponent(key) };
        if (kind === 'p' && /^[\w-]+$/.test(key))
            return { published: 'https://disk.yandex.ru/d/' + key };
        const q = new URLSearchParams(args);
        let url = '';
        if (kind === 'y' && /^[\w-]+(?:\/.*)?$/.test(key))
            url = 'https://disk.yandex.ru/d/' + key;
        else if (kind === 'a' && /^[\w.-]+$/.test(key))
            url = 'https://archive.org/details/' + key;
        else if (kind === 'z')
            url = decodeURIComponent(key);
        else
            throw Error();
        const src = new Source(url, new AbortController().signal), remoteZip = q.get('r') === '1';
        const xml = q.get('l') ?? ((src.start && !remoteZip ? src.start + '/' : '') + 'gamelist.xml');
        const token = q.get('i') ?? undefined;
        if (token !== undefined && (!/^[a-z0-9]+-[a-z0-9]+$/.test(token) || q.has('g')))
            throw Error();
        return { url, xml, zip: q.get('z') || '', remoteZip, path: q.get('g') ?? undefined, token };
    }
    const badShare = () => t('Некорректная ссылка или файл подборки', 'Invalid shared link or playlist file');
    function shareDialog(c, g, l) {
        const d = document.createElement('dialog');
        d.setAttribute('aria-labelledby', 'share-heading');
        const local = l?.games.some(p => !p.url);
        const packet = l ? { format: 'ssc-playlists-1', lists: [{ name: l.name, games: l.games, ...shareDescription(l) }] } : undefined;
        const file = packet ? new Blob([JSON.stringify(packet)], { type: 'application/json' }) : undefined;
        let link = '';
        if (c)
            link = shortLink(c, g);
        if (packet && !local && file.size <= 256 * 1024) {
            const short = packedLink(packet);
            if (short.length <= 2000)
                link = short;
        }
        if (link.length > 32768) {
            say(badShare());
            return;
        }
        const publish = l && !local && file.size <= 8 * MiB;
        d.innerHTML = `<div class="section"><h3 id="share-heading">${shareLabel()}</h3><button class="square" aria-label="${t('Закрыть', 'Close')}">${icon('x')}</button></div>
 <p>${h(l?.name || g?.name || c?.title || cur?.title)}</p>
 <div class="book-picker">
 ${local ? `<small>${t('Для локальных игр получателю понадобится исходная папка или ZIP. Передайте подборку файлом.', 'Local games require the original folder or ZIP. Send the playlist file.')}</small>` : ''}
 <div id="share-output" ${link ? '' : 'hidden'}>
 <small>${l ? t('По ссылке откроется подборка игр.', 'The link opens the playlist.') :
            g ? t('По ссылке откроется карточка игры.', 'The link opens the game details.') :
                t('По ссылке откроется сборник в режиме каталога.', 'The link opens the collection in catalog view.')}</small>
 <input class="full" readonly aria-label="${shareLabel()}"><div class="actions"><button id="copy-share" class="primary">${t('Копировать ссылку', 'Copy link')}</button>${typeof navigator.share === 'function' ? '<button id="native-share">' + shareLabel() + '</button>' : ''}</div></div>
 ${file && file.size <= 8 * MiB ? '<button id="share-file">' + icon('download') + t('Скачать JSON', 'Download JSON') + '</button>' : ''}
 ${file && file.size > 8 * MiB ? t('Подборка больше 8 МБ. Разделите её на части.', 'Playlist exceeds 8 MB. Split it into parts.') : ''}
 ${publish ? `<details ${link ? '' : 'open'}><summary>${t('Ссылка на опубликованный JSON', 'Link to published JSON')}</summary>
 <p>${t('Разместите скачанный JSON на Яндекс Диске и вставьте публичную ссылку на файл. Подойдёт и прямой HTTPS-адрес с разрешённым CORS.', 'Publish the downloaded JSON on Yandex Disk and paste the public file link, or use a direct HTTPS URL with CORS enabled.')}</p>
 <input type="url" class="full" placeholder="https://" aria-label="JSON URL"><button id="make-share" class="full">${t('Создать ссылку', 'Create link')}</button></details>` : ''}
 <small role="status"></small></div>`;
        document.body.append(d);
        const out = d.querySelector('input[readonly]'), notice = d.querySelector('small[role]');
        out.value = link;
        d.querySelector('button').onclick = () => d.close();
        d.onclose = () => d.remove();
        d.querySelector('#copy-share').onclick = async () => {
            try {
                await navigator.clipboard.writeText(out.value);
                notice.textContent = t('Ссылка скопирована', 'Link copied');
            }
            catch {
                out.focus();
                out.select();
                notice.textContent = t('Скопируйте выделенную ссылку', 'Copy the selected link');
            }
        };
        const native = d.querySelector('#native-share');
        if (native)
            native.onclick = async () => { try {
                await navigator.share({ url: out.value });
            }
            catch (e) {
                if (e.name !== 'AbortError')
                    notice.textContent = errorText(e);
            } };
        const save = d.querySelector('#share-file');
        if (save && file)
            save.onclick = () => saveBlob(file, 'Save-Sync-Playlists.json');
        if (publish)
            d.querySelector('#make-share').onclick = () => {
                const url = d.querySelector('input[type=url]').value.trim();
                try {
                    checkPublished(url);
                    const next = publishedLink(url);
                    if (next.length > 32768)
                        throw Error();
                    out.value = next;
                    out.parentElement.hidden = false;
                    notice.textContent = '';
                    out.focus();
                }
                catch {
                    notice.textContent = badShare();
                }
            };
        closeOnBackdrop(d, () => d.close());
        d.showModal();
    }
    function checkPublished(url) {
        if (typeof url !== 'string' || url.length > 8192)
            throw Error();
        const u = new URL(url);
        if (u.protocol !== 'https:' || u.username || u.password || u.port)
            throw Error();
        return u;
    }
    function receiveLists(packet) {
        if (packet?.format !== 'ssc-playlists-1' || packet.lists?.length !== 1)
            throw Error();
        const [l] = importLists(packet.lists);
        if (!l.games.length || l.games.some(g => !g.url))
            throw Error();
        const hosts = [...new Set(l.games.map(g => new URL(g.url).hostname))];
        linkQuestion(l.name, '<p>' + count(l.games.length) + ' · ' + h(hosts.join(', ')) + '</p><small>' + t('Сохранить отдельную копию и загрузить данные игр из указанных источников?', 'Save a separate copy and load game data from the listed sources?') + '</small>', t('Сохранить и открыть', 'Save and open'), 'accept-share');
        el('#accept-share').onclick = () => {
            let name = l.name;
            for (let n = 2; lists.some(item => norm(item.name) === norm(name)); n++) {
                const suffix = ' (' + n + ')';
                name = l.name.slice(0, 80 - suffix.length) + suffix;
            }
            if (persistLists([...lists, { name, games: mergeGames([], l.games), ...shareDescription(l) }])) {
                cancel();
                viewList(lists.length - 1);
            }
        };
    }
    async function publishedList(url) {
        const signal = busy(t('Читаем подборку', 'Reading playlist'));
        try {
            let direct = url;
            if (isYD(url)) {
                const s = new Source(url, signal);
                const q = new URLSearchParams({ public_key: s.key });
                if (s.start)
                    q.set('path', '/' + s.start);
                direct = (await s.json(api + '/download?' + q)).href;
                checkPublished(direct);
            }
            const response = await request(direct, signal), reader = response.body?.getReader();
            if (!reader)
                throw Error();
            const chunks = [], max = 8 * MiB;
            let size = 0;
            for (;;) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                if ((size += value.length) > max) {
                    await reader.cancel();
                    throw Error();
                }
                chunks.push(new Uint8Array(value));
            }
            const json = await new Blob(chunks).text();
            signal.throwIfAborted();
            receiveLists(JSON.parse(json));
        }
        catch {
            if (!signal.aborted)
                errorPopup(Error(t('Проверьте доступ к JSON, формат подборки и размер до 8 МБ.', 'Check JSON access, playlist format and the 8 MB limit.')));
        }
    }
    function sharedRoute() {
        if (!/^#(?:ssc1=|(?:yandex|archive|mega|github|zip|playlist|[yazpsj])\/)/.test(location.hash))
            return;
        const raw = location.hash.slice(1);
        history.replaceState(history.state, '', location.pathname + location.search);
        receiveLink(raw);
    }
    function receiveLink(raw) {
        try {
            if (raw.length > 32768)
                throw Error();
            const data = decodeShare(raw);
            if (data.format)
                return receiveLists(data);
            if (data.published) {
                const u = checkPublished(data.published);
                linkQuestion(t('Открыть подборку?', 'Open playlist?'), '<p>' + h(u.href) + '</p>', t('Проверить файл', 'Check file'));
                el('#read-share').onclick = () => void publishedList(u.href);
                return;
            }
            const { url, xml, zip, remoteZip, path: p } = data;
            if (!url || p !== undefined && (!p || typeof p !== 'string'))
                throw Error();
            importLists([{ name: 'link', games: [{ url, xml, zip, remoteZip, path: p ?? 'index', title: '', name: '' }] }]);
            const open = () => void openURL(url, { url, xml, zip, remoteZip, sharedDescription: cleanDescription(data.description) }, undefined, p, raw.startsWith('ssc1=') ? undefined : data.token, undefined, undefined, data.autoList === true);
            if (isIA(url) || isYD(url))
                open();
            else {
                linkQuestion(t('Открыть внешний ZIP?', 'Open external ZIP?'), '<p>' + h(url) + '</p>', t('Открыть', 'Open'));
                el('#read-share').onclick = open;
            }
        }
        catch {
            errorPopup(Error(badShare()));
        }
    }
    function transferLists(data, incoming = false) {
        const action = incoming ? t('Импортировать', 'Import') : t('Экспортировать JSON', 'Export JSON');
        popup(incoming ? listTitle() : t('Экспорт подборок', 'Export playlists'), '<div class="book-picker"><small>' + (incoming ? t('Одноимённые подборки объединятся.', 'Matching playlists will be merged.') : t('В JSON сохранятся описания (в том числе скрытые), ссылки на сборники и пути к играм.', 'JSON includes descriptions (including hidden ones), collection URLs and game paths.')) +
            '</small><div id="book-list">' + data.map(l => '<label class="book-row"><input type="checkbox" checked><span>' + h(l.name) + '<small>' + count(l.games.length) + '</small></span></label>').join('') + '</div><button class="primary" id="commit-lists">' + action + '</button></div>');
        const boxes = [...modal.querySelectorAll('#book-list input')];
        const button = el('#commit-lists');
        const selectedLists = () => data.filter((_, i) => boxes[i].checked);
        el('#book-list').onchange = () => button.disabled = !boxes.some(b => b.checked);
        button.onclick = () => {
            const chosen = selectedLists();
            if (incoming) {
                const next = lists.slice();
                for (const l of chosen) {
                    const i = next.findIndex(x => norm(x.name) === norm(l.name));
                    if (i < 0)
                        next.push({ ...l, games: mergeGames([], l.games) });
                    else
                        next[i] = { ...next[i], games: mergeGames(next[i].games, l.games) };
                }
                if (!persistLists(next))
                    return;
                say(t('Подборки импортированы', 'Playlists imported'));
            }
            else {
                const blob = new Blob([JSON.stringify({ format: 'ssc-playlists-1', lists: chosen })], { type: 'application/json' });
                if (blob.size > 8 * MiB) {
                    listWarning(t('Выберите меньше подборок', 'Choose fewer playlists'));
                    return;
                }
                saveBlob(blob, 'Save-Sync-Playlists.json');
            }
            cancel();
        };
    }
    function home() {
        const returning = !!cur || !!shelf;
        shelf = undefined;
        observer.disconnect();
        covers = [];
        fresh();
        cur = null;
        selected.clear();
        cancel();
        app.className = 'container home';
        document.body.classList.remove('inCatalog');
        chrome();
        app.innerHTML = `<section class="hero"><h2>${t('Открыть сборник', 'Open a collection')}</h2>
 <p>${t('Вставьте публичную ссылку на Яндекс Диск, Internet Archive, MEGA или ZIP', 'Paste a public Yandex Disk, Internet Archive, MEGA or ZIP link')}</p>
 <form id="open"><label class="input">${icon('link-2')}<input autocomplete="off" type="url" required id="url" aria-label="URL" placeholder="${t('Публичная ссылка', 'Public link')}">${btn('paste', 'clipboard', t('Вставить', 'Paste'))}</label>
 <button class="primary">${t('Открыть', 'Open')} ${icon('arrow-right')}</button></form>
 <div class="local-zip">
 <button type="button" class="local-picker" data-a="device" aria-haspopup="dialog">${icon('folder-open')}${t('Открыть с устройства', 'Open from device')}</button>
 <input id="local-folder" type="file" webkitdirectory multiple hidden>
 <input id="local-zip" type="file" accept=".zip,application/zip,application/x-zip-compressed" hidden>
 </div></section>
 <div class="section"><h3>${icon('star')} ${t('Мои сборники', 'My collections')}</h3><div class="book-tools">${saved.length ? btn('find-books', 'search', t('Поиск по сборникам', 'Search collections')) : ''}${btn('backup', 'library-big', t('Перенос закладок и подборок', 'Transfer bookmarks and playlists'))}${saved.length ? btn('watch', 'refresh-cw', t('Проверить все сборники', 'Check all collections')) : ''}</div></div>
 <div class="saved" id="books">${tiles()}</div>
 ${saved.length ? '' : `<div class="empty"><span class="library">${icon('library-big')}</span><div><b>${t('Здесь будут ваши сборники', 'Your collections will appear here')}</b><p>${t('Откройте ссылку и нажмите на закладку в каталоге.', 'Open a link and use the bookmark in the catalog.')}</p></div></div>`}
 <section id="playlists">${listTiles()}</section>
 <details><summary>${t('Какие ссылки подойдут?', 'Which links work?')}</summary><p>${t('Подойдут публичная папка Яндекс Диска, сборник Internet Archive или ссылка на ZIP, в том числе MEGA и архивы публичных веток и тегов GitHub.', 'Open a public Yandex Disk folder, an Internet Archive item, or a ZIP link, including MEGA and public GitHub branch or tag archives.')}</p>
 <p>${t('Архивы MUOS/info/catalogue можно открыть отдельно.', 'Open MUOS/info/catalogue archives directly.')}</p>
 <p>${t('Если gamelist.xml нет, список составляется по именам ROM. Если списков несколько, можно выбрать нужный.', 'Without gamelist.xml, ROM filenames are used. If there are several lists, you can choose one.')}</p>
 <p>${t('ZIP на Яндекс Диске и по прямой HTTPS-ссылке читается по частям, если хостинг это поддерживает.', 'ZIP files on Yandex Disk or at direct HTTPS links are read in parts if the host supports it.')}</p>
 <p>${t('Закладки хранятся в этом браузере и позволяют отслеживать изменения в сборниках.', 'Bookmarks are saved in this browser and let you track changes to collections.')}</p></details>`;
        el('#open').onsubmit = e => {
            e.preventDefault();
            const url = el('#url').value.trim();
            const prefix = shareRoot();
            if (url.startsWith(prefix))
                receiveLink(url.slice(prefix.length));
            else
                void openURL(url);
        };
        const directory = el('#local-folder');
        if (!('webkitdirectory' in directory))
            el('[data-a="device"]').removeAttribute('aria-haspopup');
        directory.onchange = () => {
            try {
                if (directory.files?.length)
                    void openURL('', undefined, selectedFolder(directory.files));
            }
            catch (e) {
                errorPopup(e);
            }
            finally {
                directory.value = '';
            }
        };
        const chooser = el('#local-zip');
        chooser.onchange = () => {
            const file = chooser.files?.[0];
            chooser.value = '';
            if (file)
                void openURL('', undefined, file);
        };
        const drop = el('.hero');
        const isFileDrag = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
        drop.ondragover = e => {
            if (!isFileDrag(e))
                return;
            e.preventDefault();
            if (e.dataTransfer)
                e.dataTransfer.dropEffect = 'copy';
            drop.classList.add('file-drag');
        };
        drop.ondragleave = e => {
            if (!(e.relatedTarget instanceof Node) || !drop.contains(e.relatedTarget))
                drop.classList.remove('file-drag');
        };
        drop.ondrop = async (e) => {
            drop.classList.remove('file-drag');
            if (!isFileDrag(e))
                return;
            e.preventDefault();
            const items = Array.from(e.dataTransfer?.items || []).filter(item => item.kind === 'file');
            const files = e.dataTransfer?.files;
            if (items.length > 1) {
                errorPopup(Error(t('Перетащите одну папку или один ZIP', 'Drop one folder or ZIP')));
                return;
            }
            const entry = items[0]?.webkitGetAsEntry?.();
            if (entry?.isDirectory) {
                const sig = busy(t('Читаем папку…', 'Reading folder…'));
                try {
                    const source = await droppedFolder(entry, sig);
                    if (!sig.aborted)
                        void openURL('', undefined, source);
                }
                catch (e) {
                    if (!sig.aborted)
                        errorPopup(e);
                }
                return;
            }
            if (files?.length === 1)
                void openURL('', undefined, files[0]);
            else
                errorPopup(Error(t('Выберите одну папку или ZIP', 'Choose one folder or ZIP')));
        };
        scrollTo(0, returning ? homeY : 0);
    }
    let previewSizeJob;
    function popup(title, html, game = false) {
        previewSizeJob?.abort();
        activeImageGallery?.close();
        resetMediaPreview();
        modal.classList.toggle('game-dialog', game);
        resetBackdrop();
        modal.innerHTML = `<div class="section modal-head"><h3 id="modal-title">${h(title)}</h3>${btn('close', 'x', t('Закрыть', 'Close'))}</div>${html}`;
        modal.scrollTop = 0;
        if (!modal.open)
            modal.showModal();
    }
    let task;
    function busy(msg, files = false) {
        task?.abort();
        task = new AbortController();
        popup(msg, `<div class="progress">${icon('loader-circle')}${files ? `<div class="file-progress"><strong id="file-progress-count" role="status">${t('Ищем файлы и зависимости…', 'Looking up files and dependencies…')}</strong><span id="status"></span><small id="file-progress-size"></small></div>` : `<span id="status">${t('Получаем список файлов…', 'Getting file list…')}</span>`}</div><button data-a="close">${t('Отмена', 'Cancel')}</button>`);
        return task.signal;
    }
    function cancel() { previewSizeJob?.abort(); single?.abort(); single = undefined; task?.abort(); task = undefined; choices = []; choiceSource = undefined; individualFiles = []; modal.close(); }
    modal.oncancel = cancel;
    // A dialog's padding and its backdrop both target the dialog itself.
    function closeOnBackdrop(box, dismiss) {
        let start;
        const reset = () => { start = undefined; };
        function outside(e) {
            if (!box.open || e.target !== box)
                return false;
            const { left, top, right, bottom } = box.getBoundingClientRect();
            return e.clientX < left || e.clientX >= right || e.clientY < top || e.clientY >= bottom;
        }
        box.addEventListener('pointerdown', e => {
            start = e.isPrimary && e.button === 0 && outside(e) ? { x: e.clientX, y: e.clientY } : undefined;
        });
        box.addEventListener('pointermove', e => {
            if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10)
                reset();
        });
        box.addEventListener('pointercancel', reset);
        box.addEventListener('close', reset);
        box.addEventListener('click', e => {
            const down = start;
            reset();
            if (down && e.detail > 0 && outside(e) && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 10)
                dismiss();
        });
        return reset;
    }
    const resetBackdrop = closeOnBackdrop(modal, cancel);
    function errorPopup(e, retry) {
        showError(e);
        if (!retry || !canRetry(e))
            return;
        const button = document.createElement('button');
        button.className = 'full primary';
        button.textContent = t('Повторить', 'Retry');
        button.onclick = () => { button.disabled = true; retry(); };
        if (e instanceof SourceFailure && e.until > Date.now()) {
            button.disabled = true;
            const tick = () => {
                if (!button.isConnected)
                    return;
                const secs = Math.ceil((e.until - Date.now()) / 1000);
                button.disabled = secs > 0;
                button.textContent = t('Повторить', 'Retry') + (secs > 0 ? ' · ' + secs + t(' с', ' s') : '');
                if (secs > 0)
                    setTimeout(tick, 1000);
            };
            setTimeout(tick, 0);
        }
        modal.append(button);
    }
    function showError(e) {
        if (e instanceof OpenHint) {
            const input = el('#url');
            popup(e.heading, `<p>${h(e.message)}</p><p>${h(e.advice)}</p>
   ${input ? `<button class="primary full" id="change-source">${icon('link-2')}${t('Изменить ссылку', 'Change link')}</button>
   <div class="actions"><button data-a="device">${icon('folder-open')}${t('Открыть с устройства', 'Open from device')}</button></div>` : '<button data-a="close">OK</button>'}`);
            if (input)
                el('#change-source').onclick = () => { cancel(); input.focus(); input.select(); };
            return;
        }
        if (e instanceof ArchiveLoginRequired) {
            popup(t('Нужен вход в Internet Archive', 'Sign in to Internet Archive'), `<p>${t('Файлы доступны только после входа на сайте Internet Archive. Каталог не использует вашу авторизацию на этом сайте.', 'The files require sign-in on the Internet Archive website. The catalog does not use your sign-in session.')}</p>
   <button class="primary full" id="archive-page">${icon('external-link')}${t('Открыть в Internet Archive', 'Open in Internet Archive')}</button>`);
            el('#archive-page').onclick = () => window.open('https://archive.org/details/' + encodeURIComponent(e.item), '_blank', 'noopener,noreferrer');
            return;
        }
        popup(t('Не удалось выполнить операцию', 'Operation failed'), `<p>${h(errorText(e))}</p><button data-a="close">OK</button>`);
    }
    async function openURL(url, known, localFile = known?.localFile, focusPath, token, indexed, menu, autoList = false) {
        choices = [];
        choiceSource = undefined;
        const sig = busy(localFile instanceof LocalFolder ? t('Читаем папку…', 'Reading folder…') : localFile ? t('Читаем ZIP с устройства', 'Reading ZIP from device') : t('Открываем сборник', 'Opening collection'));
        try {
            if (localFile) {
                if (!(localFile instanceof LocalFolder) && !/^.*\.zip$/i.test(localFile.name))
                    throw singleFileHint(localFile.name);
            }
            else if (!/^https:\/\//i.test(url))
                fail(t('Вставьте публичную HTTPS-ссылку', 'Paste a public HTTPS link'));
            const s = new Source(url, sig, known?.zip, localFile);
            s.ydMenu = menu || indexed?.ydMenu;
            if (known && s.yd && s.start && !s.ydMenu)
                void restoreYdMenu(s);
            // Only short links without a list selector use detection. Keep explicit lists and bookmarks exact.
            if (known && autoList) {
                await s.loadKnown(known);
                const base = folder(known.xml);
                const entries = s.yd && !s.remote
                    ? (await s.list(base)).filter(f => f.type === 'file').map(f => f.path)
                    : s.files.keys();
                let best = '';
                for (const p of entries) {
                    if (folder(p) === base && isList(p) && (!best || listRank(p) < listRank(best)))
                        best = p;
                }
                known = { ...known, xml: best || base + virtualList };
            }
            // Older bookmarks and shared links may describe a system folder as one flat ROM list.
            const flatFolder = known && fromFiles(known) && !known.remoteZip && !known.zip && folder(known.xml) === (s.start ? s.start + '/' : '');
            if (s.yd && (!known || flatFolder)) {
                const group = systemMenu(s.key, await s.list(s.start));
                sig.throwIfAborted();
                if (group)
                    return showYdMenu(group);
            }
            if (indexed && indexed.url === url) {
                s.remote = indexed.remote;
                s.files = indexed.files;
            }
            else if (known && !autoList)
                await s.loadKnown(known);
            const candidates = known ? [known] : await s.discover();
            if (s.remote && !mediaOnly(candidates[0]))
                s.remoteLists = indexed?.remoteLists || (!known ? candidates : undefined);
            sig.throwIfAborted();
            if (candidates.length > 1)
                return showChoices(s, candidates);
            await enter(s, candidates[0], sig, focusPath || token);
            if ((focusPath || token) && cur) {
                const hits = cur.games.filter(g => token ? gameToken(g.path) === token : g.path === focusPath);
                const g = hits.length === 1 ? hits[0] : undefined;
                if (g)
                    showGame(g);
                else
                    say(t('Игра больше не найдена в сборнике', 'Game no longer in this collection'));
            }
        }
        catch (e) {
            if (!sig.aborted)
                errorPopup(e, localFile ? undefined : () => void openURL(url, known, localFile, focusPath, token, undefined, menu || indexed?.ydMenu, autoList));
        }
    }
    // Compare XML records locally without polling or storing URLs issued by providers.
    function signatures(games) {
        return games.map(g => [g.path, g.signature ?? hashText(g.node.textContent || '')]);
    }
    function snapshot(s, games, ack = false, alert = false) {
        const key = 'seen.' + id(s), prev = read(key, []), current = signatures(games);
        const base = ack || !prev.length ? current : prev;
        if (base === current)
            write(key, current);
        const before = s.revision;
        compareList(s, base, current, (i, state) => games[i].mark = state);
        const committed = remember(s, games);
        write('saved', saved);
        syncWatch(s, alert && !!s.changes && before !== s.revision);
        return committed;
    }
    // Index only companion ZIPs referenced by the XML. Never fetch the whole archive.
    async function archiveArtwork(s, base, games) {
        if (!s.ia || s.zip)
            return;
        const archives = new Map();
        for (const p of s.files.keys())
            if (p.startsWith(base) && /^(?:_?media|images|boxart|videos|screenshots|zzz_pic|zzz_video)\.zip$/i.test(p.slice(base.length)))
                archives.set(norm(p.slice(base.length, -4)).replace(/^zzz_pic$/, 'images').replace(/^zzz_video$/, 'videos'), p);
        if (!archives.size)
            return;
        const missing = new Set();
        const pending = new Map();
        for (const g of games)
            for (const child of g.node.children) {
                if (!media.includes(child.tagName))
                    continue;
                const p = mediaPath(g.node, child.tagName);
                if (!p.includes('/') || s.files.has(base + p))
                    continue;
                const zip = archives.get(norm(p.split('/')[0]));
                if (!zip)
                    continue;
                if (!pending.has(zip))
                    pending.set(zip, new Set());
                pending.get(zip).add(p);
            }
        async function attach(zip, paths) {
            const companion = new Source(s.url, s.signal, zip);
            await companion.archive(s.files.get(zip));
            const unique = new Map();
            for (const name of companion.files.keys()) {
                const key = norm(leaf(name));
                unique.set(key, unique.has(key) ? '' : name);
            }
            for (const p of paths) {
                const direct = [p, p.slice(p.indexOf('/') + 1)].find(name => companion.files.has(name));
                const match = direct || unique.get(norm(leaf(p)));
                if (match)
                    s.extraMedia.set(base + p, { source: companion, path: match });
                else if (companion.files.size)
                    missing.add(p);
            }
        }
        for (const [zip, paths] of pending) {
            if (/^(?:videos|zzz_video)\.zip$/i.test(leaf(zip))) {
                let loading;
                const load = () => loading ??= attach(zip, paths).catch(e => { loading = undefined; throw e; });
                for (const p of paths)
                    s.deferredMedia.set(base + p, load);
            }
            else
                try {
                    await attach(zip, paths);
                }
                catch {
                    s.signal.throwIfAborted();
                }
        }
        // Keep the original XML signature and cache intact when media entries are absent.
        if (missing.size)
            for (const g of games) {
                const unavailable = [...g.node.children].filter(e => media.includes(e.tagName) && missing.has(mediaPath(g.node, e.tagName)));
                if (!unavailable.length)
                    continue;
                g.signature = hashText(g.node.textContent || '');
                const node = g.node.cloneNode(true);
                for (const e of unavailable)
                    node.querySelector(e.tagName)?.remove();
                g.node = node;
                if (missing.has(g.cover))
                    g.cover = ['thumbnail', 'boxart', 'box', 'image', 'screenshot', 'mix', 'titleshot', 'marquee'].map(k => mediaPath(node, k)).find(Boolean) || '';
            }
    }
    async function scan(s, c) {
        const base = await catalogBase(s, c);
        const rows = mediaOnly(c) ? mediaRows(s, base) : fromFiles(c) ? await filesAsGames(s, c) : undefined;
        let data = rows ? parse('<gameList>' + rows.map(r => '<game><path>' + h(r.path) + '</path><name>' + h(r.name) + '</name>' +
            Object.entries(r.assets).map(([k, v]) => '<' + k + '>' + h(v) + '</' + k + '>').join('') + '</game>').join('') + '</gameList>') : await readList(s, c);
        if (!rows && (s.ia || s.github || s.remote)) {
            await Promise.all([s.indexDiscZips(base, data.games.map(g => g.path)), archiveArtwork(s, base, data.games)]);
            // Keep the XML as the authority for membership and change detection.
            const paths = [...s.files.keys()].filter(p => p.startsWith(base)).map(p => p.slice(base.length));
            const nested = paths.filter(isList).map(folder).filter(Boolean);
            const { art, names, stem } = indexArtwork(paths.filter(p => !nested.some(d => p.startsWith(d))), data.games.map(g => g.path));
            data = { ...data, games: data.games.map(g => {
                    const assets = art.get(names.get(stem(g.path)) === 1 ? stem(g.path) : norm(folder(g.path)) + stem(g.path));
                    if (!assets || Object.keys(assets).every(k => g.node.querySelector(k)))
                        return g;
                    const node = g.node.cloneNode(true);
                    for (const [kind, value] of Object.entries(assets)) {
                        if (node.querySelector(kind))
                            continue;
                        const tag = node.ownerDocument.createElement(kind);
                        tag.textContent = './' + value;
                        node.append(tag);
                    }
                    return { ...g, node, signature: g.signature ?? hashText(g.node.textContent || ''), cover: g.cover || assets.image || assets.boxart || assets.thumbnail || assets.screenshot || '' };
                }) };
        }
        if (rows)
            for (const [i, g] of data.games.entries()) {
                g.signature = rows[i].signature;
                g.description = rows[i].description;
                if (!isDescriptor(g.path))
                    g.size = rows[i].size;
            }
        if (!mediaOnly(c) && (s.ia || s.github || s.remote)) {
            data.games = data.games.filter(g => {
                const item = s.match(base + g.path, true);
                g.sourcePath = item?.path;
                if (!isDescriptor(g.path))
                    g.size = item?.size;
                return !!item;
            });
        }
        if (!data.games.length)
            s.requireComplete();
        if (!data.games.length)
            fail(t('Нет видимых игр в списке', 'No visible games in the list'));
        return { ...data, base, s, c, versions: pictureVersions(s, c, data.games, base) };
    }
    function indexedSwitch(previous, s, c) {
        return !!s.ydMenu && s.ydMenu === previous.s.ydMenu || !!s.github && previous.s.files === s.files || !!s.remote && previous.s.remote === s.remote;
    }
    function catalogTitle({ s, c, xml }) {
        const savedTitle = findSaved(c)?.title;
        if (savedTitle)
            return savedTitle;
        const name = folderMedia(c) ? t('Системы', 'Systems') : field(xml.documentElement, "provider > system") || (s.ia && !s.zip && norm(c.xml) === 'gamelist.zip' && s.archiveTitle) || (s.ydMenu ? leaf(s.start).replace(/\.zip$/i, '') : titleOf(c));
        return titleMap[norm(name)] || name;
    }
    async function enter(s, c, sig, focusPath) {
        el('#status').textContent = fromFiles(c) ? t('Собираем список игр…', 'Building game list…') : t('Читаем список игр…', 'Reading game list…');
        const data = await scan(s, c);
        sig.throwIfAborted();
        const old = findSaved(c);
        if (old && !s.incomplete) {
            await snapshot(old, data.games);
            sig.throwIfAborted();
        }
        const refresh = cur && id(cur.c) === id(c);
        if (!cur)
            homeY = scrollY;
        const view = refresh && !focusPath ? captureView() : undefined;
        extra = {};
        for (const key of extraKeys)
            if (view?.extra?.[key])
                extra[key] = view.extra[key];
        search = view?.search || '';
        genre = view?.genre || '';
        onlyNew = !!view?.onlyNew;
        sort = read('order.' + id(c), 'name');
        if (!refresh) {
            selected.clear();
            if (!cur || !indexedSwitch(cur, s, c))
                history.pushState({ catalog: true }, '');
        }
        else
            selected = new Set(data.games.filter(g => selected.has(g.path)).map(g => g.path));
        s.signal = fresh();
        cur = { ...data, title: catalogTitle(data) };
        task = undefined;
        modal.close();
        catalog();
        restoreView(view);
    }
    async function watch(books = saved.slice()) {
        const failed = [];
        const total = books.length;
        if (!total)
            return;
        task?.abort();
        const job = task = new AbortController(), sig = job.signal;
        sig.addEventListener('abort', paintBooks, { once: true });
        const hasFiles = books.some(fromFiles);
        const waiting = t('Ожидает проверки', 'Waiting');
        popup(t('Проверяем сборники', 'Checking collections'), `
  <div class="watch-progress">
   <div class="watch-state" role="status">${icon('loader-circle')}<strong></strong></div>
   <progress max="${total}" value="0" aria-label="${t('Проверено', 'Checked')}"></progress>
   <small class="watch-totals"></small>
   <ol tabindex="0" aria-label="${t('Сборники', 'Collections')}">${books.map(c => `<li><span>${h(c.title)}</span><small>${waiting}</small></li>`).join('')}</ol>
   <button data-a="close">${t('Отмена', 'Cancel')}</button>
  </div>`);
        const panel = el('.watch-progress'), list = el('.watch-progress ol');
        const state = el('.watch-state strong'), bar = el('.watch-progress progress');
        const totals = el('.watch-totals'), button = el('.watch-progress button');
        let done = 0, added = 0, changed = 0, errors = 0, files = 0;
        const counts = (a, b) => t('Новое ', 'New ') + a + ' · ' + t('Обновлено ', 'Updated ') + b;
        const update = () => {
            bar.value = done;
            totals.textContent = t('Проверено ', 'Checked ') + done + '/' + total + ' · ' + counts(added, changed) +
                ' · ' + t('Ошибок ', 'Errors ') + errors + (hasFiles ? ' · ' + t('По файлам ', 'From files ') + files : '');
        };
        update();
        for (const [i, c] of books.entries()) {
            if (sig.aborted || !panel.isConnected)
                return;
            const row = list.children[i], label = row.querySelector('small');
            const follow = i === 0 || list.children[i - 1].getBoundingClientRect().bottom >= list.getBoundingClientRect().top &&
                list.children[i - 1].getBoundingClientRect().top <= list.getBoundingClientRect().bottom;
            state.textContent = t('Проверяется ', 'Checking ') + (i + 1) + '/' + total;
            row.className = 'current';
            label.textContent = t('Проверка сборника…', 'Checking collection…');
            if (follow)
                list.scrollTop += Math.max(0, row.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom);
            try {
                const data = await probe(c, sig);
                if (sig.aborted || !panel.isConnected)
                    return;
                if (!saved.includes(c))
                    fail(t('Закладка удалена', 'Bookmark removed'));
                await snapshot(c, data.games, false, true);
                if (sig.aborted || !panel.isConnected)
                    return;
                const a = c.added ?? 0, b = c.changes - a;
                added += a;
                changed += b;
                if (fromFiles(c))
                    files++;
                row.className = c.changes ? 'updates' : '';
                label.textContent = (fromFiles(c) ? t('По файлам · ', 'From files · ') : '') +
                    (c.changes ? counts(a, b) : t('Без изменений', 'No changes'));
            }
            catch (e) {
                if (sig.aborted || !panel.isConnected)
                    return;
                errors++;
                if (canRetry(e))
                    failed.push(c);
                row.className = 'failed';
                label.textContent = t('Ошибка: ', 'Error: ') + errorText(e);
            }
            done++;
            update();
        }
        sig.removeEventListener('abort', paintBooks);
        paintBooks();
        if (task === job)
            task = undefined;
        el('#modal-title').textContent = t('Проверка завершена', 'Check complete');
        el('.watch-state').remove();
        button.textContent = t('Готово', 'Done');
        button.classList.add('primary');
        if (failed.length) {
            const again = document.createElement('button');
            again.textContent = t('Повторить для ошибок', 'Retry failed checks') + ' · ' + failed.length;
            again.onclick = () => void watch(failed.filter(c => saved.includes(c)));
            panel.append(again);
        }
    }
    const comparisons = new WeakMap();
    const compareLabel = () => t('Сравнить', 'Compare');
    function comparisonLabels(kind) {
        switch (kind) {
            case 'list': return { missing: t('Нет в списке', 'Not on the list'), found: t('Есть в списке', 'On the list') };
            case 'folder': return { missing: t('Нет на устройстве', 'Not on device'), found: t('Есть на устройстве', 'On device') };
            case 'zip': return { missing: t('Нет в архиве', 'Not in the archive'), found: t('Есть в архиве', 'In the archive') };
            case 'book': return { missing: t('Нет во втором', 'Not in the second collection'), found: t('Есть в обоих', 'In both collections') };
        }
    }
    function matchNames(kind) {
        const { missing, found } = comparisonLabels(kind);
        return { all: t('Все', 'All'), missing, newer: t('Новая версия', 'Newer version'), different: t('Отличается', 'Different'), found };
    }
    function romRef(g, item) {
        const get = (k) => g.node ? field(g.node, k) : '';
        const size = item?.size ?? g.size ?? Number(get('filesize') || get('size') || NaN);
        const md5 = item?.md5 || get('md5'), sha1 = get('sha1');
        return { path: g.path, size: !isDescriptor(g.path) && Number.isSafeInteger(size) && size >= 0 ? size : undefined,
            md5: /^[a-f0-9]{32}$/i.test(md5) ? norm(md5) : undefined, sha1: /^[a-f0-9]{40}$/i.test(sha1) ? norm(sha1) : undefined,
            crc: item && 'crc' in item && typeof item.crc === 'number' ? item.crc : undefined };
    }
    // Only one explicit revision token may vary. Keep directories, tags and extension.
    function revisionKey(p) {
        const name = leaf(p), dot = name.lastIndexOf('.');
        if (dot <= 0)
            return;
        const hits = [...name.slice(0, dot).matchAll(/(^|[ ._(\[-])(v(?:ersion)?[ ._-]*(\d+(?:\.\d+)*)|rev(?:ision)?[ ._-]*([a-z]|\d+))(?=$|[ ._)\]-])/gi)];
        if (hits.length !== 1)
            return;
        const m = hits[0], value = m[3] || m[4], i = m.index + m[1].length;
        const parts = /^[a-z]$/i.test(value) ? [value.toLowerCase().charCodeAt(0)] : value.split('.').map(Number);
        if (!parts.every(Number.isSafeInteger))
            return;
        return { tag: m[2], key: folder(p) + name.slice(0, i) + (m[3] ? '#v#' : /^\d/.test(value) ? '#rev#' : '#letter#') + name.slice(i + m[2].length), parts };
    }
    function compareRoms(cat, { kind, label }, other) {
        const rows = new Map(), details = new Map();
        const unused = new Set(other), exact = new Map();
        const byVersion = new Map(), pending = new Map();
        function append(map, key, v) {
            const a = map.get(key);
            if (a)
                a.push(v);
            else
                map.set(key, [v]);
        }
        for (const r of other)
            append(exact, norm(r.path), r);
        for (const g of cat.games) {
            const key = norm(g.path), matches = exact.get(key);
            const r = matches?.find(x => x.path === g.path) ?? (matches?.length === 1 ? matches[0] : undefined);
            if (!r || !unused.delete(r)) {
                rows.set(g.path, 'missing');
                const v = revisionKey(key);
                if (v)
                    append(pending, v.key, g);
                continue;
            }
            const p = g.sourcePath || cat.base + g.path;
            const a = romRef(g, cat.s.remote?.lookup(p) ?? cat.s.files.get(p) ?? cat.s.cachedItem(p));
            const diff = ['size', 'md5', 'sha1', 'crc'].find(k => a[k] != null && r[k] != null && a[k] !== r[k]);
            rows.set(g.path, diff ? 'different' : 'found');
            if (diff)
                details.set(g.path, diff === 'size' ? t('Разный размер', 'Different size') : diff.toUpperCase());
        }
        for (const r of unused) {
            const v = revisionKey(norm(r.path));
            if (v)
                append(byVersion, v.key, r);
        }
        for (const [key, games] of pending) {
            const refs = byVersion.get(key);
            if (games.length !== 1 || refs?.length !== 1)
                continue;
            const p = games[0].path, r = refs[0], a = revisionKey(norm(p)).parts, b = revisionKey(norm(r.path)).parts;
            let d = 0;
            for (let i = 0; !d && i < Math.max(a.length, b.length); i++)
                d = (a[i] || 0) - (b[i] || 0);
            rows.set(p, d > 0 ? 'newer' : 'different');
            unused.delete(r);
            details.set(p, revisionKey(r.path).tag + ' → ' + revisionKey(p).tag);
        }
        return { kind, label, filter: 'all', rows, details, otherCount: other.length };
    }
    function comparisonPanel(cat) {
        const m = comparisons.get(cat);
        if (!m)
            return '';
        const names = matchNames(m.kind), counts = { all: m.rows.size, missing: 0, newer: 0, different: 0, found: 0 };
        for (const k of m.rows.values())
            counts[k]++;
        return '<section class="cmp"><div><strong>' + t('Сравнение с ', 'Comparing with ') + h(m.label) + '<small id="cmp-summary" role="status"></small></strong>' + btn('cmp-close', 'x', t('Завершить сравнение', 'End comparison')) + '</div>' +
            '<div class="cmp-filters">' +
            ['all', 'missing', 'found', 'newer', 'different'].map(k => '<button data-a="cmp-filter:' + k + '" aria-pressed="' + (k === m.filter) + '"' + (counts[k] ? '' : ' disabled') + '><span>' + names[k] + '</span><b>' + counts[k] + '</b></button>').join('') +
            '<button data-a="cmp-select"><span></span><b></b></button></div>' +
            (m.peer ? '<button class="full" data-a="cmp-swap">' + icon('compare') + t('Поменять местами', 'Swap collections') + '</button>' : '') + '</section>';
    }
    function catalogRefs(cat) {
        return cat.games.map(g => {
            const p = g.sourcePath || cat.base + g.path;
            return romRef(g, cat.s.remote?.lookup(p) ?? cat.s.files.get(p) ?? cat.s.cachedItem(p));
        });
    }
    function swapComparison(cat) {
        const m = comparisons.get(cat), view = captureView();
        if (!m?.peer || !view || cur !== cat)
            return;
        const { cat: next, state } = m.peer;
        const kind = cat.c.localFile instanceof LocalFolder ? 'folder' : cat.c.localFile ? 'zip' : 'book';
        const reverse = compareRoms(next, { kind, label: cat.title }, catalogRefs(cat));
        reverse.peer = { cat, state: { view: { ...view, extra: { ...extra } }, sort, selected, filter: m.filter } };
        reverse.filter = state?.filter ?? 'all';
        comparisons.delete(cat);
        comparisons.set(next, reverse);
        cur = next;
        selected = state?.selected ?? new Set();
        search = state?.view.search ?? '';
        genre = state?.view.genre ?? '';
        extra = state?.view.extra ?? {};
        onlyNew = state?.view.onlyNew ?? false;
        sort = state?.sort ?? read('order.' + id(next.c), 'name');
        catalog();
        restoreView(state?.view);
    }
    function comparisonMark(g) {
        const m = cur && comparisons.get(cur), k = m?.rows.get(g.path);
        if (!m || !k)
            return '';
        const detail = m.details.get(g.path), label = matchNames(m.kind)[k];
        const short = { found: t('Есть', 'Found'), missing: t('Нет', 'Missing'), newer: t('Новее', 'Newer'), different: t('Отличается', 'Different') };
        const glyph = { found: 'check', missing: 'x', newer: 'arrow-right', different: 'compare' };
        return '<span class="cmp-mark ' + k + '" title="' + h(label) + '" aria-label="' + h(label) + '">' + icon(glyph[k]) +
            '<span>' + (grid ? short[k] : label) + '</span></span>' + (detail ? '<span class="cmp-detail">' + h(detail) + '</span>' : '');
    }
    const compareTitle = () => t('Выберите систему для сравнения', 'Choose a system to compare');
    function compareEntries(s, paths, base, title, kind, local) {
        const files = kind === 'zip' || kind === 'folder';
        const inputs = files ? paths.filter(p => !isList(p)) : paths;
        const lists = fileLists(inputs, base);
        // A shared root list groups category folders, even when comparing physical ROMs.
        // Keep separate choices for recognized systems and independent nested lists.
        const sharedList = files && paths.some(p => isList(p) && folder(p) === base) &&
            !paths.some(p => p.startsWith(base) && isList(p) && folder(p) !== base);
        if (!sharedList && lists.length === 1 && lists[0] === base + virtualList) {
            const roots = new Set();
            for (const p of inputs) {
                if (!p.startsWith(base) || !playable(p))
                    continue;
                const slash = p.indexOf('/', base.length);
                if (slash < 0) {
                    roots.clear();
                    break;
                }
                roots.add(p.slice(0, slash + 1));
            }
            if (roots.size > 1)
                lists.push(...Array.from(roots, d => d + virtualList));
        }
        // Include alternate list formats even when the ordinary catalogue prefers one per folder.
        if (!files) {
            const dirs = new Set(lists.filter(isList).map(folder)), seen = new Set(lists);
            for (const p of paths)
                if (isList(p) && path(p) === p && dirs.has(folder(p)) && !seen.has(p)) {
                    lists.push(p);
                    seen.add(p);
                }
        }
        return lists.map(xml => {
            const c = { url: s.url, xml, zip: s.zip, localFile: local, remoteZip: !!s.remote };
            const sub = folder(xml).slice(base.length).replace(/\/$/, '');
            const label = [title, sub, !fromFiles(c) && (lists.length > 1 || !sub) ? leaf(xml) : ''].filter(Boolean).join(' / ');
            return { kind, label, read: async (sig) => {
                    s.signal = sig;
                    const data = await scan(s, c);
                    // Physical files determine membership. An optional local list adds metadata only.
                    if (files) {
                        const xmlPath = paths.filter(p => isList(p) && folder(p) === data.base).sort((a, b) => listRank(a) - listRank(b))[0];
                        if (xmlPath) {
                            const list = await readList(s, { ...c, xml: xmlPath }).catch(() => { sig.throwIfAborted(); return undefined; });
                            const metadata = new Map(list?.games.map(g => [g.path, g]));
                            data.games = data.games.map(g => {
                                const entry = metadata.get(g.path);
                                if (!entry)
                                    return g;
                                const node = entry.node.cloneNode(true);
                                for (const tag of g.node.children)
                                    if (!node.querySelector(tag.tagName))
                                        node.append(tag.cloneNode(true));
                                return { ...g, ...entry, node, cover: entry.cover || g.cover };
                            });
                        }
                    }
                    await comparisonMetadata(data, sig);
                    s.requireComplete();
                    return { ...data, title: catalogTitle(data) };
                } };
        });
    }
    // A ZIP may be a ROM. Keep file comparison available alongside opening an archive.
    function withArchives(entries, paths, open) {
        const zips = paths.filter(p => playable(p) && /\.zip$/i.test(p));
        if (!zips.length || paths.some(isList) && !zips.some(p => Object.hasOwnProperty.call(titleMap, norm(leaf(p).slice(0, -4)))))
            return entries;
        const choices = () => zips.map(p => ({ label: p, next: (sig) => open(p, sig) }));
        const known = zips.every(p => Object.hasOwnProperty.call(titleMap, norm(leaf(p).slice(0, -4))));
        if (entries.length === 1 && zips.length === 1 && !paths.some(isList) && paths.filter(playable).length === 1 && known)
            return choices();
        if (entries.length === 1 && !paths.some(isList))
            entries[0].label += ' · ' + t('По файлам', 'By files');
        if (zips.length > 12 && !known)
            return [...entries, { label: t('Открыть архив…', 'Open an archive…'), next: async () => choices() }];
        return [...entries, ...choices().map(o => ({ ...o, label: t('Открыть ', 'Open ') + o.label }))];
    }
    async function localComparison(local, sig, title = local.name, nested = false) {
        const s = new Source('', sig, '', local);
        await s.loadKnown({ url: '', xml: virtualList, zip: local.name, localFile: local, remoteZip: true });
        const paths = [...s.files.keys()], dir = local instanceof LocalFolder;
        const entries = compareEntries(s, paths, dir ? local.name + '/' : '', title, dir ? 'folder' : 'zip', local);
        if (dir)
            return withArchives(entries, paths, (p, signal) => localComparison(local.entries.get(p).file, signal, p));
        if (!nested && s.remote instanceof RemoteZip)
            return nestedComparison(s.remote, entries, paths, title);
        return entries;
    }
    function nestedComparison(zip, entries, paths, title) {
        const zips = paths.filter(p => playable(p) && /\.zip$/i.test(p));
        if (zips.length < 2)
            return entries;
        // Only read the explicitly chosen inner archive, never expand a whole ROM set.
        const open = async (p, signal) => {
            const response = await zip.response(p, signal, 128 * MiB);
            const file = new File([await response.blob()], leaf(p));
            signal.throwIfAborted();
            return localComparison(file, signal, title + ' / ' + p, true);
        };
        return withArchives(entries, paths, open);
    }
    async function remoteComparison(url, sig, caption, bookmark) {
        if (!/^https:\/\//i.test(url))
            fail(t('Вставьте публичную HTTPS-ссылку', 'Paste a public HTTPS link'));
        if (url.startsWith(shareRoot())) {
            const data = decodeShare(url.slice(shareRoot().length));
            if (typeof data.url !== 'string')
                fail(badShare());
            url = data.url;
        }
        const s = new Source(url, sig);
        const base = s.start ? s.start + '/' : '';
        if (s.yd) {
            const page = await s.list(s.start);
            if (bookmark && s.start) {
                const siblings = await s.list(folder(s.start)).catch(() => undefined);
                sig.throwIfAborted();
                const menu = siblings && systemMenu(s.key, siblings);
                if (menu?.items.some(i => i.path === s.start))
                    return menu.items.map(i => ({ label: i.name, next: signal => remoteComparison(s.key + '/' + enc(i.path), signal, i.name) }));
            }
            if (!page.some(f => f.type === 'file' && f.path === s.start)) {
                const group = systemMenu(s.key, page);
                if (group && page.every(i => i.type === 'dir' || !playable(i.path) || group.items.includes(i)))
                    return group.items.map(i => ({ label: i.name, next: signal => remoteComparison(s.key + '/' + enc(i.path), signal, i.name) }));
                const paths = await collectFolder(s, base, false);
                const entries = compareEntries(s, paths, base, caption || leaf(s.start) || source(url), 'book');
                return withArchives(entries, paths, (p, signal) => remoteComparison(s.key + '/' + enc(p), signal, leaf(p)));
            }
        }
        if (s.ia) {
            await s.archive();
            const paths = [...s.files.keys()].filter(p => !base || p === s.start || p.startsWith(base));
            const entries = compareEntries(s, paths, base, caption || s.archiveTitle || s.key, 'book');
            return withArchives(entries, paths, async (p, signal) => {
                const part = new Source(url, signal, p);
                await part.archive(s.files.get(p));
                return compareEntries(part, [...part.files.keys()], '', p, 'book');
            });
        }
        await s.discover();
        const title = caption || s.zip || source(url), paths = [...s.files.keys()];
        const entries = compareEntries(s, paths, '', title, 'book');
        return s.remote instanceof RemoteZip ? nestedComparison(s.remote, entries, paths, title) : entries;
    }
    function compareMenu(cat) {
        const books = saved.filter(b => !mediaOnly(b) && id(b) !== id(cat.c));
        const pick = (key, ico, label, sub, attrs) => '<button class="choice" id="pick-' + key + '">' + icon(ico) + '<span>' + label + '<small>' + sub + '</small></span>' + icon('chevron-right') + '</button><input hidden type="file" id="source-' + key + '" ' + attrs + '>';
        popup(t('Сравнить сборник', 'Compare collection'), '<div class="cmp-menu">' +
            pick('lists', 'file-text', t('Список игр', 'Game list'), 'gamelist.xml, miyoogamelist.xml, gamelist.zip, map.txt, NextUI TXT', 'multiple accept=".xml,.txt,.zip"') +
            ('webkitdirectory' in document.createElement('input') ? pick('folder', 'folder-open', t('Папка с играми', 'Game folder'), t('По файлам на устройстве', 'By files on your device'), 'webkitdirectory multiple') : '') +
            pick('zip', 'gamepad-2', t('ZIP с играми', 'Game ZIP'), t('Один или несколько архивов', 'One or more archives'), 'multiple accept=".zip"') +
            '<button class="choice" id="cmp-link">' + icon('link-2') + '<span>' + t('По ссылке', 'Public link') + '<small>' + t('Без добавления в закладки', 'No bookmark needed') + '</small></span>' + icon('chevron-right') + '</button>' +
            '<button class="choice" id="cmp-book" ' + (books.length ? '' : 'disabled') + '>' + icon('bookmark') + '<span>' + t('Другой сборник', 'Another collection') + '<small>' + t('В закладках', 'Bookmarked') + ' · ' + books.length + '</small></span>' + icon('chevron-right') + '</button></div><p>' +
            t('Файлы остаются на устройстве. Для более точного сравнения выберите папку или ZIP-архив.', 'Files stay on your device. For a more accurate comparison, choose a folder or ZIP archive.') + '</p>');
        for (const key of ['lists', 'folder', 'zip']) {
            const input = el('#source-' + key);
            if (!input)
                continue;
            el('#pick-' + key).onclick = () => input.click();
            input.onchange = () => {
                const files = input.files;
                if (!files?.length)
                    return;
                void load(async (sig) => {
                    if (key === 'lists')
                        return listOptions([...files], sig);
                    if (key === 'folder')
                        return localComparison(selectedFolder(files), sig);
                    const all = [...files], names = new Set(all.map(f => f.name));
                    return all.map((file, i) => {
                        const label = file.name + (names.size < all.length ? ' · ' + (i + 1) : '');
                        return { label, next: (signal) => localComparison(file, signal, label) };
                    });
                }, key === 'zip' ? t('Выберите архив', 'Choose an archive') : compareTitle());
            };
        }
        el('#cmp-link').onclick = () => {
            popup(t('Сравнить по ссылке', 'Compare by URL'), '<form id="cmp-url-form"><label class="input full">' + icon('link-2') + '<input id="cmp-url" type="url" required placeholder="https://" aria-label="' + t('Публичная ссылка', 'Public URL') + '"></label><button class="primary full" type="submit">' + t('Продолжить', 'Continue') + '</button></form>');
            const field = el('#cmp-url');
            field.focus();
            el('#cmp-url-form').onsubmit = e => {
                e.preventDefault();
                const url = field.value.trim();
                void load(sig => remoteComparison(url, sig));
            };
        };
        el('#cmp-book').onclick = () => choose(books.map(b => ({
            label: b.title + ' · ' + source(b.url), next: (sig) => remoteComparison(b.url, sig, b.title, b)
        })), t('Выберите сборник', 'Choose a collection'));
        function retry(e, again) {
            errorPopup(e, again);
            const button = document.createElement('button');
            button.className = 'full';
            button.textContent = t('Изменить выбор', 'Change selection');
            button.onclick = () => compareMenu(cat);
            modal.append(button);
        }
        async function load(get, heading = compareTitle()) {
            const sig = busy(t('Читаем файлы', 'Reading files'));
            try {
                const opts = await get(sig);
                sig.throwIfAborted();
                if (!opts.length)
                    fail(t('Подходящие игры не найдены', 'No matching game files found'));
                if (cur === cat)
                    choose(opts, heading);
            }
            catch (e) {
                if (!sig.aborted)
                    retry(e, () => void load(get, heading));
            }
        }
        function choose(opts, heading) {
            const go = (o) => 'next' in o ? load(o.next) : run(o);
            if (opts.length === 1) {
                void go(opts[0]);
                return;
            }
            const search = opts.length > 80;
            popup(heading, (search ? '<label class="input full">' + icon('search') + '<input id="cmp-search" type="search" placeholder="' + t('Поиск', 'Search') + '"></label>' : '') + '<div id="cmp-options"></div>');
            const host = el('#cmp-options');
            function display(query) {
                const matches = query ? opts.filter(o => norm(o.label).includes(norm(query))) : opts;
                host.replaceChildren();
                let pos = 0;
                function more() {
                    const end = Math.min(pos + 80, matches.length);
                    for (; pos < end; pos++) {
                        const item = matches[pos], button = document.createElement('button');
                        button.className = 'choice cmp-option';
                        button.textContent = item.label;
                        button.onclick = () => void go(item);
                        host.append(button);
                    }
                    if (pos < matches.length) {
                        const button = document.createElement('button');
                        button.className = 'full';
                        button.textContent = t('Показать ещё', 'Show more');
                        button.onclick = () => { button.remove(); more(); };
                        host.append(button);
                    }
                    else if (!pos)
                        host.textContent = t('Ничего не найдено', 'No results');
                }
                more();
            }
            display('');
            if (search) {
                const input = el('#cmp-search');
                input.oninput = () => display(input.value.trim());
            }
        }
        async function run(o) {
            const sig = busy(t('Сравниваем игры', 'Comparing games'));
            try {
                const result = await o.read(sig);
                sig.throwIfAborted();
                const refs = Array.isArray(result) ? result : catalogRefs(result);
                if (cur !== cat)
                    return;
                if (!refs.length)
                    fail(t('Нет игр для сравнения', 'No games to compare'));
                if (refs.some(r => r.size != null || r.md5))
                    await comparisonMetadata(cat, sig);
                sig.throwIfAborted();
                if (cur !== cat)
                    return;
                const comparison = compareRoms(cat, o, refs);
                if (!Array.isArray(result)) {
                    // Both catalogues share the browsing lifetime, independent of the progress dialog.
                    result.s.signal = cat.s.signal;
                    comparison.label = result.title;
                    comparison.peer = { cat: result };
                }
                comparisons.set(cat, comparison);
                cancel();
                catalog();
            }
            catch (e) {
                if (!sig.aborted)
                    retry(e, () => void run(o));
            }
        }
    }
    async function listOptions(files, sig) {
        const opts = [];
        const names = new Set(files.map(f => f.name));
        for (const [i, file] of files.entries()) {
            sig.throwIfAborted();
            const label = file.name + (names.size !== files.length ? ' · ' + (i + 1) : '');
            if (file.size > 64 * MiB)
                fail(t('Список игр слишком большой', 'Game list too large'));
            if (/\.txt$/i.test(file.name)) {
                const raw = (await file.text()).replace(/^\uFEFF/, '');
                const groups = new Map();
                function add(sys, p) {
                    if (!p)
                        return;
                    if (!groups.has(sys))
                        groups.set(sys, new Set());
                    groups.get(sys).add(p);
                }
                if (/^map\.txt$/i.test(file.name)) {
                    for (const line of raw.split(/\r?\n/)) {
                        const [p, title] = line.split('\t');
                        if (title?.trim())
                            add('', path(p));
                    }
                }
                else {
                    try {
                        for (const p of nextPaths(raw)) {
                            const [sys, ...rest] = p.split('/');
                            add(sys, path(rest.join('/')));
                        }
                    }
                    catch {
                        fail(t('Ожидается список NextUI или map.txt', 'Expected a NextUI list or map.txt'));
                    }
                }
                for (const [sys, paths] of groups)
                    opts.push({ kind: 'list', label: label + (sys ? ' · ' + sys : ''), read: async () => [...paths].map(path => ({ path })) });
            }
            else {
                opts.push({ kind: 'list', label, read: async (signal) => {
                        let raw;
                        if (/\.zip$/i.test(file.name)) {
                            const z = new RemoteZip(file.size, undefined, file);
                            await z.index(signal);
                            if (!z.lookup('gamelist.xml'))
                                fail(t('В архиве отсутствует gamelist.xml. Для игр выберите «ZIP с играми».', 'Missing gamelist.xml. For ROMs choose Game ZIP.'));
                            raw = await (await z.response('gamelist.xml', signal, 64 * MiB)).text();
                        }
                        else
                            raw = await file.text();
                        const systems = new Set();
                        raw = raw.replace(/<path>\s*(?:~\/|\/|[a-z]:\/)(?:[^<>\n]*?\/)?roms\/([^/<>]+)\/([^<>]+)<\/path>/gi, (_, sys, rel) => {
                            systems.add(norm(sys));
                            return '<path>./' + rel + '</path>';
                        });
                        if (systems.size > 1)
                            fail(t('Выберите XML одной системы', 'Choose a single-system XML file'));
                        const data = parse(raw);
                        if (data.xml.querySelector('parsererror') || [...data.xml.querySelectorAll('game > path')].some(n => !path(n.textContent || '')))
                            fail(t('Не удалось определить пути к играм. Выберите папку с играми.', 'Cannot resolve game paths. Choose a game folder.'));
                        return data.games.map(g => romRef(g));
                    } });
            }
        }
        return opts;
    }
    // Use directory metadata only. Never fetch ROM contents for comparison.
    async function comparisonMetadata(data, sig) {
        const { s, base, games } = data;
        if (!s.yd || s.remote)
            return;
        const dirs = [...new Set(games.map(g => folder(base + g.path)))];
        if (dirs.length > 350)
            return;
        for (let i = 0; i < dirs.length; i += 3) {
            sig.throwIfAborted();
            await Promise.all(dirs.slice(i, i + 3).map(d => s.list(d)));
        }
    }
    function catalog() {
        if (!cur)
            return;
        chrome();
        app.className = 'container catalog';
        document.body.classList.add('inCatalog');
        const { c, title, games } = cur, book = findSaved(c), local = !!c.localFile;
        const genres = [...new Set(games.flatMap(g => g.genre.split(',').map(v => v.trim()).filter(Boolean)))].sort();
        const added = games.filter(g => g.mark === 'new').length, changed = games.filter(g => g.mark === 'changed').length;
        const news = added + changed;
        const changeLabel = added && changed ? t('Изменения', 'Changes') : added ? t('Новое', 'New') : t('Изменено', 'Changed');
        if (!news)
            onlyNew = false;
        const filters = gameFilters(games, genres);
        if (cur.s.remote && !mediaOnly(c) && !cur.s.ydMenu) {
            cur.s.remoteLists ??= fileLists([...cur.s.files.keys()]).map(xml => ({ url: c.url, zip: c.zip, xml, localFile: c.localFile, remoteZip: c.remoteZip }));
        }
        const canSwitch = cur.s.ydMenu || (cur.s.remoteLists?.length || 0) > 1 ? true : cur.s.github ? cur.s.githubChoices().length > 1 : mediaOnly(c) && cur.s.remote && cur.s.systems().size > 1;
        const hint = folderMedia(c) ? t('Поиск по системам', 'Search systems') : t('Поиск по играм', 'Search games');
        app.innerHTML = `<div class="catalog-nav"><button class="back" data-a="back">${icon('arrow-left')}${t('Мои сборники', 'My collections')}</button>${canSwitch ? systemsButton() : ''}${mediaOnly(c) ? '' : '<button class="back" data-a="compare">' + icon('compare') + compareLabel() + '</button>'}</div>
 <div class="heading"><h2>${h(title)}</h2><span>${mediaCount(c, games.length)}</span><small class="provider">${icon(local ? 'folder-open' : 'cloud')}${c.localFile instanceof LocalFolder ? t('Папка с устройства', 'Local folder') : local ? t('ZIP с устройства', 'Local ZIP') : source(c.url)}</small>
 <div class="tools">${local ? '' : shareButton('book')}${btn('refresh', 'refresh-cw', t('Обновить', 'Refresh'))}${local ? '' : btn('save', 'bookmark', book ? t('Редактировать', 'Edit bookmark') : t('Сохранить сборник', 'Save collection'), book ? 'active savedFlag' : '')}</div></div>
 ${descriptionLine(collectionDescription(c))}
 ${cur.s.incomplete ? `<p role="status" class="index-warning">${h(cur.s.warning())} ${t('Показана только часть сборника. Повторите обновление позже.', 'Only part of this collection is shown. Try refreshing later.')}</p>` : ''}
 ${news ? `<div class="actions"><button data-a="new" class="${onlyNew ? 'active' : ''}" aria-pressed="${onlyNew}"><span>${changeLabel}</span><b>${news}</b></button><button data-a="seen">${t('Сбросить отметки', 'Mark seen')}</button></div>` : ''}
 ${comparisonPanel(cur)}
 <div class="filters game-filters">
 <div class="filter-search"><div class="input">${icon('search')}<input id="q" type="search" aria-label="${hint}" value="${h(search)}" placeholder="${hint}"></div>
 <button type="button" id="clear-filters" hidden>${icon('x')}${t('Сброс', 'Reset')}</button></div>
 ${filters.options}
 <div class="filter-order">${filters.last}
 <div class="views">${btn('list', 'list', t('Список', 'List'), !grid ? 'active' : '')}${btn('grid', 'layout-grid', t('Плитка', 'Grid'), grid ? 'active' : '')}</div></div>
 </div><div id="games"></div><div id="bar"></div>`;
        if (/(?:^|\/)roms\//i.test(cur.base) || fromFiles(c)) {
            void showNextImport(cur, el('#bar'));
        }
        bindFilters();
        el('#sort').value = sort;
        el('#sort').onchange = e => { sort = e.target.value; if (cur)
            write('order.' + id(cur.c), sort); render(); };
        render();
    }
    let covers = [], active = 0;
    const observer = new IntersectionObserver(entries => {
        for (const e of entries) {
            const img = e.target;
            if (e.isIntersecting)
                covers.push(img);
            else {
                const i = covers.indexOf(img);
                if (i >= 0)
                    covers.splice(i, 1);
            }
        }
        pump();
    }, { rootMargin: '140px' });
    function pump() {
        while (active < 4 && covers.length) {
            const img = covers.shift(), cat = cur;
            if (!img.isConnected || (!cat && !shelf))
                continue;
            observer.unobserve(img);
            active++;
            (async () => {
                try {
                    if (shelf)
                        return await shelfCover(img, shelf);
                    if (!cat)
                        return;
                    setPicture(img, await picture(cat, cat.base + img.dataset.path));
                    await revealCover(img, img.dataset.path);
                }
                catch {
                    img.hidden = true;
                }
                finally {
                    active--;
                    pump();
                }
            })();
        }
    }
    function render() {
        if (!cur)
            return;
        observer.disconnect();
        sizeObserver.disconnect();
        sizeQueue.length = 0;
        covers = [];
        limit = 0;
        const q = norm(search.trim());
        const cmp = comparisons.get(cur);
        shown = cur.games.filter(g => (!cmp || cmp.filter === "all" || cmp.rows.get(g.path) === cmp.filter) && extraKeys.every(k => !extra[k] || valuesFor(g, k).includes(extra[k])) && (!onlyNew || g.mark) && (!genre || g.genre.split(',').map(v => v.trim()).includes(genre)));
        if (sort === 'name') {
            const collator = new Intl.Collator(ru ? 'ru' : 'en', { numeric: true });
            shown.sort((a, b) => collator.compare(a.name, b.name));
        }
        if (sort === 'year')
            shown.sort((a, b) => b.year.localeCompare(a.year));
        if (q)
            shown = ranked(shown, q);
        const host = el('#games');
        host.className = grid ? 'grid' : 'rows';
        host.innerHTML = shown.length ? '' : `<p>${t('Игр не найдено', 'No games found')}</p>`;
        more();
        bar();
    }
    const manualIcon = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7C9 4 5 4 2 5v15c4-1 7 0 10 2 3-2 6-3 10-2V5c-3-1-7-1-10 2z"/><path d="M12 7v15"/></svg>';
    function getManualPath(g) {
        const p = mediaPath(g.node, 'manual');
        return /[.](pdf|txt)$/i.test(p) ? p : '';
    }
    function romSize(bytes) {
        if (!bytes || !Number.isFinite(bytes) || bytes < 0)
            return '';
        const units = ru ? ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'] : ['B', 'KB', 'MB', 'GB', 'TB'];
        let i = 0;
        while (bytes >= 1024 && i < units.length - 1) {
            bytes /= 1024;
            i++;
        }
        return bytes.toFixed(i ? 1 : 0) + ' ' + units[i];
    }
    function romMetaHTML(g) {
        const year = /^\d{4}$/.test(g.year) && g.year !== '0000' ? g.year : '';
        const info = [year];
        if (!grid)
            info.push(g.genre, g.players ? t('Игроки: ', 'Players: ') + g.players : '');
        const size = romSize(g.size);
        return '<span>' + h(info.filter(Boolean).join(' · ')) + '</span>' + (size ? '<span class="pick-size">' + h(size) + '</span>' : '');
    }
    // Use the download traversal without media, XML generation or ROM downloads.
    const needsSize = (g) => g.size === undefined;
    const sizingJobs = new WeakMap();
    function resolveSize(cat, g) {
        const pending = sizingJobs.get(g);
        if (pending)
            return pending;
        const job = async () => {
            if (!needsSize(g))
                return;
            if (!isDescriptor(g.path)) {
                const item = await cat.s.lookup(cat.base + g.path);
                if (item?.type === 'file') {
                    g.size = item.size;
                    g.sourcePath = item.path;
                }
                return;
            }
            const { add, files } = filePlanner(cat, 'universal', cat.s.signal, true);
            await add(g.path);
            const parts = new Map();
            for (const f of files.values()) {
                if (!f.sourcePath || !Number.isSafeInteger(f.size) || f.size <= 0)
                    return;
                parts.set(f.sourcePath, f.size);
            }
            g.parts = parts;
            g.size = [...parts.values()].reduce((a, b) => a + b, 0);
        };
        const result = job().finally(() => sizingJobs.delete(g));
        sizingJobs.set(g, result);
        return result;
    }
    const sizeQueue = [];
    let sizing = 0;
    const sizeObserver = new IntersectionObserver(entries => {
        for (const e of entries)
            if (e.isIntersecting) {
                sizeObserver.unobserve(e.target);
                const label = e.target, g = shown[Number(label.dataset.rom)];
                if (cur && g && label.isConnected)
                    sizeQueue.push({ label, cat: cur, g });
            }
        fillSizes();
    }, { rootMargin: '160px' });
    function fillSizes() {
        while (sizeQueue.length && sizing < 2) {
            const { label, cat, g } = sizeQueue.shift();
            if (cat.s.signal.aborted || (!label?.isConnected && !(cur === cat && selected.has(g.path))))
                continue;
            sizing++;
            resolveSize(cat, g).then(() => {
                if (cur === cat && selected.has(g.path))
                    updateBarSize();
                if (label?.isConnected && cur === cat)
                    label.innerHTML = romMetaHTML(g);
                else if (label && shelf)
                    showPickSize(label, g);
            }).catch(() => { }).finally(() => { sizing--; fillSizes(); });
        }
    }
    function more(step = 45) {
        el('#games').querySelector('.more')?.remove();
        const start = limit;
        limit = Math.min(shown.length, limit + step);
        const frag = document.createDocumentFragment();
        for (let i = start; i < limit; i++) {
            const g = shown[i], row = document.createElement('article'), manual = getManualPath(g);
            const desc = grid ? '' : field(g.node, 'desc');
            row.className = 'game' + (manual ? ' has-manual' : '');
            row.innerHTML = `<button class="card" data-a="game:${i}">${artStart(g.path)}${icon('gamepad-2')}${g.cover ? `<img alt="" data-path="${h(g.cover)}">` : ''}</span><span class="caption"><b title="${h(g.name)}">${h(g.name)}</b>${comparisonMark(g)}<small class="pick-meta" data-rom="${i}">${romMetaHTML(g)}</small>${desc ? `<span class="rom-desc">${h(desc)}</span>` : ''}</span></button>${manual ? `<button type="button" class="manual-icon" data-a="game-manual:${i}" title="${t('Руководство к игре', 'Game manual')}" aria-label="${h(t('Руководство к игре', 'Game manual') + ': ' + g.name)}">${manualIcon}</button>` : ''}<input type="checkbox" data-index="${i}" aria-label="${h(g.name)}" ${selected.has(g.path) ? 'checked' : ''}>${g.mark ? `<em class="game-mark ${g.mark === 'new' ? 'mark-new' : 'mark-updated'}">${g.mark === 'new' ? t('Новое', 'New') : t('Обновлено', 'Updated')}</em>` : ''}`;
            const badge = grid && row.querySelector('.cmp-mark');
            if (badge) {
                const stack = document.createElement('span');
                stack.className = 'cmp-stack';
                const card = row.querySelector('.card');
                badge.id = 'cmp-status-' + i;
                card.setAttribute('aria-describedby', badge.id);
                stack.append(badge);
                for (const selector of ['.game-mark', '.manual-icon']) {
                    const item = row.querySelector(selector);
                    if (item)
                        stack.append(item);
                }
                row.append(stack);
            }
            const img = row.querySelector('img');
            if (img)
                observer.observe(img);
            if (cur && !grid && !desc && g.description) {
                const cat = cur, summary = document.createElement('span');
                summary.className = 'rom-desc';
                row.querySelector('.caption').append(summary);
                const observer = new IntersectionObserver(entries => {
                    if (!entries.some(e => e.isIntersecting))
                        return;
                    observer.disconnect();
                    void readDescription(cat, g).then(text => summary.textContent = text).catch(() => { });
                });
                observer.observe(row);
            }
            if (cur)
                markPlaylist(row.querySelector('.caption b'), cur.c, g);
            if (cur && needsSize(g))
                sizeObserver.observe(row.querySelector('[data-rom]'));
            frag.append(row);
        }
        el('#games').append(frag);
        if (limit < shown.length)
            el('#games').insertAdjacentHTML('beforeend', `<button class="more" data-a="more">${t('Показать ещё', 'Show more')} · ${limit} / ${shown.length}</button>`);
    }
    function updateBarSize() {
        const size = el('#sum-rom');
        if (!size || !cur)
            return;
        let total = 0, partial = false;
        const seen = new Set();
        function include(path, bytes) {
            if (seen.has(path))
                return;
            seen.add(path);
            total += bytes;
        }
        for (const g of cur.games)
            if (selected.has(g.path)) {
                if (!g.size)
                    partial = true;
                else if (g.parts)
                    for (const [p, bytes] of g.parts)
                        include(p, bytes);
                else
                    include(g.sourcePath || cur.base + g.path, g.size);
            }
        size.textContent = total ? (partial ? '≥ ' : '') + romSize(total) : t('Размер при скачивании', 'Size at download');
    }
    function updateComparisonSelection() {
        const addShown = el('[data-a="cmp-select"]');
        if (!addShown)
            return;
        const remaining = shown.reduce((n, g) => n + Number(!selected.has(g.path)), 0);
        addShown.disabled = !shown.length;
        addShown.querySelector('span').textContent = !shown.length ? t('Нет игр', 'No games') :
            remaining ? t('Выбрать все', 'Select all') : t('Снять выбор', 'Deselect');
        const badge = addShown.querySelector('b');
        badge.hidden = !shown.length;
        badge.textContent = String(remaining || shown.length);
        if (cur) {
            const total = cur.games.length;
            const summary = el('#cmp-summary');
            const m = comparisons.get(cur);
            const text = m?.peer
                ? t('В текущем — ' + total + ' · Во втором — ' + m.otherCount, 'Current — ' + total + ' · Second — ' + m.otherCount) +
                    (shown.length === total ? '' : t(' · Показано ', ' · Showing ') + shown.length)
                : t('Показано ' + shown.length + ' из ' + total + (total % 10 === 1 && total % 100 !== 11 ? ' игры' : ' игр'), 'Showing ' + shown.length + ' of ' + count(total));
            if (summary.textContent !== text)
                summary.textContent = text;
        }
    }
    function bar() {
        updateComparisonSelection();
        const n = selected.size;
        if (n && cur) {
            for (const g of cur.games) {
                if (selected.has(g.path) && needsSize(g) && !sizingJobs.has(g) && !sizeQueue.some(x => x.g === g))
                    sizeQueue.unshift({ cat: cur, g });
            }
            fillSizes();
        }
        el('#bar').innerHTML = n ? `<b>${t('Выбрано', 'Selected')}: ${n}<small id="sum-rom"></small></b>${btn('pick-many', 'star', addTitle())}<button data-a="clear" aria-label="${t('Снять выбор', 'Clear')}">${icon('x')}<span>${t('Снять выбор', 'Clear')}</span></button><button class="primary" data-a="download">${icon('download')}${t('Скачать', 'Download')}</button>` : '';
        updateBarSize();
        document.querySelectorAll('[data-index]').forEach(x => x.checked = selected.has(shown[Number(x.dataset.index)].path));
    }
    function tiles() {
        return saved.map((s, i) => `<article><button data-a="saved:${i}" class="savedMain"><span class="system c${i % 4}">${icon('gamepad-2')}</span><span class="book-info"><b><span class="book-title">${h(s.title)}</span>${s.changes ? `<span class="bell" aria-label="${t('Изменений', 'Changes')}: ${s.changes}">${icon('bell')}${s.changes}</span>` : ''}</b><small>${source(s.url)} · ${s.stamp ? mediaCount(s, s.count) : t('Не проверено', 'Not checked')}</small></span></button>${btn('edit:' + i, 'settings-2', t('Редактировать', 'Edit bookmark'))}</article>`).join('');
    }
    function paintBooks() {
        const list = el('#books');
        if (list && !cur)
            list.innerHTML = tiles();
    }
    const checkedAt = (s) => !s.stamp ? t('Не проверено', 'Not checked') : t('Проверено', 'Checked') + ' · ' + new Date(s.stamp).toLocaleString(ru ? 'ru-RU' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    function paintBookmarkCheck(s) {
        const summary = el('#bookmark-changes');
        if (!summary || saved[editing] !== s)
            return;
        el('#last').textContent = checkedAt(s);
        summary.hidden = !s.changes;
        summary.textContent = !s.changes ? '' : s.added === undefined
            ? t('Изменений: ', 'Changes: ') + s.changes
            : t('Новое: ', 'New: ') + s.added + ' · ' + t('Изменено: ', 'Changed: ') + (s.changes - s.added);
    }
    const permission = () => 'Notification' in window && Notification.permission === 'granted';
    let single;
    function bookmarkToken() { return Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'); }
    function addBookmark(c) {
        popup(t('Новая закладка', 'New bookmark'), `<form class="book-picker" id="add-bookmark"><label>${t('Название', 'Title')}<input class="full" id="new-bookmark-name" maxlength="80" required value="${h(c.title.slice(0, 80))}"></label>
 ${descriptionEditor(collectionDescription(c.c))}
 <div class="actions"><button type="button" data-a="close">${t('Отмена', 'Cancel')}</button><button class="primary">${t('Сохранить', 'Save')}</button></div></form>`);
        el('#add-bookmark').onsubmit = async (e) => {
            e.preventDefault();
            const title = el('#new-bookmark-name').value.trim();
            if (!title || cur !== c)
                return;
            const old = findSaved(c.c);
            if (old) {
                edit(saved.indexOf(old));
                return;
            }
            const { url, xml, zip, remoteZip } = c.c;
            const book = { url, xml, zip, remoteZip, title, ...readDescriptionEditor(), count: c.s.incomplete ? 0 : c.games.length, stamp: c.s.incomplete ? 0 : Date.now(), changes: 0 };
            saved.push(book);
            cancel();
            if (c.s.incomplete)
                write('saved', saved);
            else
                await snapshot(book, c.games);
            if (cur !== c || !saved.includes(book))
                return;
            c.title = book.title;
            catalog();
            say(t('Добавлено в «Мои сборники»', 'Collection saved'));
        };
    }
    function edit(i) {
        editing = i;
        const s = saved[i];
        popup(t('Закладка', 'Bookmark'), `<label>${t('Название', 'Title')}<input class="full" id="rename" maxlength="80" value="${h(s.title)}"></label>
 ${descriptionEditor(s)}
 <div class="watch-panel">
 <label>${t('Автоматическая проверка', 'Automatic checks')}<select id="days" class="full">
 ${[t('Отключено', 'Off'), t('Раз в сутки', 'Daily'), t('Раз в 7 дней', 'Every 7 days'), t('Раз в 30 дней', 'Every 30 days')].map((title, i) => `<option value="${[0, 1, 7, 30][i]}">${title}</option>`).join('')}</select></label>
 <div id="alerts"><label>${icon('bell')}${t('Уведомления браузера', 'Browser notifications')}<input type="checkbox" role="switch" id="notify"></label><div id="test-wrap" hidden><button type="button" class="full" id="test-notification">${icon('bell')}${t('Тестовое уведомление', 'Test notification')}</button></div><small role="status" id="notice"></small></div>
 <small id="last">${checkedAt(s)}</small>
 <button type="button" class="full" id="check-one">${icon('refresh-cw')}${t('Проверить сейчас', 'Check now')}</button>
 <small id="bookmark-changes" aria-live="polite" hidden></small>
 <small role="status" id="check-result"></small></div>
 <dl class="bookmark-source"><div><dt>${icon('link-2')}${t('Ссылка', 'Link')}</dt><dd>${h(s.url)}</dd></div><div><dt>${icon('file-text')}${t('Список игр', 'Game list')}</dt><dd>${h(fromFiles(s) ? folder(s.xml) + t("По файлам", "From files") : s.xml)}</dd></div></dl>
 <div class="actions"><button data-a="delete">${icon('trash-2')}${t('Удалить', 'Delete')}</button><button class="primary" data-a="rename">${t('Сохранить', 'Save')}</button></div>`);
        el('#modal-title').insertAdjacentHTML('afterend', shareButton('bookmark'));
        paintBookmarkCheck(s);
        const days = el('#days'), notify = el('#notify'), notice = el('#notice');
        days.value = String(s.days || 0);
        const toggle = () => { el('#alerts').hidden = days.value === '0'; };
        days.onchange = toggle;
        toggle();
        notify.checked = !!s.notify && permission();
        const test = el('#test-notification'), wrap = el('#test-wrap');
        wrap.hidden = !notify.checked;
        const denied = () => { notify.checked = false; wrap.hidden = true; notice.textContent = t('Разрешите уведомления в настройках сайта.', 'Allow notifications in site settings.'); };
        if (!('Notification' in window) || !('serviceWorker' in navigator)) {
            notify.disabled = true;
            notice.textContent = t('Браузер не поддерживает уведомления.', 'Browser notifications unavailable.');
        }
        else if (Notification.permission === 'denied')
            denied();
        notify.onchange = async () => {
            wrap.hidden = true;
            notice.textContent = '';
            if (!notify.checked)
                return;
            try {
                if (!permission())
                    await Notification.requestPermission();
                if (!permission())
                    return denied();
                if (!await registration)
                    throw Error();
                wrap.hidden = !notify.checked;
            }
            catch {
                notify.checked = false;
                notice.textContent = t('Уведомления недоступны', 'Notifications unavailable');
            }
        };
        test.onclick = async () => {
            if (!permission())
                return denied();
            if (test.disabled || !notify.checked || !Number(days.value))
                return;
            test.disabled = true;
            notice.textContent = '';
            try {
                const reg = await registration;
                if (!reg?.active)
                    throw Error();
                if (!test.isConnected || !modal.open || !saved.includes(s))
                    return;
                // Only the bookmark identifier is needed for notification clicks, even before Save.
                if (!s.token) {
                    const books = read('saved', []).map(normalizeCounts), book = books.find(b => id(b) === id(s));
                    if (!book)
                        throw Error();
                    book.token ??= bookmarkToken();
                    localStorage.setItem('ssc.saved', JSON.stringify(books));
                    s.token = book.token;
                }
                await reg.showNotification('Save Sync Catalog', {
                    body: t('Тестовое уведомление · ', 'Test notification · ') + s.title,
                    tag: 'ssc-test-' + s.token, icon: './icon-192.png', data: { key: s.token }
                });
                notice.textContent = t('Проверьте шторку уведомлений и значок приложения.', 'Check your notifications and the app icon.');
            }
            catch {
                if (!permission())
                    denied();
                else
                    notice.textContent = t('Не удалось отправить уведомление. Проверьте разрешения приложения.', 'Could not send the notification. Check app permissions.');
            }
            finally {
                test.disabled = false;
            }
        };
        const button = el('#check-one'), result = el('#check-result');
        button.onclick = async () => {
            if (single) {
                single.abort();
                return;
            }
            const job = single = new AbortController(), label = button.innerHTML;
            button.textContent = t('Отмена', 'Cancel');
            result.textContent = t('Проверяем…', 'Checking…');
            try {
                const data = await probe(s, job.signal);
                if (job.signal.aborted || !saved.includes(s) || !modal.open)
                    return;
                await snapshot(s, data.games, false, true);
                if (job.signal.aborted || !saved.includes(s) || !modal.open)
                    return;
                if (cur && id(cur.c) === id(s)) {
                    data.s.ydMenu = cur.s.ydMenu;
                    data.s.signal = fresh();
                    cur = { ...data, title: s.title };
                    selected = new Set(data.games.filter(g => selected.has(g.path)).map(g => g.path));
                    catalog();
                }
                else
                    paintBooks();
                paintBookmarkCheck(s);
                result.textContent = s.changes ? '' : t('Изменений нет', 'No changes');
            }
            catch (e) {
                result.textContent = job.signal.aborted ? '' : errorText(e);
            }
            finally {
                button.innerHTML = label;
                if (single === job)
                    single = undefined;
            }
        };
    }
    async function probe(c, signal) {
        const source = new Source(c.url, signal, c.zip);
        await source.loadKnown(c);
        const data = await scan(source, c);
        signal.throwIfAborted();
        source.requireComplete();
        return data;
    }
    let registration;
    function syncWatch(s, alert = false) {
        if (!s.token || !registration)
            return;
        const msg = { type: 'save', book: { ...s }, ru, alert, base: s.days ? read('seen.' + id(s), []) : [] };
        void registration.then(reg => reg?.active?.postMessage(msg));
    }
    const retry = new Map();
    let checking = false, waitingForWorker = true;
    async function autoCheck() {
        if (waitingForWorker || checking || document.hidden || !navigator.onLine || task)
            return;
        checking = true;
        try {
            for (const s of saved) {
                if (task || document.hidden || modal.open)
                    break;
                const age = Date.now() - s.stamp;
                if (!s.days || age < s.days * 86400000 || Date.now() < (retry.get(id(s)) || 0) || cur && id(cur.c) === id(s))
                    continue;
                const job = new AbortController(), timer = setTimeout(() => job.abort(), 90000), stamp = s.stamp;
                try {
                    const data = await probe(s, job.signal);
                    if (saved.includes(s) && s.days && s.stamp === stamp && !task && (!cur || id(cur.c) !== id(s))) {
                        snapshot(s, data.games, false, true);
                        paintBooks();
                        paintBookmarkCheck(s);
                    }
                }
                catch {
                    retry.set(id(s), Date.now() + 900000);
                }
                finally {
                    clearTimeout(timer);
                }
            }
        }
        finally {
            checking = false;
        }
    }
    function startWatch() {
        window.addEventListener('storage', e => {
            if (e.key !== 'ssc.saved')
                return;
            const next = read('saved', []).map(normalizeCounts);
            if (cur && findSaved(cur.c) && !next.some(s => id(s) === id(cur.c)))
                cur.versions.clear();
            const active = saved[editing];
            saved = next.map(v => { const old = findSaved(v); return old ? Object.assign(old, v) : v; });
            if (el('#rename')) {
                editing = saved.indexOf(active);
                if (editing < 0)
                    cancel();
                else
                    paintBookmarkCheck(saved[editing]);
            }
            paintBooks();
            if (cur)
                updateDescriptionLine(collectionDescription(cur.c));
        });
        const activate = () => { if (!document.hidden) {
            void autoCheck();
        } };
        document.addEventListener('visibilitychange', activate);
        window.addEventListener('online', () => { retry.clear(); activate(); });
        window.addEventListener('pageshow', activate);
        setInterval(activate, 60000);
        const resume = () => { waitingForWorker = false; activate(); };
        if (!('serviceWorker' in navigator)) {
            resume();
            return;
        }
        const fallback = setTimeout(resume, 2500);
        registration = navigator.serviceWorker.register('./watch.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).catch(() => undefined);
        navigator.serviceWorker.addEventListener('message', e => {
            const msg = e.data;
            if (msg?.type !== 'results')
                return;
            for (const b of msg.books) {
                const s = saved.find(v => v.token === b.token);
                if (s?.days && b.stamp > s.stamp) {
                    normalizeCounts(b);
                    Object.assign(s, { stamp: b.stamp, count: b.count, changes: b.changes, added: b.added, revision: b.revision });
                    write('saved', saved);
                    paintBooks();
                    paintBookmarkCheck(s);
                }
            }
            if (waitingForWorker) {
                clearTimeout(fallback);
                for (const s of saved)
                    if (s.days && !msg.books.some((b) => b.token === s.token))
                        syncWatch(s);
                resume();
            }
        });
        void registration.then(reg => {
            if (reg?.active)
                reg.active.postMessage({ type: 'read' });
            else {
                clearTimeout(fallback);
                resume();
            }
        });
        const token = location.hash.match(/^#bookmark=([0-9-]+)$/)?.[1];
        if (token) {
            history.replaceState(null, '', location.pathname + location.search);
            const book = saved.find(s => s.token === token);
            if (book)
                void openURL(book.url, book);
        }
    }
    function displayRegion(value) {
        switch (value.trim().toLowerCase()) {
            case 'us':
            case 'usa': return t('США', 'USA');
            case 'jp':
            case 'jpn':
            case 'japan': return t('Япония', 'Japan');
            case 'eu':
            case 'eur':
            case 'europe': return t('Европа', 'Europe');
            case 'asi':
            case 'asia': return t('Азия', 'Asia');
            case 'wor':
            case 'world': return t('Весь мир', 'Worldwide');
            default: return value.trim();
        }
    }
    const gameMediaKinds = ['image', 'boxart', 'screenshot', 'video', 'manual', 'marquee', 'fanart', 'thumbnail', 'cartridge', 'boxback', 'titleshot', 'map', 'wheel', 'mix', 'bezel', 'magazine', 'box', 'logo', 'maps'];
    function galleryImages(g) {
        const seen = new Set();
        return gameMediaKinds.filter(k => {
            const p = mediaPath(g.node, k);
            if (['video', 'manual', 'magazine'].includes(k) || !/[.](png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(p) || seen.has(p))
                return false;
            seen.add(p);
            return true;
        });
    }
    function galleryIndex(current, delta, length) { return (current + delta + length) % length; }
    function currentCatalog() { return shelf?.cat ?? cur; }
    function showGame(g, openManual = false) {
        detail = g;
        const get = (k) => field(g.node, k);
        const meta = [
            [t('Год', 'Year'), g.year],
            [t('Жанр', 'Genre'), g.genre],
            [t('Разработчик', 'Developer'), get('developer')],
            [t('Издатель', 'Publisher'), get('publisher')],
            [t('Игроков', 'Players'), g.players.replace(/^(\d+)\s*-\s*(\d+)$/, '$1–$2')],
            [t('Регион', 'Region'), displayRegion(get('region'))]
        ].filter(([, value]) => value.trim());
        const tags = gameMediaKinds.filter(k => k !== 'manual' && mediaPath(g.node, k)), manual = getManualPath(g);
        popup(g.name, `<div class="game-body">${tags.length ? `<div class="game-media"><div id="preview"></div><div class="tags">${tags.map(k => `<button data-a="media:${k}" aria-pressed="false">${icon(k === 'video' ? 'play' : 'image')}${h(label(k))}</button>`).join('')}</div></div>` : ''}<div class="game-info">
 ${manual ? `<section class="manual-panel" aria-labelledby="manual-title">
  <div class="manual-row"><strong id="manual-title">${manualIcon}${t('Руководство к игре', 'Game manual')}<small>${manual.slice(-3).toUpperCase()}</small></strong>
  <div class="manual-actions"><button type="button" aria-label="${t('Открыть руководство', 'Open manual')}">${icon('external-link')}${t('Открыть', 'Open')}</button><button type="button" aria-label="${t('Скачать руководство', 'Download manual')}">${icon('download')}${t('Скачать', 'Download')}</button></div></div>
  <div class="manual-status" role="status"></div></section>` : ''}
 ${meta.length ? `<dl class="game-meta">${meta.map(([label, value]) => `<div><dt>${h(label)}</dt><dd>${h(value.trim())}</dd></div>`).join('')}</dl>` : ''}<p class="desc">${h(get('desc'))}</p><small><strong>${/\.m3u$/i.test(g.path) ? t('Плейлист дисков', 'Disc playlist') : mediaOnly(currentCatalog().c) ? t('Медиа', 'Media') : t('Файл игры', 'Game file')}:</strong> ${h(g.path)}</small></div></div>
 <div class="actions game-actions"><button data-a="toggle">${selected.has(g.path) ? t('Снять выбор', 'Deselect') : t('Выбрать', 'Select')}</button><button class="primary" data-a="single">${icon('download')}${t('Скачать', 'Download')}</button></div>`, true);
        const cur = currentCatalog();
        if (shelf) {
            const button = el('[data-a="toggle"]');
            button.dataset.a = 'remove-current';
            button.textContent = t('Убрать из подборки', 'Remove from playlist');
        }
        if (cur) {
            if (g.description) {
                const box = el('.game-info .desc');
                void readDescription(cur, g).then(text => box.textContent = text).catch(() => { });
            }
            if (!cur.c.localFile)
                el('#modal-title').insertAdjacentHTML('afterend', shareButton('game'));
            const picked = inPlaylist(cur.c, g);
            el('#modal-title').insertAdjacentHTML('afterend', btn('pick-one', 'star', addTitle(), picked ? 'active' : ''));
        }
        if (tags.length && !['video', 'magazine'].includes(tags[0]))
            preview(tags[0]);
        if (manual) {
            const panel = el('.manual-panel');
            const [view, save] = panel.querySelectorAll('button');
            view.onclick = () => loadManual(panel, manual, 'view');
            save.onclick = () => loadManual(panel, manual, 'save');
            if (openManual) {
                view.focus();
                panel.scrollIntoView({ block: 'nearest' });
            }
        }
    }
    function label(k) {
        if (k === 'box')
            return t('Обложка (Recalbox)', 'Box (Recalbox)');
        if (k === 'logo')
            return t('Логотип', 'Logo');
        if (k === 'maps')
            return t('Карты', 'Maps');
        if (k === 'tips')
            return t('Советы', 'Tips');
        const dict = { image: 'Изображение', boxart: 'Обложка', screenshot: 'Скриншот', video: 'Видео', manual: 'Руководство', marquee: 'Баннер', fanart: 'Фон', thumbnail: 'Миниатюра', cartridge: 'Картридж', boxback: 'Оборот', titleshot: 'Заставка', map: 'Карта', wheel: 'Логотип', mix: 'Коллаж', bezel: 'Рамка', magazine: 'Журнал' };
        return ru ? dict[k] || k : k[0].toUpperCase() + k.slice(1);
    }
    async function readManualFile(cat, p, signal) {
        const filename = p;
        const pdf = /[.]pdf$/i.test(filename), max = 128 * 1024 * 1024;
        if (!pdf && !/[.]txt$/i.test(filename))
            fail(t('Поддерживаются руководства PDF и TXT', 'Manuals must be PDF or TXT'));
        const res = await cat.s.retrieve(cat.base + p, signal, max);
        if (Number(res.headers.get('content-length')) > max) {
            await res.body?.cancel();
            fail(t('Руководство превышает 128 МиБ', 'Manual exceeds 128 MiB'));
        }
        if (!res.body || /text\/html/i.test(res.headers.get('content-type') || '')) {
            await res.body?.cancel();
            return fail(t('Руководство недоступно', 'Manual unavailable'));
        }
        const reader = res.body.getReader(), chunks = [];
        let size = 0;
        try {
            for (;;) {
                const { value, done } = await reader.read();
                if (done)
                    break;
                size += value.length;
                if (size > max) {
                    await reader.cancel();
                    fail(t('Руководство превышает 128 МиБ', 'Manual exceeds 128 MiB'));
                }
                chunks.push(value);
            }
        }
        finally {
            reader.releaseLock();
        }
        signal.throwIfAborted();
        if (!size)
            fail(t('Руководство недоступно', 'Manual unavailable'));
        const blob = makeBlob(chunks, pdf ? 'application/pdf' : 'text/plain');
        if (pdf && !new TextDecoder().decode(await blob.slice(0, 1024).arrayBuffer()).includes('%PDF-'))
            fail(t('Некорректный PDF', 'Invalid PDF'));
        return blob;
    }
    let previewToken = 0, manualRequest, manualUrl = '', activeImageGallery;
    function resetMediaPreview() {
        previewToken++;
        manualRequest?.abort();
        manualRequest = undefined;
        if (manualUrl) {
            const old = manualUrl;
            manualUrl = '';
            window.setTimeout(() => URL.revokeObjectURL(old), 60000);
        }
    }
    async function loadManual(panel, p, action) {
        const cat = currentCatalog();
        if (!cat || !panel.isConnected || manualRequest)
            return;
        const status = panel.querySelector('.manual-status');
        const buttons = panel.querySelectorAll('button');
        // Reserve the tab during the click so the browser permits async file loading.
        const tab = action === 'view' ? window.open('about:blank', '_blank') : null;
        if (action === 'view' && !tab) {
            status.textContent = t('Разрешите открытие новой вкладки или скачайте руководство.', 'Allow pop-ups or download the manual.');
            return;
        }
        if (tab) {
            tab.opener = null;
            tab.document.body.textContent = t('Загрузка руководства…', 'Loading manual…');
        }
        const controller = new AbortController();
        manualRequest = controller;
        const signal = controller.signal;
        const closePending = () => { if (tab && !tab.closed)
            tab.close(); };
        signal.addEventListener('abort', closePending, { once: true });
        buttons.forEach(b => b.disabled = true);
        status.textContent = t('Загрузка руководства…', 'Loading manual…');
        try {
            if (!manualUrl) {
                const blob = await readManualFile(cat, p, signal);
                signal.throwIfAborted();
                manualUrl = URL.createObjectURL(blob);
            }
            if (tab) {
                if (!tab.closed)
                    tab.location.replace(manualUrl);
            }
            else {
                const link = document.createElement('a');
                link.href = manualUrl;
                link.download = leaf(p);
                panel.append(link);
                link.click();
                link.remove();
            }
            status.textContent = '';
        }
        catch (e) {
            closePending();
            if (!signal.aborted)
                status.textContent = errorText(e);
        }
        finally {
            signal.removeEventListener('abort', closePending);
            buttons.forEach(b => b.disabled = false);
            if (manualRequest === controller)
                manualRequest = undefined;
        }
    }
    async function preview(k, restoreFocus = false) {
        const host = el('#preview'), cat = currentCatalog(), game = detail;
        if (!host || !cat || !game)
            return;
        const p = mediaPath(game.node, k);
        if (!p)
            return;
        for (const button of modal.querySelectorAll('.tags button')) {
            const active = button.dataset.a === 'media:' + k;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        }
        const token = ++previewToken, alive = () => token === previewToken && host.isConnected;
        host.innerHTML = icon('loader-circle');
        try {
            if (cat.s.remote && k === 'magazine' && !/\.(pdf|txt)$/i.test(p))
                fail(t('Неподдерживаемый формат журнала', 'Unsupported magazine format'));
            const url = k === 'video' || k === 'magazine' ? await cat.s.link(cat.base + p) : await picture(cat, cat.base + p);
            if (!alive())
                return;
            if (k === 'magazine') {
                host.innerHTML = `<a href="${h(String(url))}" target="_blank" rel="noopener noreferrer">${icon('external-link')}${h(leaf(p))}</a>`;
                return;
            }
            const elem = document.createElement(k === 'video' ? 'video' : 'img');
            elem.setAttribute('referrerpolicy', 'no-referrer');
            elem.onerror = () => { if (alive())
                host.textContent = t('Файл недоступен', 'File unavailable'); };
            if (elem instanceof HTMLVideoElement) {
                elem.src = String(url);
                elem.controls = true;
                elem.playsInline = true;
                elem.preload = 'metadata';
                host.replaceChildren(elem);
                return;
            }
            setPicture(elem, url);
            elem.alt = '';
            if (!/[.](png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(p)) {
                host.replaceChildren(elem);
                return;
            }
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'zoom-trigger';
            button.dataset.a = 'imagezoom:' + k;
            button.setAttribute('aria-label', t('Открыть изображение на весь экран', 'Open image full screen'));
            button.append(elem);
            host.replaceChildren(button);
            if (restoreFocus)
                button.focus({ preventScroll: true });
        }
        catch (e) {
            if (alive())
                host.textContent = errorText(e);
        }
    }
    function showImageGallery(k) {
        const game = detail, cat = currentCatalog(), host = el('#preview');
        if (!game || !cat || !host || activeImageGallery?.open)
            return;
        const choices = galleryImages(game);
        if (!choices.length)
            return;
        const initialPath = mediaPath(game.node, k);
        let i = Math.max(0, choices.findIndex(kind => mediaPath(game.node, kind) === initialPath)), serial = 0;
        const box = document.createElement('dialog');
        activeImageGallery = box;
        box.className = 'image-gallery';
        box.setAttribute('aria-label', t('Просмотр изображений', 'Image viewer'));
        box.innerHTML = `<div class="gallery-head"><div class="gallery-caption" role="status"></div><button type="button" class="square gallery-close" autofocus aria-label="${t('Закрыть', 'Close')}">${icon('x')}</button></div><div class="gallery-stage"></div>${choices.length > 1 ? `<div class="gallery-nav"><button type="button" class="square gallery-prev" aria-label="${t('Предыдущее', 'Previous')}">${icon('arrow-left')}</button><button type="button" class="square gallery-next" aria-label="${t('Следующее', 'Next')}">${icon('arrow-right')}</button></div>` : ''}`;
        const stage = box.querySelector('.gallery-stage'), caption = box.querySelector('.gallery-caption');
        async function show() {
            const req = ++serial, kind = choices[i];
            caption.textContent = label(kind) + ' · ' + (i + 1) + ' / ' + choices.length;
            stage.textContent = t('Загрузка изображения…', 'Loading image…');
            const valid = () => box.open && req === serial;
            try {
                const url = await picture(cat, cat.base + mediaPath(game.node, kind));
                if (!valid())
                    return;
                const image = document.createElement('img');
                image.alt = label(kind);
                image.referrerPolicy = 'no-referrer';
                image.draggable = false;
                image.onload = () => { if (valid())
                    stage.replaceChildren(image); };
                image.onerror = () => { if (valid())
                    stage.textContent = t('Не удалось загрузить изображение', 'Image could not be loaded'); };
                setPicture(image, url);
            }
            catch (e) {
                if (valid())
                    stage.textContent = errorText(e);
            }
        }
        function step(delta) { if (choices.length < 2)
            return; i = galleryIndex(i, delta, choices.length); void show(); }
        box.querySelector('.gallery-close').onclick = () => box.close();
        const prev = box.querySelector('.gallery-prev'), next = box.querySelector('.gallery-next');
        if (prev)
            prev.onclick = () => step(-1);
        if (next)
            next.onclick = () => step(1);
        box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            step(e.key === 'ArrowLeft' ? -1 : 1);
        } });
        let touch;
        stage.addEventListener('pointerdown', e => { if (e.isPrimary && e.pointerType !== 'mouse') {
            touch = { x: e.clientX, y: e.clientY, id: e.pointerId };
            stage.setPointerCapture(e.pointerId);
        } });
        stage.addEventListener('pointercancel', () => { touch = undefined; });
        stage.addEventListener('pointerup', e => {
            if (!touch || touch.id !== e.pointerId)
                return;
            const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
            touch = undefined;
            if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.3)
                step(dx < 0 ? 1 : -1);
        });
        const trigger = document.activeElement;
        box.addEventListener('close', () => {
            serial++;
            box.remove();
            if (activeImageGallery === box)
                activeImageGallery = undefined;
            if (!modal.open || !host.isConnected || detail !== game || currentCatalog() !== cat)
                return;
            if (mediaPath(game.node, choices[i]) === initialPath && trigger instanceof HTMLElement && trigger.isConnected)
                trigger.focus({ preventScroll: true });
            else
                void preview(choices[i], true);
        }, { once: true });
        closeOnBackdrop(box, () => box.close());
        document.body.append(box);
        box.showModal();
        void show();
    }
    let batch = [];
    const profiles = ['universal', 'Batocera', 'KNULLI', 'RetroBat', 'RetroPie', 'legacy', 'recalbox', 'ROCKNIX', 'ArkOS', 'OnionOS', 'NextUI', 'muOS', 'AmberELEC', 'EmuELEC', 'spruceOS'];
    const usesLayout = (profile) => profile === 'NextUI' || profile === 'muOS';
    const usesMiyooList = (profile) => profile === 'OnionOS' || profile === 'spruceOS';
    const listName = (profile) => usesLayout(profile) ? '' : usesMiyooList(profile) ? 'miyoogamelist.xml' : 'gamelist.xml';
    const muosCatalogues = ['Nintendo NES - Famicom', 'Nintendo SNES - SFC', 'Nintendo Game Boy', 'Nintendo Game Boy Color',
        'Nintendo Game Boy Advance', 'Nintendo N64', 'Nintendo DS', 'Nintendo Famicom Disk System',
        'Sega Mega Drive - Genesis', 'Sega Saturn', 'Sega SG-1000', 'Sony PlayStation', 'SNK Neo Geo'];
    const fileStem = (p) => leaf(p).replace(/\.[^.]+$/, '');
    const descriptions = new WeakMap();
    function readDescription(cat, g, signal = cat.s.signal) {
        if (!g.description || gameDescription(g))
            return Promise.resolve(gameDescription(g));
        const prior = descriptions.get(g);
        if (prior)
            return prior;
        const load = async () => {
            const text = (await boundedData(await cat.s.retrieve(g.description, signal, 256 * 1024), 256 * 1024)).text();
            const tag = g.node.ownerDocument.createElement('desc');
            tag.textContent = (await text).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').trim();
            g.node.append(tag);
            return tag.textContent;
        };
        const task = load().catch(e => { descriptions.delete(g); throw e; });
        descriptions.set(g, task);
        return task;
    }
    const gameDescription = (g) => g.node.querySelector('desc')?.textContent?.trim() || '';
    function profileName(p) {
        if (p === 'universal')
            return t('Без привязки к системе', 'No specific system');
        if (p === 'legacy')
            return t('Recalbox до 10.1', 'Recalbox before 10.1');
        if (p === 'ArkOS')
            return 'ArkOS / dArkOS';
        if (p === 'spruceOS')
            return 'spruceOS 4.x';
        return p === 'recalbox' ? 'Recalbox 10.1' : p;
    }
    const artSources = ['image', 'screenshot', 'boxart', 'box', 'thumbnail', 'mix', 'titleshot'];
    const standard = 'image thumbnail marquee wheel boxart boxback cartridge titleshot fanart mix map bezel video manual magazine'.split(' ');
    const targets = {
        universal: media, legacy: ['image', 'thumbnail', 'video'], RetroPie: ['image', 'thumbnail', 'marquee', 'video'],
        recalbox: ['image', 'box', 'logo', 'video', 'manual', 'maps', 'tips'],
        ROCKNIX: standard.filter(k => k !== 'bezel'), ArkOS: ['image', 'thumbnail', 'marquee', 'video'],
        OnionOS: ['image', 'manual'], NextUI: ['image'], muOS: ['image', 'screenshot', 'description', 'manual'], spruceOS: ['image']
    };
    function profileKinds(p) { return targets[p] || standard; }
    function mediaKey(p) { return p === 'universal' ? 'downloadMedia' : 'downloadMedia.' + p; }
    function preferences(p) {
        const saved = read(mediaKey(p), ['image']);
        return new Set(Array.isArray(saved) ? profileKinds(p).filter(k => saved.includes(k)) : ['image']);
    }
    function assetsFor(g) {
        const assets = new Map();
        for (const child of g.node.children) {
            if (child.tagName === 'maps' && child.childElementCount) {
                const paths = [...child.children].filter(m => m.tagName === 'map').map(m => path(m.getAttribute('path') || '')).filter(Boolean);
                if (paths.length)
                    assets.set('maps', paths);
                continue;
            }
            if (!media.includes(child.tagName) || child.childElementCount)
                continue;
            const p = path(child.textContent || '');
            if (!p)
                continue;
            const values = assets.get(child.tagName) || [];
            if (!values.includes(p))
                values.push(p);
            assets.set(child.tagName, values);
        }
        return assets;
    }
    // Source priorities apply per game. An explicit art choice falls back to the original image.
    function resolveMedia(assets, profile, art, key) {
        if (profile === 'universal')
            return assets.get(key) || [];
        const aliases = {
            image: [art, 'image', 'screenshot', 'mix', 'boxart', 'box', 'thumbnail', 'titleshot'],
            box: ['box', 'boxart', 'thumbnail'], boxart: ['boxart'], thumbnail: ['thumbnail', 'box'],
            logo: ['logo', 'marquee', 'wheel'], marquee: ['marquee', 'logo', 'wheel'],
            maps: ['maps', 'map'], map: ['map', 'maps']
        };
        if (['legacy', 'RetroPie', 'ArkOS', 'ROCKNIX', 'AmberELEC', 'EmuELEC'].includes(profile))
            aliases.thumbnail = ['thumbnail', 'boxart', 'box'];
        if (usesMiyooList(profile) || usesLayout(profile))
            aliases.image = [art, 'boxart', 'box', 'thumbnail', 'image', 'screenshot', 'mix', 'titleshot'];
        for (const source of aliases[key] || [key]) {
            const values = assets.get(source);
            if (!values)
                continue;
            if (profile === 'recalbox' && key === 'manual' && !/\.pdf$/i.test(values[0]))
                continue;
            if (usesMiyooList(profile) || usesLayout(profile)) {
                const supported = values.find(p => key === 'manual' ? (profile === 'muOS' ? /\.txt$/i : /\.pdf$/i).test(p) : /\.(png|jpe?g|jfif|webp|gif|bmp|avif)$/i.test(p));
                if (supported)
                    return [supported];
                continue;
            }
            return key === 'maps' ? values : [values[0]];
        }
        return [];
    }
    function profileLabel(p, k) {
        if (k === 'box' && p === 'recalbox')
            return t('Обложка', 'Box art');
        if (k === 'marquee' && ['RetroPie', 'ArkOS', 'ROCKNIX', 'AmberELEC', 'EmuELEC'].includes(p))
            return label('logo');
        if ((k === 'image' && (usesMiyooList(p) || usesLayout(p))) || (k === 'thumbnail' && ['ROCKNIX', 'AmberELEC', 'EmuELEC'].includes(p)))
            return t('Обложка', 'Cover art');
        if (k === 'description')
            return t('Описание', 'Description');
        if (k === 'manual' && p === 'muOS')
            return t('Руководство (TXT)', 'Manual (TXT)');
        return label(k);
    }
    function download(games) {
        batch = games;
        if (mediaOnly(currentCatalog().c))
            return mediaDownload(games);
        const saved = read('profile', 'universal');
        const initial = profiles.includes(saved) ? saved : 'universal';
        const sources = games.map(assetsFor);
        const option = (value, name) => `<option value="${value}">${h(name)}</option>`;
        popup(t('Скачать', 'Download') + ' · ' + count(games.length), `<div class="export-fields">
 <label>${t('Система для скачивания', 'Download for')}<select id="target-os">${profiles.map(p => option(p, profileName(p))).join('')}</select></label>
 <label hidden>${t('Основное изображение', 'Main image')}<select id="art-source"></select></label>
 <label hidden>${t('Каталог системы в muOS', 'muOS system catalogue')}<select id="muos-catalogue">
 ${option('', t('Выберите систему', 'Choose a system'))}${muosCatalogues.map(c => option(c, c)).join('')}${option('custom', t('Другая папка…', 'Other folder…'))}</select></label>
 <label hidden>${t('Точное имя папки в MUOS/info/catalogue', 'Exact folder name under MUOS/info/catalogue')}<input id="muos-custom" type="text" maxlength="100" autocomplete="off"></label></div>
 <b>${t('Включить в сборник', 'Include in collection')}</b><p id="export-summary"></p><small id="bytes" role="status"></small>
 <div class="checks" id="export-media"></div>
 <div class="actions"><button data-a="files">${t('По файлам', 'Individual files')}</button><button class="primary" data-a="zip">${icon('download')}${t('Скачать ZIP', 'Download ZIP')}</button></div>`);
        const target = el('#target-os'), art = el('#art-source'), checks = el('#export-media');
        const catalogue = el('#muos-catalogue'), custom = el('#muos-custom');
        const cur = currentCatalog();
        const savedCatalogue = cur ? read('muos.catalogue.' + id(cur.c), '') : '';
        catalogue.value = !savedCatalogue || muosCatalogues.includes(savedCatalogue) ? savedCatalogue : 'custom';
        if (catalogue.value === 'custom')
            custom.value = savedCatalogue;
        const showCatalogue = () => {
            catalogue.parentElement.hidden = target.value !== 'muOS';
            custom.parentElement.hidden = target.value !== 'muOS' || catalogue.value !== 'custom';
        };
        catalogue.onchange = () => { catalogue.setCustomValidity(''); showCatalogue(); };
        custom.oninput = () => custom.setCustomValidity('');
        target.value = initial;
        const available = artSources.filter(k => sources.some(s => s.has(k)));
        art.innerHTML = option('auto', t('Автоматически', 'Automatic')) + available.map(k => option(k, label(k))).join('');
        function renderOptions() {
            const p = target.value, selected = preferences(p);
            const xmlName = listName(p);
            el('#export-summary').textContent = xmlName ? t('Игры, связанные диски и ', 'Games, linked discs and ') + xmlName : t('Игры и связанные диски', 'Games and linked discs');
            showCatalogue();
            const preferred = read('art.' + p, 'auto');
            art.value = available.includes(preferred) ? preferred : 'auto';
            art.parentElement.hidden = p === 'universal' || available.length < 2;
            const keys = profileKinds(p).filter(k => (k === 'description' ? games.some(g => g.description || gameDescription(g)) : sources.some(s => resolveMedia(s, p, art.value, k).length)));
            const paired = keys.includes('wheel') && keys.includes('marquee') && sources.every(s => resolveMedia(s, p, art.value, 'wheel')[0] === resolveMedia(s, p, art.value, 'marquee')[0]);
            const group = (k) => paired && k === 'marquee' ? ['marquee', 'wheel'] : [k];
            checks.innerHTML = keys.filter(k => !paired || k !== 'wheel').map(k => `<label><input type="checkbox" name="media" value="${group(k).join(' ')}" ${group(k).some(tag => selected.has(tag)) ? 'checked' : ''}>${h(group(k).length > 1 ? t('Логотип и баннер', 'Logo and marquee') : profileLabel(p, k))}</label>`).join('');
        }
        let estimateTimer = 0;
        const estimate = () => {
            clearTimeout(estimateTimer);
            previewSizeJob?.abort();
            const size = el('#bytes'), cat = currentCatalog();
            size.textContent = t('Считаем размер…', 'Calculating size…');
            estimateTimer = window.setTimeout(async () => {
                if (!size.isConnected)
                    return;
                const job = previewSizeJob = new AbortController();
                const kinds = [...checks.querySelectorAll('input:checked')].flatMap(e => e.value.split(' '));
                const options = { profile: target.value, kinds, art: art.value, catalogue: 'preview' };
                try {
                    const { files } = await plan(cat, games, options, job.signal, true);
                    if (!size.isConnected || job.signal.aborted)
                        return;
                    const sum = files.reduce((n, f) => n + f.size, 0);
                    size.textContent = (sum ? t('Исходные файлы · ', 'Source files · ') + (files.some(f => !f.size) ? '≥ ' : '') + romSize(sum) : t('Размер неизвестен', 'Size unavailable'));
                }
                catch (e) {
                    if (!job.signal.aborted && size.isConnected)
                        size.textContent = errorText(e);
                }
            }, 260);
        };
        target.onchange = () => { write('profile', target.value); renderOptions(); estimate(); };
        art.onchange = () => {
            write('art.' + target.value, art.value);
            const image = checks.querySelector('input[value="image"]');
            if (image && !image.checked)
                image.click();
            estimate();
        };
        checks.onchange = e => {
            const input = e.target;
            const selected = preferences(target.value);
            for (const tag of input.value.split(' ')) {
                if (input.checked)
                    selected.add(tag);
                else
                    selected.delete(tag);
            }
            write(mediaKey(target.value), [...selected]);
            estimate();
        };
        renderOptions();
        estimate();
    }
    const commonFields = 'name sortname desc rating releasedate developer publisher genre players'.split(' ');
    const extendedFields = 'family genres arcadesystemname crc32 md5 lang region kidgame'.split(' ');
    function exportGame(doc, g, options, index) {
        const { profile, art, kinds } = options, assets = assetsFor(g);
        const node = doc.importNode(g.node, true), paths = new Map();
        const universal = profile === 'universal';
        const extended = profileKinds(profile) === standard || profile === 'ROCKNIX';
        if (usesMiyooList(profile)) {
            const item = doc.createElement('game');
            const field = (tag, value) => {
                const el = doc.createElement(tag);
                el.textContent = value;
                item.append(el);
            };
            field('path', './' + g.path);
            field('name', g.name);
            const stem = g.path.replace(/\.[^/.]+$/, '');
            if (kinds.includes('image')) {
                const [file] = resolveMedia(assets, profile, art, 'image');
                if (file) {
                    const dest = 'Imgs/' + stem + '.png';
                    field('image', './' + dest);
                    paths.set(dest, file);
                }
            }
            if (profile === 'OnionOS' && kinds.includes('manual')) {
                const [file] = resolveMedia(assets, profile, art, 'manual');
                if (file)
                    paths.set('Manuals/' + stem + '.pdf', file);
            }
            doc.documentElement.append(item);
            return paths;
        }
        for (const child of [...node.children]) {
            const k = child.tagName;
            if (k === 'path' || media.includes(k)) {
                child.remove();
                continue;
            }
            if (universal)
                continue;
            if (!commonFields.includes(k) && !(extended && extendedFields.includes(k)) && !(k === 'kidgame' && ['RetroPie', 'ArkOS'].includes(profile))) {
                child.remove();
                continue;
            }
            if (k === 'players' && ['RetroPie', 'ArkOS'].includes(profile)) {
                const range = child.textContent?.trim().match(/^(?:\d+\s*[-–]\s*)?(\d+)$/);
                if (range)
                    child.textContent = range[1];
                else
                    child.remove();
            }
        }
        const rom = doc.createElement('path');
        rom.textContent = './' + g.path;
        node.prepend(rom);
        for (const key of kinds) {
            const files = resolveMedia(assets, profile, art, key);
            if (key === 'maps' && files.length) {
                const maps = doc.createElement('maps');
                const original = [...g.node.querySelectorAll('maps > map')];
                const relocate = profile === 'recalbox' && files.some(f => folder(f) !== folder(files[0]));
                files.forEach((file, i) => {
                    const dest = relocate ? 'media/maps/ssc-' + index + '-' + i + '-' + leaf(file) : file;
                    const map = doc.createElement('map');
                    const title = original.find(m => path(m.getAttribute('path') || '') === file)?.getAttribute('title') || leaf(file).replace(/\.[^.]+$/, '');
                    map.setAttribute('title', title.replaceAll('|', ' '));
                    map.setAttribute('path', './' + dest);
                    maps.append(map);
                    paths.set(dest, file);
                });
                node.append(maps);
                continue;
            }
            for (const file of files) {
                const tag = doc.createElement(key);
                tag.textContent = './' + file;
                node.append(tag);
                paths.set(file, file);
            }
        }
        doc.documentElement.append(node);
        return paths;
    }
    function filePlanner(cat, profile, signal, estimate, playlist = false) {
        const miyoo = usesMiyooList(profile), outputName = listName(profile);
        const origins = new Map(), files = new Map(), visiting = new Set();
        const s = estimate ? cat.s : new Source(cat.c.url, signal, cat.c.zip, cat.c.localFile);
        s.files = cat.s.files;
        s.remote = cat.s.remote;
        s.aliases = cat.s.aliases;
        s.extraMedia = cat.s.extraMedia;
        s.deferredMedia = cat.s.deferredMedia;
        async function add(p, dest = p, png) {
            signal.throwIfAborted();
            if (!path(p) || !path(dest) || visiting.has(p) || visiting.size > 32 || norm(p) === 'gamelist.xml' || norm(dest) === outputName)
                fail(t('Некорректная ссылка: ', 'Invalid reference: ') + p);
            const key = miyoo || usesLayout(profile) ? norm(dest) : dest;
            const prior = origins.get(key);
            if (prior && (prior !== p || !files.has(dest)))
                fail(t('Совпадают имена файлов: ', 'File name collision: ') + dest);
            if (files.has(dest))
                return;
            origins.set(key, p);
            visiting.add(p);
            if (!estimate)
                el('#status').textContent = p;
            const info = await s.lookup(cat.base + p);
            if (!info || info.type !== 'file')
                throw Error(t('Не найден файл: ', 'Missing file: ') + p);
            const attached = s.extraMedia.has(cat.base + p), actual = attached ? cat.base + p : info.path;
            const deferred = attached || s.remote || playlist && s.yd;
            const url = deferred || estimate ? '' : await s.link(info.path);
            if (isDescriptor(p)) {
                for (const name of await discRefs(s, info.path)) {
                    const rel = path(name);
                    if (!rel)
                        fail(t('Недоступный путь: ', 'Invalid path: ') + name);
                    await add(folder(p) + rel, folder(dest) + rel);
                }
                if (/\.ccd$/i.test(p)) {
                    const sub = p.slice(0, -4) + '.sub';
                    if (await s.lookup(cat.base + sub))
                        await add(sub, folder(dest) + leaf(sub));
                }
            }
            visiting.delete(p);
            files.set(dest, { name: dest, sourcePath: info.path, renew: s.renewal(info.path, signal), size: info.size || 0, url, png, open: deferred ? (signal, max) => s.retrieve(actual, signal, max) : undefined, renamed: miyoo && dest !== p });
        }
        return { add, files, origins };
    }
    async function plan(cat, games, options, signal, estimate = false, playlist = false) {
        const doc = document.implementation.createDocument('', 'gameList');
        const { profile, art, kinds } = options, outputName = listName(profile), miyoo = usesMiyooList(profile);
        const next = profile === 'NextUI', muos = profile === 'muOS', catalogue = options.catalogue || '';
        if (muos && !safeCatalogue(catalogue))
            fail(t('Укажи папку каталога muOS', 'Choose a muOS catalogue folder'));
        const muRoot = 'MUOS/info/catalogue/' + catalogue + '/';
        const { add, files, origins } = filePlanner(cat, profile, signal, estimate, playlist);
        const destinations = [];
        for (const [index, game] of games.entries()) {
            const stem = fileStem(game.path), relative = folder(game.path);
            const multi = next && /\.m3u$/i.test(game.path);
            // NextUI auto-launches a playlist when its stem matches the containing folder.
            const inside = multi && leaf(relative.slice(0, -1)) === stem;
            const destination = muos ? 'ROMS/' + catalogue + '/' + game.path :
                multi && !inside ? relative + stem + '/' + leaf(game.path) : game.path;
            await add(game.path, destination);
            destinations.push(destination);
            if (!estimate && game.description && (muos ? kinds.includes('description') : !next && !miyoo))
                await readDescription(cat, game, signal);
            if (next || muos) {
                const assets = assetsFor(game);
                for (const kind of kinds) {
                    if (muos && kind === 'description') {
                        if (estimate && game.description && !gameDescription(game)) {
                            const dest = muRoot + 'text/' + stem + '.txt';
                            files.set(dest, { name: dest, size: (await cat.s.lookup(game.description))?.size || 0, url: '' });
                            continue;
                        }
                        const description = gameDescription(game);
                        if (!description)
                            continue;
                        const dest = muRoot + 'text/' + stem + '.txt', key = norm(dest);
                        if (origins.has(key))
                            fail(t('Совпадают имена файлов: ', 'File name collision: ') + dest);
                        origins.set(key, game.path);
                        files.set(dest, { name: dest, size: new TextEncoder().encode(description).byteLength, url: '', text: description });
                        continue;
                    }
                    const [file] = resolveMedia(assets, profile, art, kind);
                    if (!file)
                        continue;
                    const dest = next ? (inside ? folder(relative.slice(0, -1)) : relative) + '.media/' + stem + '.png' :
                        kind === 'manual' ? muRoot + 'manual/' + stem + '.txt' : muRoot + (kind === 'image' ? 'box/' : 'preview/') + stem + '.png';
                    await add(file, dest, kind === 'manual' ? undefined : 'layout');
                    if (kind === 'manual')
                        files.get(dest).renamed = true;
                }
            }
            else {
                for (const [dest, p] of exportGame(doc, game, options, index))
                    await add(p, dest, miyoo && dest.startsWith('Imgs/') ? (profile === 'OnionOS' ? 'onion' : 'layout') : undefined);
            }
        }
        signal.throwIfAborted();
        return { destinations, files: [...files.values()], outputName, xml: outputName && !estimate ? new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(doc)) : new Uint8Array() };
    }
    const makeBlob = (chunks, type) => new Blob(chunks, { type });
    function saveBlob(blob, name) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    function setZipProgress(current, total, name, bytes) {
        const count = el('#file-progress-count'), label = current + t(' из ', ' of ') + total;
        if (count.textContent !== label)
            count.textContent = label;
        const path = el('#status');
        if (path.textContent !== name)
            path.textContent = name;
        const size = el('#file-progress-size'), value = bytes ? (bytes / 1048576).toFixed(1) + t(' МиБ', ' MiB') : '';
        if (size.textContent !== value)
            size.textContent = value;
    }
    async function exportBlob(file, signal) {
        if (file.text !== undefined)
            return new Blob([file.text], { type: 'text/plain;charset=utf-8' });
        const max = (file.png ? 32 : 128) * 1048576;
        const res = await (file.open ? file.open(signal, max) : request(file.url, signal, file.renew));
        if (!res.body || /text\/html/i.test(res.headers.get('content-type') || ''))
            fail(t('Не удалось получить файл: ', 'Could not read file: ') + file.name);
        if (Number(res.headers.get('content-length')) > max || file.size > max) {
            await res.body.cancel();
            fail(t('Слишком большой файл: ', 'File too large: ') + file.name);
        }
        const rd = res.body.getReader(), chunks = [];
        let size = 0;
        for (;;) {
            const { value, done } = await rd.read();
            if (done)
                break;
            size += value.length;
            if (size > max) {
                await rd.cancel();
                fail(t('Слишком большой файл: ', 'File too large: ') + file.name);
            }
            chunks.push(value);
        }
        if (!size || (file.size && size !== file.size))
            fail(t('Неполный файл: ', 'Incomplete file: ') + file.name);
        if (!file.png)
            return makeBlob(chunks, /\.txt$/i.test(file.name) ? 'text/plain' : 'application/pdf');
        const bitmap = await createImageBitmap(makeBlob(chunks, res.headers.get('content-type') || 'application/octet-stream')).catch(() => fail(t('Не удалось преобразовать обложку в PNG: ', 'Could not convert cover to PNG: ') + file.name));
        try {
            signal.throwIfAborted();
            const canvas = document.createElement('canvas'), scale = Math.min(1, (file.png === 'onion' ? 250 : 1024) / bitmap.width, (file.png === 'onion' ? 360 : 1024) / bitmap.height);
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
            signal.throwIfAborted();
            return png || fail(t('Не удалось сохранить обложку: ', 'Could not save cover: ') + file.name);
        }
        finally {
            bitmap.close();
        }
    }
    async function pack(files, xml, outputName, name, signal, writer, playlist = false) {
        const chunks = [], max = writer ? 3900 * 1048576 : 180 * 1048576;
        const tooBig = () => fail(playlist ? t('Подборка слишком велика для одного ZIP в этом браузере. Уменьшите подборку или скачайте игры отдельно.', 'Playlist too large for one ZIP in this browser. Use a smaller playlist or download games separately.') : t('Сборник слишком большой для ZIP в этом браузере. Выберите «По файлам».', 'Collection too large for this browser. Choose individual files.'));
        if (files.length > 60000 || files.reduce((sum, f) => sum + (f.png ? 0 : f.size), 0) + xml.length > max)
            tooBig();
        let size = 0, flush = Promise.resolve();
        const zip = new fflate.Zip((err, chunk) => {
            if (err)
                throw err;
            size += chunk.length;
            if (size > max)
                tooBig();
            if (writer)
                flush = flush.then(() => writer.write(chunk));
            else
                chunks.push(chunk);
        });
        if (outputName) {
            const list = new fflate.ZipPassThrough(outputName);
            zip.add(list);
            list.push(xml, true);
            await flush;
        }
        for (const [i, file] of files.entries()) {
            signal.throwIfAborted();
            setZipProgress(i + 1, files.length, file.name, 0);
            if (file.png || file.text !== undefined) {
                const data = new Uint8Array(await (await exportBlob(file, signal)).arrayBuffer());
                signal.throwIfAborted();
                const entry = new fflate.ZipPassThrough(file.name);
                zip.add(entry);
                entry.push(data, true);
                await flush;
                continue;
            }
            const res = await (file.open ? file.open(signal, max) : request(file.url, signal, file.renew));
            if (!res.body || /text\/html/i.test(res.headers.get('content-type') || ''))
                throw Error(file.name);
            const rd = res.body.getReader(), entry = new fflate.ZipPassThrough(file.name);
            zip.add(entry);
            let n = 0;
            for (;;) {
                const { value, done } = await rd.read();
                if (done)
                    break;
                n += value.length;
                if (value.length + size > max) {
                    await rd.cancel();
                    tooBig();
                }
                entry.push(value);
                await flush;
                signal.throwIfAborted();
                setZipProgress(i + 1, files.length, file.name, n);
            }
            if (!n || (file.size && n !== file.size))
                throw Error(t('Неполный файл: ', 'Incomplete file: ') + file.name);
            entry.push(new Uint8Array(), true);
            await flush;
        }
        zip.end();
        await flush;
        signal.throwIfAborted();
        if (writer)
            await writer.close();
        else
            saveBlob(makeBlob(chunks, 'application/zip'), name);
    }
    let xmlOut = new Uint8Array(), xmlOutName = 'gamelist.xml', individualFiles = [];
    async function saveExportFile(index, button) {
        const file = individualFiles[index], signal = task?.signal;
        if (!file || !signal || button.disabled)
            return;
        button.disabled = true;
        try {
            if (file.open && !file.png && file.size > 128 * MiB && typeof window.showSaveFilePicker === 'function') {
                const handle = await window.showSaveFilePicker({ suggestedName: leaf(file.name) });
                const response = await file.open(signal);
                const writer = await handle.createWritable();
                await response.body.pipeTo(writer, { signal });
            }
            else {
                const blob = await exportBlob(file, signal);
                signal.throwIfAborted();
                saveBlob(blob, leaf(file.name));
            }
        }
        catch (e) {
            if (!signal.aborted && e.name !== 'AbortError')
                say(errorText(e));
        }
        finally {
            button.disabled = false;
        }
    }
    async function prepare(asZip) {
        const cat = currentCatalog(), kinds = [...modal.querySelectorAll('input[name=media]:checked')].flatMap(e => e.value.split(' '));
        const standalone = mediaOnly(cat.c);
        const profile = standalone ? '' : el('#target-os').value;
        let catalogue = '';
        if (profile === 'muOS') {
            const select = el('#muos-catalogue'), custom = el('#muos-custom'), isCustom = select.value === 'custom';
            catalogue = isCustom ? custom.value.trim() : select.value;
            if (!safeCatalogue(catalogue)) {
                const field = isCustom ? custom : select;
                field.setCustomValidity(t('Укажите точное имя папки каталога muOS', 'Enter the exact muOS catalogue folder name'));
                field.reportValidity();
                return;
            }
            write(cat.c.localFile ? 'muos.catalogue.local' : 'muos.catalogue.' + id(cat.c), catalogue);
        }
        const options = { profile, art: standalone ? '' : el('#art-source').value, kinds, catalogue };
        const name = cat.title.replace(/[^\p{L}\p{N} _-]/gu, '_') + '.zip';
        const sig = busy(t('Проверка файлов', 'Checking files'), true);
        let writer;
        try {
            if (asZip && 'showSaveFilePicker' in window) {
                const handle = await window.showSaveFilePicker({ suggestedName: name });
                writer = await handle.createWritable();
            }
            const { files, xml, outputName } = standalone ? await mediaPlan(cat, batch, kinds, sig) : await plan(cat, batch, options, sig);
            if (asZip) {
                el('#modal-title').textContent = t('Создание ZIP', 'Creating ZIP');
                await pack(files, xml, outputName, name, sig, writer);
                cancel();
                say(t('ZIP сформирован', 'ZIP prepared'));
            }
            else {
                xmlOut = xml;
                xmlOutName = outputName;
                individualFiles = files;
                popup(t('Сохранить файлы', 'Save files'), (outputName ? `<button data-a="xml">${icon('download')}${h(outputName)}</button>` : '') + files.map((f, i) => f.open || f.renamed || f.png || f.text !== undefined ?
                    `<button type="button" class="file" data-a="export-file:${i}">${icon('download')}${h(f.name)}</button>` :
                    `<a class="file" target="_blank" rel="noopener noreferrer" href="${h(f.url)}">${icon('download')}${h(f.name)}</a>`).join(''));
            }
        }
        catch (e) {
            await writer?.abort().catch(() => { });
            if (!sig.aborted) {
                if (e.name === 'AbortError')
                    cancel();
                else {
                    errorPopup(e);
                    const retry = document.createElement('button');
                    retry.className = 'full primary';
                    retry.textContent = t('Вернуться к скачиванию', 'Back to download');
                    retry.onclick = () => download(batch);
                    modal.append(retry);
                }
            }
        }
    }
    document.onchange = e => {
        const input = e.target;
        if (input.dataset.index) {
            const p = shown[+input.dataset.index].path;
            input.checked ? selected.add(p) : selected.delete(p);
            bar();
        }
    };
    document.onclick = async (e) => {
        const target = e.target.closest('[data-a]');
        if (!target)
            return;
        const [action, arg] = target.dataset.a.split(':'), c = cur;
        switch (action) {
            case 'compare':
                if (c)
                    compareMenu(c);
                break;
            case 'cmp-select':
                if (c && comparisons.has(c)) {
                    const remove = shown.every(g => selected.has(g.path));
                    for (const g of shown) {
                        if (remove)
                            selected.delete(g.path);
                        else
                            selected.add(g.path);
                    }
                    bar();
                }
                break;
            case 'cmp-close':
                if (c) {
                    comparisons.delete(c);
                    catalog();
                }
                break;
            case 'cmp-filter':
                if (c) {
                    const m = comparisons.get(c);
                    if (m) {
                        m.filter = arg;
                        catalog();
                    }
                }
                break;
            case 'cmp-swap':
                if (c)
                    swapComparison(c);
                break;
            case 'share-bookmark':
                if (saved[editing])
                    shareDialog(saved[editing]);
                break;
            case 'share-book':
                if (c)
                    shareDialog(c.c);
                break;
            case 'share-game':
                if (detail && currentCatalog())
                    shareDialog(currentCatalog().c, detail);
                break;
            case 'next-zip':
                if (shelf)
                    nextZipDialog(lists[shelf.index]);
                break;
            case 'share-list':
                if (shelf)
                    shareDialog(undefined, undefined, lists[shelf.index]);
                break;
            case 'edit-list':
                editPlaylist(+arg);
                break;
            case 'open-pick':
                if (shelf)
                    void openPick(shelf.items[+arg]);
                break;
            case 'unpick':
                if (shelf)
                    removePick(shelf.items[+arg]);
                break;
            case 'remove-current':
                if (shelf?.active)
                    removePick(shelf.active);
                break;
            case 'reload-list':
                if (shelf) {
                    shelf.signal = fresh();
                    shelf.cache.clear();
                    drawShelf(true);
                }
                break;
            case 'playlist':
                viewList(+arg);
                break;
            case 'create-list':
                pickDialog([]);
                break;
            case 'pick-one': {
                const cat = currentCatalog();
                if (cat && detail)
                    pickDialog([toPick(cat, detail)], detail);
                break;
            }
            case 'pick-many':
                if (c)
                    pickDialog(c.games.filter(g => selected.has(g.path)).map(g => toPick(c, g)));
                break;
            case 'theme':
                dark = !dark;
                write('dark', dark);
                chrome(true);
                break;
            case 'lang':
                ru = !ru;
                write('ru', ru);
                saved.forEach(s => syncWatch(s));
                if (shelf) {
                    const i = shelf.index, y = homeY;
                    viewList(i, true);
                    homeY = y;
                }
                else if (c)
                    catalog();
                else {
                    const u = el('#url').value;
                    home();
                    el('#url').value = u;
                }
                break;
            case 'paste':
                try {
                    el('#url').value = await navigator.clipboard.readText();
                }
                catch {
                    el('#url').focus();
                    say(t('Вставьте ссылку вручную', 'Paste your link manually'));
                }
                break;
            case 'close':
                cancel();
                break;
            case 'device': {
                if (!('webkitdirectory' in el('#local-folder'))) {
                    el('#local-zip').click();
                    break;
                }
                popup(t('Открыть с устройства', 'Open from device'), `
    <button type="button" class="choice device" data-a="local-folder">${icon('folder-open')}${t('Открыть папку', 'Open folder')}${icon('chevron-right')}</button>
    <button type="button" class="choice device" data-a="local-zip">${icon('file-text')}${t('Открыть ZIP', 'Open ZIP')}${icon('chevron-right')}</button>`);
                break;
            }
            case 'local-folder':
            case 'local-zip':
                cancel();
                el('#' + action).click();
                break;
            case 'systems':
                if (c?.s.ydMenu)
                    showYdMenu(c.s.ydMenu);
                else if (c?.s.remoteLists?.length)
                    showChoices(c.s, c.s.remoteLists);
                else if (c?.s.github)
                    showChoices(c.s, c.s.githubChoices());
                else if (c && mediaOnly(c.c) && c.s.remote) {
                    showChoices(c.s, [...c.s.systems().keys()].map(base => ({ url: c.c.url, xml: base + '@muos', zip: c.c.zip, localFile: c.c.localFile, remoteZip: !c.c.localFile })));
                }
                break;
            case 'choose': {
                const k = choices[+arg];
                if (k && c && choiceSource === c.s && k.xml === c.c.xml)
                    cancel();
                else if (k)
                    openURL(k.url, k, k.localFile, undefined, undefined, choiceSource);
                break;
            }
            case 'saved': {
                const k = saved[+arg];
                openURL(k.url, k);
                break;
            }
            case 'find-books':
                void searchBooks();
                break;
            case 'backup':
                backup();
                break;
            case 'watch':
                watch();
                break;
            case 'home':
                if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
                    break;
                e.preventDefault();
                if (shelf || cur && history.state?.catalog)
                    history.back();
                else if (cur) {
                    cancel();
                    home();
                }
                else
                    scrollTo(0, 0);
                break;
            case 'back':
                history.back();
                break;
            case 'refresh':
                if (c) {
                    iaIndexes.clear();
                    ydIndexes.clear();
                    parsedLists.delete(id(c.c));
                    openURL(c.c.url, c.c, undefined, undefined, undefined, undefined, c.s.ydMenu);
                }
                break;
            case 'edit':
                edit(+arg);
                break;
            case 'save':
                if (c && !c.c.localFile) {
                    const old = findSaved(c.c);
                    if (old) {
                        edit(saved.indexOf(old));
                        break;
                    }
                    addBookmark(c);
                }
                break;
            case 'rename':
            case 'delete': {
                const s = saved[editing];
                if (action === 'delete') {
                    if (!s || !await confirmRemoval(t('Удалить закладку?', 'Delete bookmark?'), t('Сборник «', 'Collection “') + s.title + t('» исчезнет из «Моих сборников».', '” will be removed from My collections.')) || saved[editing] !== s)
                        break;
                    if (c && id(c.c) === id(s))
                        c.versions.clear();
                    void remember(s);
                    void prunePictures(id(s));
                    saved.splice(editing, 1);
                    write('seen.' + id(s), []);
                    s.days = 0;
                    syncWatch(s);
                }
                else {
                    s.days = Number(el('#days').value);
                    s.notify = !!s.days && el('#notify').checked && permission();
                    if (s.days && !s.token)
                        s.token = bookmarkToken();
                    s.title = el('#rename').value.trim() || s.title;
                    Object.assign(s, readDescriptionEditor());
                    if (c)
                        c.title = s.title;
                    syncWatch(s);
                }
                write('saved', saved);
                cancel();
                if (action === 'delete') {
                    if (c)
                        catalog();
                    else if (saved.length)
                        paintBooks();
                    else
                        home();
                }
                else {
                    // Keep the current view, scroll position and any pending input intact.
                    const title = el(c ? '.heading h2' : `[data-a="saved:${editing}"] .book-title`);
                    if (title && title.textContent !== s.title)
                        title.textContent = s.title;
                    if (c)
                        updateDescriptionLine(collectionDescription(c.c));
                }
                break;
            }
            case 'seen':
                if (c && !c.s.incomplete) {
                    const s = findSaved(c.c);
                    if (s)
                        snapshot(s, c.games, true);
                    catalog();
                }
                break;
            case 'new':
                onlyNew = !onlyNew;
                catalog();
                break;
            case 'grid':
            case 'list':
                grid = action === 'grid';
                write('grid', grid);
                if (shelf)
                    drawShelf(true);
                else
                    catalog();
                break;
            case 'more':
                if (shelf)
                    morePicks();
                else
                    more();
                break;
            case 'game':
                showGame(shown[+arg]);
                break;
            case 'game-manual':
                showGame(shown[+arg], true);
                break;
            case 'media':
                preview(arg);
                break;
            case 'imagezoom':
                showImageGallery(arg);
                break;
            case 'toggle':
                if (detail) {
                    const p = detail.path;
                    selected.has(p) ? selected.delete(p) : selected.add(p);
                    cancel();
                    bar();
                }
                break;
            case 'clear':
                selected.clear();
                bar();
                break;
            case 'single':
                if (detail)
                    download([detail]);
                break;
            case 'download':
                if (c)
                    download(c.games.filter(g => selected.has(g.path)));
                break;
            case 'zip':
            case 'files':
                prepare(action === 'zip');
                break;
            case 'xml':
                saveBlob(makeBlob([xmlOut], 'application/xml'), xmlOutName);
                break;
            case 'export-file':
                await saveExportFile(+arg, target);
                break;
        }
    };
    window.onpopstate = () => { cancel(); home(); };
    modal.onclose = () => {
        if (!modal.open) {
            if (shelf) {
                shelf.cat = undefined;
                shelf.active = undefined;
                if (shelf.dirty) {
                    shelf.dirty = false;
                    drawShelf(true);
                }
            }
            activeImageGallery?.close();
            resetMediaPreview();
            modal.replaceChildren();
        }
    };
    home();
    sharedRoute();
    window.addEventListener('hashchange', sharedRoute);
    startWatch();
}
