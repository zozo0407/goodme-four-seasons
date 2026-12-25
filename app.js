function roundedPath(p, x, y, w, h, r) {
    if (typeof p.roundRect === 'function') {
        p.roundRect(x, y, w, h, r);
        return;
    }
    r = Math.min(r, w / 2, h / 2);
    p.moveTo(x + r, y);
    p.lineTo(x + w - r, y);
    p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r);
    p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h);
    p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r);
    p.quadraticCurveTo(x, y, x + r, y);
    p.closePath();
}
function waitImage(im) {
    if (im.complete && im.naturalWidth)
        return Promise.resolve(im);
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(false), 5000);
        function success() { finish(true); }
        function failure() { finish(false); }
        function finish(ok) { clearTimeout(timer); im.removeEventListener('load', success); im.removeEventListener('error', failure); if (ok)
            resolve(im);
        else
            reject(Error('图片无法读取')); }
        im.addEventListener('load', success);
        im.addEventListener('error', failure);
    });
}
function replaceKids(el) { while (el.firstChild)
    el.removeChild(el.firstChild); for (let i = 1; i < arguments.length; i++)
    el.appendChild(arguments[i]); }
function animations(el) { return typeof el.getAnimations === 'function' ? el.getAnimations() : []; }
function loadFont(desc, sample) { return document.fonts && typeof document.fonts.load === 'function' ? document.fonts.load(desc, sample).catch(() => []) : Promise.resolve([]); }
// Chrome 61 lacks native inert and some animation features. Keep this local to the existing components.
if (!('inert' in HTMLElement.prototype)) {
    Object.defineProperty(HTMLElement.prototype, 'inert', { get() { return this.hasAttribute('inert'); }, set(value) { if (value)
            this.setAttribute('inert', '');
        else
            this.removeAttribute('inert'); } });
    document.addEventListener('focusin', e => { if (e.target.closest('[inert]'))
        e.target.blur(); });
}
(function () {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px';
    probe.appendChild(document.createElement('div'));
    probe.appendChild(document.createElement('div'));
    document.body.appendChild(probe);
    if (probe.scrollHeight !== 1)
        document.documentElement.classList.add('no-flex-gap');
    probe.remove();
})();
const hostState = { top: 0, bottom: 0, left: 0, right: 0, version: 0 };
function mini() { return window.xhs && window.xhs.miniTool; }
function bridgeTimeout(value, ms) { return new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('小红书没有响应，请重试')), ms); Promise.resolve(value).then(r => { clearTimeout(timer); resolve(r); }, e => { clearTimeout(timer); reject(e); }); }); }
function readBuild(opts) { const env = opts && opts.miniToolEnv, b = env && env.buildVersion; return /^[1-9]\d{6,}$/.test(String(b)) && Number.isSafeInteger(Number(b)) ? Math.floor(Number(b) / 1000) : 0; }
async function readVersion() {
    const x = window.xhs, api = mini();
    let v = readBuild(x && x.launchOptions);
    if (!v && api && typeof api.getLaunchOptions === 'function')
        try {
            v = readBuild(await bridgeTimeout(api.getLaunchOptions(), 1200));
        }
        catch (e) { }
    hostState.version = v;
    return v;
}
function apiFor(version, name) { const api = mini(); return hostState.version >= version && api && typeof api[name] === 'function' ? api : null; }
async function readHostWindow() {
    const api = apiFor(9490, 'getWindowInfo');
    if (!api)
        return;
    try {
        const info = await bridgeTimeout(api.getWindowInfo(), 1500), area = info.safeArea || {}, menu = info.menuButtons || {}, valid = r => r && r.width > 0 && r.height > 0;
        hostState.top = (valid(menu.capsule) ? [menu.capsule] : [menu.back, menu.me, menu.share].filter(valid)).reduce((y, r) => Math.max(y, r.bottom), Number(area.top) || 0);
        hostState.bottom = Number.isFinite(area.bottom) ? Math.max(0, (info.windowHeight || innerHeight) - area.bottom) : 0;
        hostState.left = Math.max(0, Number(info.gestureArea && info.gestureArea.width) || 0, Number(area.left) || 0);
        hostState.right = Number.isFinite(area.right) ? Math.max(0, (info.windowWidth || innerWidth) - area.right) : 0;
        fit();
        if (ready)
            paintGuide();
    }
    catch (e) { }
}
let guideSeen = false;
async function restoreGuide() {
    const api = apiFor(9460, 'getStorage');
    if (!api)
        return;
    try {
        const item = await bridgeTimeout(api.getStorage({ key: guideKey, encrypt: false }), 1200);
        if (item && item.errMsg === 'getStorage:ok')
            guideSeen = item.data === 'true';
    }
    catch (e) { }
}
function rememberGuide() {
    guideSeen = true;
    const api = apiFor(9460, 'setStorage');
    if (api)
        try {
            bridgeTimeout(api.setStorage({ key: guideKey, data: 'true', encrypt: false }), 2000).catch(() => { });
        }
        catch (e) { }
}
function blobData(blob) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(Error('无法读取生成的文件')); reader.readAsDataURL(blob); }); }
function writableMedia(kind) { return !!(apiFor(9560, 'saveMediaToPhotosAlbum') || kind === 'image' && apiFor(9420, 'saveImageToPhotosAlbum')); }
async function mediaPath(file) {
    const data = await blobData(file), api = mini();
    if (api && typeof api.writeTempFile === 'function') {
        try {
            const r = await bridgeTimeout(api.writeTempFile({ data }), 9000);
            if (r && r.filePath)
                return r.filePath;
        }
        catch (e) {
            if (file.type === 'video/mp4')
                throw e;
        }
    }
    return data;
}
function canNativeShare() { return !!apiFor(9530, 'share'); }
;
const $ = id => document.getElementById(id), TAU = 2 * Math.PI, step = TAU / 12;
const wrap = i => (i % 12 + 12) % 12, clamp = (n, l, h) => Math.min(h, Math.max(l, n)), num = i => String(i + 1).padStart(2, '0');
function canvas(w, h = w) { let c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function font(s, italic = false) { return (italic ? 'italic ' : '') + s + 'px Reel,Georgia,serif'; }
function txt(c, v, x, y, f, col, align = 'center', cap = 1e4) { c.save(); c.font = f; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(v, x, y, cap); c.restore(); }
function dot(c, x, y, r, color) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = color; c.fill(); }
function path(c, x, y, w, h, r) { c.beginPath(); roundedPath(c, x, y, w, h, r); }
function grain(c, x, y, w, h, strength) {
    if (!texture) {
        texture = canvas(346);
        let ctx = texture.getContext('2d'), px = ctx.createImageData(346, 346), n = 9;
        for (let i = 0; i < px.data.length; i += 4) {
            n = (Math.imul(1103515245, n) + 12345) >>> 0;
            px.data[i] = px.data[i + 1] = px.data[i + 2] = n >>> 24;
            px.data[i + 3] = 255;
        }
        ctx.putImageData(px, 0, 0);
    }
    c.save();
    c.globalAlpha = strength;
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = c.createPattern(texture, 'repeat');
    c.fillRect(x, y, w, h);
    c.restore();
}
const all = s => Array.from(document.querySelectorAll(s)), one = s => document.querySelector(s), both = (s, fn) => all(s).forEach(fn);
const eng = ['Spring', 'Summer', 'Autumn', 'Winter'], zh = ['春', '夏', '秋', '冬'], color = ['#47702a', '#205e49', '#96401d', '#365287'];
const shots = [], photos = Array(12).fill(null), covers = [], squares = [];
let texture, report;
const sr = i => Math.floor(i / 3), frameTitle = i => photos[i] ? monthNames[i] + '照片' : zh[sr(i)] + '季' + (i % 3 ? '照片 ' + i % 3 : '扉页');
const uiDpr = 2;
const ctx = (el, w, h = w) => { const pw = Math.round(w * uiDpr), ph = Math.round(h * uiDpr); if (el.width !== pw)
    el.width = pw; if (el.height !== ph)
    el.height = ph; const c = el.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pw, ph); c.setTransform(uiDpr, 0, 0, uiDpr, 0, 0); return c; };
function box(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function line(c, d, col, width) { c.strokeStyle = col; c.lineWidth = width; c.stroke(new Path2D(d)); }
function loaded(src) { const a = new Image(); a.src = src; return waitImage(a); }
function makeCover(s, mini) {
    const a = canvas(616), c = ctx(a, 308);
    const start = [119, 389, 659, 929][s];
    const cream = ['#ecf6c8', '#e6f3cd', '#ffebbc', '#eaeaff'][s];
    const ink = color[s], name = zh[s];
    box(c, 0, 0, 308, 308, cream);
    c.drawImage(report, start, 312, 266, 141, 0, 0, 308, 168);
    const fade = c.createLinearGradient(0, 102, 0, 308);
    fade.addColorStop(0, '#ffffff00');
    fade.addColorStop(.30, cream);
    fade.addColorStop(1, ['#f6cbd0', '#b1dfd7', '#f2bc8d', '#b9d9f5'][s]);
    box(c, 0, 102, 308, 206, fade);
    c.save();
    const glow = c.createRadialGradient(90, 180, 10, 90, 190, 158);
    glow.addColorStop(0, '#fffdf2a1');
    glow.addColorStop(1, '#fffdf200');
    box(c, 0, 20, 308, 288, glow);
    c.restore();
    if (mini === 'scene') {
        grain(c, 0, 0, 308, 308, .05);
        return a;
    }
    if (mini) {
        txt(c, name, 154, 161, '600 101.5px "PingFang SC","Microsoft YaHei",sans-serif', ink);
    }
    else {
        c.save();
        c.globalAlpha = .71;
        line(c, 'M-8 186Q39 162 70 168Q111 170 183 138 M62 167Q77 158 85 134 M9 179Q22 177 42 151 M103 161L132 163', '#ffffff', 1.1);
        c.restore();
    }
    grain(c, 0, 0, 308, 308, .074);
    return a;
}
function photo(c, i, x, y, w, h, mini = false) {
    const s = sr(i);
    if (i % 3 === 0 && !photos[i]) {
        c.drawImage(mini ? squares[s] : covers[s], x, y, w, h);
        return;
    }
    const a = photos[i] || shots[s * 2 + i % 3 - 1], sw = a.width, sh = a.height;
    const [fx, fy] = photos[i] ? [.5, .5] : [[.63, .45], [.5, .13], [.5, .15], [.46, .45], [.5, .39], [.5, .59], [.45, .56], [.5, .36]][s * 2 + i % 3 - 1];
    const d = Math.min(sw / w, sh / h);
    c.drawImage(a, (sw - w * d) * fx, (sh - h * d) * fy, w * d, h * d, x, y, w, h);
}
function sticker(c, img, w, h) {
    // Brand assets are alpha-trimmed. Fit the visible product to one shared baseline.
    const ratio = img.naturalWidth / img.naturalHeight;
    const height = Math.min(h * .905 * Number(img.dataset.cupScale || 1), w * .93 / ratio), width = height * ratio;
    const x = (w - width) / 2, y = h * .9525 - height;
    const tmp = sticker.buffer || (sticker.buffer = canvas(w * 2, h * 2)), t = tmp.getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.clearRect(0, 0, tmp.width, tmp.height);
    t.setTransform(2, 0, 0, 2, 0, 0);
    t.globalCompositeOperation = 'source-over';
    t.drawImage(img, x, y, width, height);
    t.globalCompositeOperation = 'source-in';
    box(t, 0, 0, w, h, '#fffdf4');
    for (let k = 0; k < 16; k++)
        c.drawImage(tmp, 2.1 * Math.cos(k * TAU / 16), 2.1 * Math.sin(k * TAU / 16), w, h);
    c.drawImage(img, x, y, width, height);
}
;
const tintSamples = ['#c0df60', '#60d4c9', '#ffb982', '#97c2f8'];
function tintFor(s) {
    if (view.dataset.season === eng[s])
        return;
    const title = one('.title h1');
    title.textContent = eng[s];
    if (typeof title.animate === 'function' && ready && !job && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
        animations(title).forEach(a => a.cancel());
        title.animate([{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 280, easing: 'ease-out' });
    }
    view.dataset.season = eng[s];
    $('seasonTint').style.setProperty('--tintSample', tintSamples[s]);
}
;
// Curved labels follow the rotating frame windows. The centre print stays upright.
function darkSurface(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
        const v = parseInt(pair, 16) / 255;
        return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    });
    return .2126 * r + .7152 * g + .0722 * b < .23;
}
let rimInk = '#000000';
function arcType(c, text, radius, center, font, tracking, ink) {
    c.save();
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = ink;
    const widths = [...text].map(ch => c.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + tracking * (text.length - 1);
    c.rotate(center - total / (2 * radius));
    for (let k = 0; k < text.length; k++) {
        c.rotate(widths[k] / (2 * radius));
        c.fillText(text[k], 0, -radius);
        c.rotate((widths[k] / 2 + tracking) / radius);
    }
    c.restore();
}
function carrier(c, black) {
    const stock = $('discColor').value;
    rimInk = darkSurface(stock) ? '#fffaf1' : '#000000';
    dot(c, 0, 0, 499, black ? '#211d1b' : stock);
    // The vinyl rim keeps its original colour.
    if (black)
        dot(c, 0, 0, 291, stock);
    c.save();
    c.beginPath();
    c.arc(0, 0, 499, 0, TAU);
    c.clip();
    grain(c, -500, -500, 1000, 1000, .043);
    c.restore();
    for (let i = 0; i < 12; i++) {
        c.save();
        c.rotate(i * step);
        path(c, -81, -456, 162, 158, 21);
        c.save();
        c.clip();
        photo(c, i, -81, -456, 162, 158, true);
        c.restore();
        if (i % 3 && photos[i])
            dot(c, 22, -264, 3, rimInk);
        if (i % 2 === 0) {
            c.rotate(step / 2);
            if (black)
                dot(c, 0, -452, 10, ['#f68c4d', '#b7a7f4', '#cede5b', '#ef7199', '#87bcff', '#ffd26e'][i / 2]);
            else {
                c.globalCompositeOperation = 'destination-out';
                path(c, -10.5, -480, 21, 45, 2.5);
                c.fillStyle = '#000';
                c.fill();
            }
        }
        c.restore();
    }
    // Cut through the paper and grain to reveal the selected photograph.
    c.save();
    c.globalCompositeOperation = 'destination-out';
    dot(c, 0, 0, 30, '#000');
    c.restore();
}
function labelArt(c) {
    const ink = darkSurface($('discColor').value) ? '#fffaf1' : '#302e28';
    c.save();
    c.fillStyle = ink;
    c.globalAlpha = Number($('arrowOpacity').value) / 100;
    c.fill(new Path2D('M0 -234 L16 -206 H5 V-141 H-5 V-206 H-16 Z'));
    c.globalAlpha = Number($('centerOpacity').value) / 100;
    const name = monthNames[rimIndex < 0 ? month : rimIndex];
    const stamp = (name.length > 4 ? name.slice(0, 3) : name).toUpperCase() + ' 2026';
    txt(c, stamp, 0, 77, 'bold 36px Good,Arial,sans-serif', ink);
    txt(c, 'To be goodme', 0, 123, 'bold 45px Good,Arial,sans-serif', ink);
    c.restore();
}
// Keep a copy without lettering so slider input never redraws the photos or grain.
const unprinted = canvas(732);
function redraw() {
    const c = ctx(unprinted, 366);
    c.translate(183, 183);
    c.scale(.366, .366);
    carrier(c, finish === 'black');
    if (film.width !== unprinted.width || film.height !== unprinted.height)
        film.width = film.height = unprinted.width;
    drawRim();
    drawLabel();
}
let rimIndex = -1;
function drawRim(index = month) {
    rimIndex = index;
    const c = film.getContext('2d');
    c.clearRect(0, 0, film.width, film.height);
    c.drawImage(unprinted, 0, 0);
    c.save();
    c.translate(film.width / 2, film.height / 2);
    c.scale(film.width / 1000, film.height / 1000);
    c.globalAlpha = Number($('rimOpacity').value) / 100;
    const sealFont = '700 30px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    const monthFont = '600 29px Good,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    for (let i = 0; i < 12; i++) {
        const ink = i === index ? color[sr(i)] : rimInk;
        if (i % 3)
            txt(c, (i + 1) + '月', 0, -264, monthFont, ink, 'center', 84);
        else
            txt(c, zh[i / 3] + '季', 0, -264, sealFont, color[sr(i)], 'center', 84);
        c.rotate(step);
    }
    c.restore();
}
function drawLabel() {
    const p = ctx($('paperLabel'), 366);
    p.translate(183, 183);
    p.scale(.366, .366);
    labelArt(p);
}
;
const root = one('article'), view = $('B'), film = one('.film'), slider = $('blur'), warmth = $('warmth'), ratio = $('ratio');
let height, month = 3, angle = -90, opened = false, choosing = false, playing = false, finish = 'vintage', drag, ready = false;
const data = library.d, types = [0, 1, 39, 5], counts = ['', '', '', ''], drinkName = s => data[types[s]][0];
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const panel = $('settings'), wide = matchMedia('(min-width: 680px)');
const inks = all('.inks input');
// Mid-autumn bag print samples. A seed only changes the positions.
const dotPalette = ['#ea3e22', '#0971ce', '#aac833', '#ca91d4', '#ee552d', '#e8ba06'];
const brandDots = Array.from({ length: Number($('dotCount').max) }, (_, i) => {
    const el = document.createElement('i');
    el.style.background = dotPalette[i % dotPalette.length];
    el.style.setProperty('--scale', [1, .86, 1.04, .96, .78, .94][i % 6]);
    one('.brandDots').append(el);
    return el;
});
let drawnSeed;
function placeDots(seed) {
    if (seed === drawnSeed)
        return;
    drawnSeed = seed;
    let state = seed;
    function coordinate() {
        state = (state + 0x6D2B79F5) >>> 0;
        let x = Math.imul(state ^ (state >>> 15), state | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return (((x ^ (x >>> 14)) >>> 0) / 4294967296 * 100).toFixed(3) + '%';
    }
    for (const el of brandDots) {
        el.style.left = coordinate();
        el.style.top = coordinate();
    }
}
const seasonModes = all('.seasonModes select');
const defaults = { cupTilt: 3, subY: -2, subWeight: 400, subOpacity: 90, navScale: 88, navStroke: 2.4, navOpacity: 85, seasonUI: ['dark', 'dark', 'dark', 'dark'], discColor: '#fcf6e9', photoColor: '#fff4df', dotSeed: 26, dotCount: 0, dotSize: 8, uiDark: '#303238', uiCream: '#fff6df', palette: ['#375f29', '#115b4e', '#92411e', '#214f85'], rimOpacity: 80, centerOpacity: 100, arrowOpacity: 100, tint: 35, blur: 3, warm: 0, trans: 0, dim: 7, ratio: innerWidth <= 630 ? clamp(9 * innerHeight / innerWidth, 16, 20.5) : 16, finish: 'vintage' };
function setInk(i, value) {
    const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : defaults.palette[i];
    inks[i].value = hex;
    view.style.setProperty('--ink' + eng[i], hex);
    color[i] = hex;
    if (ready)
        squares[i] = makeCover(i, true);
}
function setSeasonUI(modes) {
    seasonModes.forEach((el, i) => el.value = (modes === null || modes === void 0 ? void 0 : modes[i]) === 'light' ? 'light' : 'dark');
}
function settings(opt) {
    setSeasonUI(opt.seasonUI);
    $('discColor').value = opt.discColor;
    $('photoColor').value = opt.photoColor;
    $('uiDark').value = opt.uiDark;
    $('uiCream').value = opt.uiCream;
    inks.forEach((el, i) => { var _a; return setInk(i, (_a = opt.palette) === null || _a === void 0 ? void 0 : _a[i]); });
    const current = Math.round(clamp(Number(opt.ratio) || 18.5, 16, 20.5) * 10) / 10;
    const options = new Set([16, 17, 18, 18.5, 19, 19.5, 20, 20.5, current]);
    replaceKids(ratio, ...Array.from(options).sort((a, b) => a - b).map(r => new Option('9 : ' + r, String(r))));
    for (const key of ['cupTilt', 'subY', 'subWeight', 'subOpacity', 'navScale', 'navStroke', 'navOpacity', 'rimOpacity', 'centerOpacity', 'arrowOpacity', 'dotCount', 'dotSize', 'dotSeed'])
        $(key).value = opt[key];
    $('trans').value = opt.trans;
    $('shade').value = opt.dim;
    slider.value = opt.blur;
    $('seasonTint').value = opt.tint;
    warmth.value = opt.warm;
    ratio.value = current;
    finish = opt.finish;
    adjust();
}
function fit() {
    const vv = window.visualViewport, hw = vv ? vv.width : innerWidth, hh = vv ? vv.height : innerHeight;
    const inset = getComputedStyle($('safeProbe')), safe = id => Number.parseFloat(inset.getPropertyValue('padding-' + id)) || 0;
    const top = Math.min(hh * .32, Math.max(hostState.top, safe('top'))), bottom = Math.min(hh * .25, Math.max(hostState.bottom, safe('bottom')));
    const left = Math.min(hw * .25, Math.max(hostState.left, safe('left'))), right = Math.min(hw * .25, Math.max(hostState.right, safe('right')));
    const usableH = Math.max(1, hh - top - bottom), usableW = Math.max(1, hw - left - right);
    const scale = Math.max(.10, Math.min(1.45, usableW / 390, usableH / 690));
    const previousHeight = height;
    setLayoutHeight(Math.round(Math.min(940, usableH / scale)));
    const stage = document.documentElement.style;
    stage.setProperty('--stageX', (hw / 2 + (left - right) / 2 + (vv ? vv.offsetLeft : 0)) + 'px');
    stage.setProperty('--stageY', (hh / 2 + (top - bottom) / 2 + (vv ? vv.offsetTop : 0)) + 'px');
    stage.setProperty('--stageHeight', height + 'px');
    stage.setProperty('--stageScale', scale);
    if (ready) {
        if (previousHeight !== height)
            syncBackground();
        paintGuide();
    }
}
function setLayoutHeight(h) {
    height = h;
    const style = view.style, t = clamp((h / 390 * 9 - 16) / 3.5, 0, 1);
    style.setProperty('--page', h + 'px');
    style.setProperty('--t', t);
    style.setProperty('--rotorScale', Math.min(1, .883 + .117 * t));
    style.setProperty('--pickerScale', Math.min(.95, .73 + .20 * t));
}
function adjust(event) {
    var _a;
    const r = +ratio.value;
    height = 390 * r / 9;
    const trans = +$('trans').value, shade = +$('shade').value, tint = +$('seasonTint').value;
    const rimOpacity = +$('rimOpacity').value, centerOpacity = +$('centerOpacity').value, arrowOpacity = +$('arrowOpacity').value;
    $('rimText').textContent = rimOpacity + '%';
    $('centerText').textContent = centerOpacity + '%';
    $('arrowText').textContent = arrowOpacity + '%';
    const style = view.style, uiCream = $('uiCream').value;
    const cupTilt = +$('cupTilt').value;
    $('cupTiltText').textContent = cupTilt + '°';
    const subY = +$('subY').value, subWeight = +$('subWeight').value, subOpacity = +$('subOpacity').value;
    style.setProperty('--subY', subY + 'px');
    style.setProperty('--subWeight', subWeight);
    style.setProperty('--subOpacity', subOpacity / 100);
    $('subYText').textContent = subY + ' px';
    $('subWeightText').textContent = subWeight;
    $('subOpacityText').textContent = subOpacity + '%';
    const navScale = +$('navScale').value, navStroke = +$('navStroke').value, navOpacity = +$('navOpacity').value;
    style.setProperty('--navScale', navScale / 100);
    style.setProperty('--navStroke', navStroke);
    style.setProperty('--navOpacity', navOpacity / 100);
    $('navScaleText').textContent = navScale + '%';
    $('navStrokeText').textContent = navStroke.toFixed(1);
    $('navOpacityText').textContent = navOpacity + '%';
    const dotCount = +$('dotCount').value, dotSize = +$('dotSize').value;
    const dotSeed = +$('dotSeed').value;
    $('dotSeedText').textContent = dotSeed;
    placeDots(dotSeed);
    $('dotCountText').textContent = dotCount;
    $('dotSizeText').textContent = dotSize + ' px';
    style.setProperty('--dotSize', dotSize + 'px');
    brandDots.forEach((el, i) => el.hidden = i >= dotCount);
    const discColor = $('discColor').value, photoColor = $('photoColor').value;
    $('discHex').textContent = discColor.toUpperCase();
    $('photoHex').textContent = photoColor.toUpperCase();
    style.setProperty('--photoColor', photoColor);
    const darkCard = darkSurface(photoColor);
    view.classList.toggle('darkCard', darkCard);
    style.setProperty('--photoInk', darkCard ? '#fffaf1' : '#4c2517');
    const uiDark = $('uiDark').value;
    style.setProperty('--uiDark', uiDark);
    $('darkHex').textContent = uiDark.toUpperCase();
    style.setProperty('--uiCream', uiCream);
    $('creamHex').textContent = uiCream.toUpperCase();
    style.setProperty('--photoOpacity', 1 - trans / 100);
    style.setProperty('--shade', shade / 100);
    style.setProperty('--seasonTint', tint / 100);
    $('tintText').textContent = tint + '%';
    $('transText').textContent = trans + '%';
    $('shadeText').textContent = shade + '%';
    both('#settings input[type=range]', el => el.style.setProperty('--pct', (el.value - el.min) * 100 / (el.max - el.min) + '%'));
    const t = (r - 16) / 3.5;
    style.setProperty('--page', height + 'px');
    style.setProperty('--t', t);
    style.setProperty('--rotorScale', Math.min(1, .883 + .117 * t));
    style.setProperty('--pickerScale', Math.min(.95, .73 + .20 * t));
    style.setProperty('--spread', slider.value / 90);
    style.setProperty('--blur', slider.value + 'px');
    style.setProperty('--warm', warmth.value / 100);
    $('reading').textContent = slider.value + ' px';
    $('warmText').textContent = warmth.value + '%';
    both('[data-style]', b => b.setAttribute('aria-pressed', b.dataset.style === finish));
    if ((event === null || event === void 0 ? void 0 : event.target) === $('discColor')) {
        cancelAnimationFrame(inkFrame);
        if (ready)
            inkFrame = requestAnimationFrame(redraw);
        return;
    }
    if ((event === null || event === void 0 ? void 0 : event.target) === $('photoColor') || ((_a = event === null || event === void 0 ? void 0 : event.target) === null || _a === void 0 ? void 0 : _a.closest('.dotControls')))
        return;
    if (ready && (event === null || event === void 0 ? void 0 : event.target) === $('rimOpacity')) {
        drawRim();
        return;
    }
    if (ready && ((event === null || event === void 0 ? void 0 : event.target) === $('centerOpacity') || (event === null || event === void 0 ? void 0 : event.target) === $('arrowOpacity'))) {
        drawLabel();
        return;
    }
    fit();
    if (ready)
        syncBackground();
}
settings(defaults);
seasonModes.forEach(el => el.onchange = adjust);
function dockPanel() {
    if (panel.open)
        panel.close();
    if (wide.matches && !document.body.hasAttribute('data-brand'))
        panel.setAttribute('open', '');
    fit();
}
panel.addEventListener('close', fit);
if (wide.addEventListener)
    wide.addEventListener('change', dockPanel);
else if (wide.addListener)
    wide.addListener(dockPanel);
dockPanel();
window.addEventListener('resize', fit);
if (window.visualViewport) {
    visualViewport.addEventListener('resize', fit);
    visualViewport.addEventListener('scroll', fit);
}
both('#settings input[type=range]', el => el.oninput = adjust);
let inkFrame;
inks.forEach((el, i) => el.oninput = () => {
    setInk(i, el.value);
    adjust();
    cancelAnimationFrame(inkFrame);
    if (ready)
        inkFrame = requestAnimationFrame(() => redraw());
});
$('discColor').oninput = $('photoColor').oninput = $('uiDark').oninput = $('uiCream').oninput = adjust;
$('resetInk').onclick = () => {
    setSeasonUI(defaults.seasonUI);
    $('discColor').value = defaults.discColor;
    $('photoColor').value = defaults.photoColor;
    $('uiDark').value = defaults.uiDark;
    $('uiCream').value = defaults.uiCream;
    defaults.palette.forEach((hex, i) => setInk(i, hex));
    adjust();
    if (ready)
        redraw();
};
ratio.onchange = adjust;
$('reset').onclick = () => { settings(defaults); redraw(); };
both('[data-style]', b => b.onclick = () => { finish = b.dataset.style; adjust(); redraw(); });
$('tune').onclick = () => {
    if (panel.open)
        panel.close();
    else if (wide.matches && !document.body.hasAttribute('data-brand'))
        panel.setAttribute('open', '');
    else {
        stop();
        panel.showModal();
    }
    fit();
};
function rotate(v) { film.style.transform = 'rotate(' + v + 'deg)'; }
const paintedSeasons = [], scenePromises = [];
function loadSeason(s) {
    if (paintedSeasons[s])
        return Promise.resolve(paintedSeasons[s]);
    if (!scenePromises[s])
        scenePromises[s] = loaded(library.backgrounds[s]).then(im => { paintedSeasons[s] = im; return im; }, () => { scenePromises[s] = null; return null; });
    return scenePromises[s];
}
function syncBackground(i = month) {
    if (i !== rimIndex) {
        drawRim(i);
        drawLabel();
    }
    const s = sr(i), edge = $('edgeScene');
    tintFor(s);
    view.classList.toggle('darkUI', seasonModes[s].value === 'dark');
    edge.dataset.season = eng[s];
    if (paintedSeasons[s])
        edge.style.setProperty('--sceneImage', 'url("' + library.backgrounds[s] + '")');
    else {
        edge.style.removeProperty('--sceneImage');
        loadSeason(s).then(im => { if (im && edge.dataset.season === eng[s])
            edge.style.setProperty('--sceneImage', 'url("' + library.backgrounds[s] + '")'); });
    }
}
function drinkIntro(s) {
    return '这个' + zh[s] + '天，你' + (counts[s] ? '喝了' : '最爱喝');
}
function renderIntro(summary, s) {
    const amount = counts[s];
    summary.textContent = drinkIntro(s);
    if (amount) {
        const cups = document.createElement('b');
        cups.textContent = amount;
        summary.append(cups, '杯');
    }
}
function showDrinkSummary(s) {
    const name = drinkName(s), heading = one('.drinkName');
    heading.textContent = name;
    heading.style.setProperty('--nameSize', Math.min(28, Math.floor(226 / name.length)) + 'px');
    renderIntro(one('.drinkSummary'), s);
}
function sync() {
    const s = sr(month);
    root.classList.toggle('expanded', opened);
    root.classList.toggle('cover', month % 3 === 0);
    root.classList.toggle('playing', playing);
    root.classList.toggle('choosing', choosing);
    one('.base').inert = opened || choosing;
    both('header,#tune,.beverage', el => el.inert = choosing);
    one('.dim').inert = !choosing;
    deck.inert = !opened;
    $('picker').inert = !choosing;
    both('.beverage,.now', b => b.setAttribute('aria-expanded', String(choosing)));
    showDrinkSummary(s);
    const previous = view.dataset.season;
    if (typeof one('.now').animate === 'function' && previous && previous !== eng[s] && !job && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
        one('.now').animate([{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 320 });
    }
    one('.front .picture').setAttribute('aria-label', photos[month] ? '更换这张照片' : '添加照片，最多 12 张');
    one('.swapPic').textContent = photos[month] ? '换照片' : '＋ 添加照片';
    both('#seasons button', (b, i) => b.setAttribute('aria-pressed', i === s));
    if (opened) {
        photo(ctx(one('.big'), 308), month, 0, 0, 308, 308);
        updateDeck();
    }
    if (!playing || previous !== eng[s])
        syncCups();
    syncBackground();
}
function setMonth(m) {
    finishInput();
    angle -= (wrap(m - month + 6) - 6) * 30;
    month = wrap(m);
    rotate(angle);
    sync();
}
function stop(pause = false) { stopSpin(pause); }
let pickerTrigger;
function togglePicker(show, trigger) {
    finishInput();
    stop();
    if (show)
        pickerTrigger = trigger;
    choosing = show;
    sync();
    if (show)
        $('cupTrack').focus({ preventScroll: true });
    else
        pickerTrigger === null || pickerTrigger === void 0 ? void 0 : pickerTrigger.focus({ preventScroll: true });
}
both('.dim,#ok', b => b.onclick = () => togglePicker(false));
both('#seasons button', (b, i) => b.onclick = () => { stop(); setMonth(i * 3); });
both('.beverage,.now', b => b.onclick = () => togglePicker(!choosing, b));
document.onkeydown = e => {
    if (!ready || one('dialog[open]:not(#settings)') || panel.open && !wide.matches || e.target.matches('input,select'))
        return;
    if (choosing) {
        if (e.key === 'Escape')
            togglePicker(false);
        return;
    }
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        stop();
        setMonth(month + (e.key === 'ArrowLeft' ? -1 : 1));
    }
};
async function init() {
    const launchSeason = loadSeason(sr(month));
    const artAndPhotos = await Promise.all([loaded(library.art), Promise.all(library.pict.map(loaded)), loadFont('52px JasonWinter', 'Winter'), loadFont('52px Mynerve'), loadFont('italic 40px Reel'), loadFont('40px Reel'), loadFont('28px JasonDrinks'), loadFont('bold 28px Good'), loadFont('600 23.8px Good')]);
    report = artAndPhotos[0];
    shots.push(...artAndPhotos[1]);
    for (let i = 0; i < 4; i++) {
        covers.push(makeCover(i, false));
        squares.push(makeCover(i, true));
        if (i % 2 === 1)
            await waitFrame();
    }
    initPicker();
    await Promise.all([launchSeason, waitImage(activateCup(types[sr(month)])).catch(() => null)]);
    redraw();
    film.style.transition = 'none';
    rotate(angle);
    sync();
    film.getBoundingClientRect();
    film.style.transition = '';
    ready = true;
    document.body.classList.add('ready');
}
;
// Tap to select a window, then tap the selected window to pick photos. Drag to rotate without opening the library.
let spinFrame, remaining = 0;
function stopSpin(pause = false) {
    if (!playing && !remaining)
        return;
    cancelAnimationFrame(spinFrame);
    if (!pause)
        remaining = 0;
    playing = false;
    root.classList.remove('playing');
    rotate(angle);
    drawLabel();
}
// One turn from the selected frame. Keep the nearest frame aligned to the pointer on pause.
function beginSpin() {
    if (playing) {
        stop(true);
        return;
    }
    if (drag || opened)
        return;
    const start = angle, first = month, frames = remaining || 12;
    const duration = frames * 1350, reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const offset = visualOffset() * 180 / Math.PI;
    playing = true;
    root.classList.add('playing');
    drawLabel();
    let elapsed = 0, last = performance.now();
    function tick(now) {
        elapsed += clamp(now - last, 0, 80);
        last = now;
        const progress = Math.min(frames, elapsed / 1350);
        const nearest = Math.round(progress);
        remaining = frames - nearest;
        angle = start - 30 * nearest;
        // The film eases slightly at each window, while the paper label stays still.
        const position = progress - .32 * Math.sin(progress * TAU) / TAU;
        rotate(reduce ? angle : start - 30 * position + offset * Math.pow(Math.max(0, 1 - elapsed / 380), 3));
        const next = wrap(first + nearest);
        if (month !== next) {
            month = next;
            sync();
        }
        if (elapsed >= duration) {
            stop();
            return;
        }
        spinFrame = requestAnimationFrame(tick);
    }
    spinFrame = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && isDisc())
    stop(true); });
function rad(e, el) { const r = el.parentElement.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY); }
function isDisc() { return !root.dataset.v || root.dataset.v === 'A'; }
function frameAt(e, offset) {
    const r = film.parentElement.getBoundingClientRect();
    const x = (e.clientX - r.left) * 1000 / r.width - 500, y = (e.clientY - r.top) * 1000 / r.height - 500;
    const a = Math.atan2(x, -y) - offset, k = Math.round(a / step), d = a - k * step;
    const radius = Math.hypot(x, y);
    // Match the 162 × 158 windows in carrier(), with a small touch allowance.
    return Math.abs(radius * Math.sin(d)) <= 88 && Math.abs(radius * Math.cos(d) - 377) <= 88 ? wrap(month + k) : null;
}
function visualOffset() {
    const t = getComputedStyle(film).transform;
    if (t === 'none')
        return 0;
    const m = typeof DOMMatrixReadOnly === 'function' ? new DOMMatrixReadOnly(t) : { a: Number(t.split('(')[1].split(',')[0]), b: Number(t.split(',')[1]) };
    const delta = Math.atan2(m.b, m.a) - angle * Math.PI / 180;
    return Math.atan2(Math.sin(delta), Math.cos(delta));
}
film.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || opened)
        return;
    const offset = visualOffset(), target = frameAt(e, offset);
    stop();
    if (film.setPointerCapture)
        film.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, last: rad(e, film), d: 0, offset, target, x: e.clientX, y: e.clientY, moved: false };
    film.style.transition = 'none';
    rotate(angle + offset * 180 / Math.PI);
};
film.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId)
        return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7)
        return;
    drag.moved = true;
    const r = rad(e, film), d = r - drag.last;
    drag.d += Math.atan2(Math.sin(d), Math.cos(d));
    drag.last = r;
    rotate(angle + (drag.d + drag.offset) * 180 / Math.PI);
    if (typeof paintedSeasons !== 'undefined')
        syncBackground(wrap(month - Math.round((drag.d + drag.offset) / step)));
};
film.onpointerup = film.onpointercancel = film.onlostpointercapture = e => {
    if (!drag || drag.id !== e.pointerId)
        return;
    const g = drag;
    drag = null;
    film.style.transition = '';
    if (!g.moved && g.target !== null && e.type === 'pointerup') {
        if (g.target === month)
            pick(!photos[month]);
        else
            setMonth(g.target);
    }
    else
        setMonth(month - Math.round((g.d + g.offset) / step));
};
const deck = $('deck'), prints = all('#deck .card'), neighbors = all('.neighbor');
function placeCards(shift) {
    prints.forEach((card, i) => {
        const pos = i - 1 - shift, depth = Math.min(1, Math.abs(pos));
        card.style.transform = 'translate(' + (pos * 234) + 'px,' + (depth * 13) + 'px) rotate(' + (-1.6 * (1 - depth) + pos * 8) + 'deg) scale(' + (.93 - depth * .10) + ')';
        card.style.filter = depth ? 'brightness(' + (1 - depth * .28) + ')' : 'none';
        card.style.zIndex = Math.round(100 * (1 - depth));
    });
}
function cardFooter(card, i) {
    const s = sr(i), text = card.querySelector('.caption,.excerpt');
    card.querySelector('.date,.stamp').textContent = monthNames[i];
    card.dataset.season = eng[s];
    const intro = document.createElement('span'), product = document.createElement('strong');
    renderIntro(intro, s);
    product.textContent = drinkName(s);
    replaceKids(text, intro, product);
}
function updateDeck() {
    cardFooter(prints[1], month);
    if (opened)
        for (const el of neighbors) {
            const i = wrap(month + Number(el.dataset.direction));
            el.setAttribute('aria-label', '查看' + frameTitle(i) + '');
            cardFooter(el, i);
            photo(ctx(el.querySelector('canvas'), 308), i, 0, 0, 308, 308);
        }
    placeCards(0);
}
;
const picker = $('picker'), track = $('cupTrack'), spacing = 62, cupImages = [];
const wrapCup = i => (i % data.length + data.length) % data.length;
let cupIndex = 0, cupDrag = null, wheelTimer, settleTimer, prevCup = null;
function initPicker() {
    data.forEach(([name, src], i) => {
        const b = document.createElement('button'), im = new Image();
        b.setAttribute('aria-label', name);
        b.tabIndex = -1;
        b.dataset.index = i;
        const scale = /^100%|^羽衣甘蓝青苹果|^青苹果汁270/.test(name) ? .88 : name === '固体杨枝甘露' ? .86 : 1;
        im.dataset.cupScale = scale;
        if (scale !== 1)
            im.classList.add('compactCup');
        im.style.setProperty('--cupSize', scale);
        im.alt = '';
        im.dataset.source = src;
        im.draggable = false;
        cupImages.push(im);
        b.append(im);
        track.append(b);
        b.onclick = e => { if (!e.detail)
            changeCup(i - wrapCup(cupIndex)); };
    });
    track.tabIndex = 0;
    track.setAttribute('role', 'slider');
    track.setAttribute('aria-label', '选择本季最爱的饮品');
    track.setAttribute('aria-valuemin', '1');
    track.setAttribute('aria-valuemax', data.length);
}
function activateCup(i) { const im = cupImages[i]; if (!im.getAttribute('src'))
    im.src = im.dataset.source; return im; }
function cupThumb(i) { const im = cupImages[i].cloneNode(); im.src = im.dataset.source; return im; }
const drinkHistory = Array.from({ length: 4 }, () => new Map());
let lastCupAngle = angle;
function cupMotion(degrees) {
    const peak = 'rotate(' + degrees + 'deg)', pivot = '50% 80%';
    return [
        { transform: 'rotate(0deg)', transformOrigin: pivot, easing: 'ease-in-out' },
        { transform: peak, transformOrigin: pivot, offset: .43, easing: 'ease-out' },
        { transform: 'rotate(0deg)', transformOrigin: pivot }
    ];
}
$('cupTilt').onchange = () => {
    const degrees = Number($('cupTilt').value);
    if (!ready || job || playing || opened || one('.outgoingCup') || matchMedia('(prefers-reduced-motion:reduce)').matches)
        return;
    const el = one('.drink');
    animations(el).forEach(a => a.cancel());
    if (degrees && typeof el.animate === 'function')
        el.animate(cupMotion(degrees), { duration: 380 });
};
function drawDrink(el, im, direction) {
    var _a;
    animations(el).forEach(a => a.cancel());
    (_a = el.parentNode.querySelector('.outgoingCup')) === null || _a === void 0 ? void 0 : _a.remove();
    const tilt = typeof el.animate === 'function' && direction && !job && !choosing && !opened && ready && !matchMedia('(prefers-reduced-motion:reduce)').matches;
    let prior;
    if (tilt) {
        prior = canvas(el.width, el.height);
        prior.className = 'outgoingCup';
        prior.setAttribute('aria-hidden', 'true');
        prior.style.cssText = 'position:absolute;inset:0;pointer-events:none';
        prior.getContext('2d').drawImage(el, 0, 0);
        el.after(prior);
    }
    sticker(ctx(el, 137, 194), im, 137, 194);
    if (!prior)
        return;
    // Both cups meet at the same angle, pivoting near the bottom of the sticker.
    const motion = cupMotion(-direction * Number($('cupTilt').value));
    const timing = { duration: 380 };
    for (const cup of [prior, el]) {
        cup.animate(motion, timing);
        const start = cup === prior ? 1 : 0;
        const fade = cup.animate([{ opacity: start }, { opacity: start, offset: .34 }, { opacity: 1 - start, offset: .52 }, { opacity: 1 - start }], timing);
        if (cup === prior) {
            if (fade.effect && fade.effect.updateTiming)
                fade.effect.updateTiming({ fill: 'forwards' });
            fade.onfinish = () => prior.remove();
        }
    }
}
function paintCups(at, instant = false, direction = 0) {
    const active = wrapCup(Math.round(at)), s = sr(month);
    for (const b of track.children) {
        let d = wrapCup(+b.dataset.index - at + Math.floor(data.length / 2)) - Math.floor(data.length / 2), f = Math.min(Math.abs(d), 1);
        b.style.visibility = Math.abs(d) > 4 ? 'hidden' : 'visible';
        if (choosing && Math.abs(d) <= 4)
            activateCup(+b.dataset.index);
        b.style.transition = instant || Math.abs(d) > 4 ? 'none' : 'transform .27s cubic-bezier(.2,.78,.3,1),opacity .18s';
        b.style.transform = 'translateX(' + (d * spacing) + 'px) scale(' + (1 - .24 * f) + ') rotate(' + (-4 * Math.sign(d) * f) + 'deg)';
        b.style.opacity = 1 - .19 * f;
        b.setAttribute('aria-pressed', +b.dataset.index === active);
    }
    if (types[s] !== active) {
        drinkHistory[s].set(types[s], counts[s]);
        types[s] = active;
        counts[s] = drinkHistory[s].get(active) || '';
        refreshCover();
    }
    track.setAttribute('aria-valuenow', active + 1);
    track.setAttribute('aria-valuetext', drinkName(s));
    $('drinkLabel').textContent = drinkName(s);
    showQuantity(s);
    if (prevCup !== active) {
        prevCup = active;
        const el = one('.drink'), im = activateCup(active);
        const draw = () => { if (prevCup === active)
            drawDrink(el, im, direction); };
        if (im.naturalWidth)
            draw();
        else
            waitImage(im).then(draw, () => { if (prevCup === active) {
                prevCup = null;
                el.getContext('2d').clearRect(0, 0, el.width, el.height);
                if (ready)
                    feedback('这杯饮品的图片未能加载');
            } });
    }
}
function refreshCover() {
    const s = sr(month);
    showDrinkSummary(s);
    if (opened)
        updateDeck();
}
function syncCups() {
    clearTimeout(wheelTimer);
    cupDrag = null;
    const direction = Math.sign(angle - lastCupAngle);
    lastCupAngle = angle;
    cupIndex = types[sr(month)];
    paintCups(cupIndex, true, direction);
}
function changeCup(delta) {
    stop();
    cupIndex = Math.round(cupIndex + delta);
    paintCups(cupIndex);
}
track.onpointerdown = e => {
    if (e.button !== 0 || !choosing || !e.isPrimary)
        return;
    stop();
    clearTimeout(wheelTimer);
    const r = track.getBoundingClientRect();
    if (track.setPointerCapture)
        track.setPointerCapture(e.pointerId);
    cupDrag = { x: e.clientX, start: cupIndex, zoom: r.width / 390, mid: r.left + r.width / 2, moved: false, id: e.pointerId };
};
track.onpointermove = e => {
    const g = cupDrag;
    if (!g || g.id !== e.pointerId)
        return;
    let dx = (e.clientX - g.x) / g.zoom;
    if (Math.abs(dx) < 4 && !g.moved)
        return;
    g.moved = true;
    cupIndex = g.start - dx / spacing;
    paintCups(cupIndex, true);
};
track.onpointerup = track.onpointercancel = track.onlostpointercapture = e => {
    const g = cupDrag;
    if (!g || g.id !== e.pointerId)
        return;
    cupDrag = null;
    const dx = (e.clientX - g.x) / g.zoom;
    if (e.type === 'pointerup' && !g.moved)
        cupIndex = g.start + Math.round((g.x - g.mid) / g.zoom / spacing);
    else if (g.moved && Math.abs(dx) > 15 && Math.abs(cupIndex - g.start) < .5)
        cupIndex = g.start - Math.sign(dx);
    changeCup(0);
};
track.onwheel = e => {
    if (!choosing)
        return;
    e.preventDefault();
    stop();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    cupIndex += Math.max(-1, Math.min(1, d / (e.deltaMode ? 3 : 99)));
    paintCups(cupIndex, true);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => changeCup(0), 125);
};
track.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        changeCup(e.key === 'ArrowLeft' ? -1 : 1);
    }
};
const drinkMenu = $('menu');
let menuTrigger, menuChoice = null;
drinkMenu.onclose = () => {
    menuChoice = null;
    view.inert = $('scan').open;
    $('scan').inert = false;
    menuTrigger === null || menuTrigger === void 0 ? void 0 : menuTrigger.focus({ preventScroll: true });
};
document.addEventListener('keydown', e => {
    if (drinkMenu.open && e.key === 'Escape') {
        e.preventDefault();
        drinkMenu.close();
    }
});
function showAll() { openDrinks(null); }
function styleSheetForSeason(sheet, s) {
    var _a, _b;
    sheet.style.setProperty('--seasonColor', color[s]);
    sheet.style.setProperty('--surface', view.classList.contains('darkCard') ? '#fffaf2' : $('photoColor').value);
    (_a = sheet.querySelector('.sheetArt')) === null || _a === void 0 ? void 0 : _a.remove();
    const art = new Image();
    art.src = library.backgrounds[s];
    art.className = 'sheetArt';
    art.alt = '';
    sheet.prepend(art);
    const bar = sheet.querySelector('.bar');
    (_b = bar.querySelector('.sheetIcon')) === null || _b === void 0 ? void 0 : _b.remove();
    const icon = all('#seasons .symbol')[s].cloneNode(true);
    icon.classList.add('sheetIcon');
    bar.prepend(icon);
    bar.querySelector('[data-close]').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>';
}
function openDrinks(choice) {
    var _a;
    styleSheetForSeason(drinkMenu, (_a = choice === null || choice === void 0 ? void 0 : choice.season) !== null && _a !== void 0 ? _a : sr(month));
    menuChoice = choice;
    $('scan').inert = !!choice;
    stop();
    $('query').value = '';
    showOptions();
    menuTrigger = document.activeElement;
    view.inert = true;
    drinkMenu.show();
    $('options').scrollTop = 0;
}
function showOptions() {
    const field = $('options'), s = sr(month);
    replaceKids(field);
    data.forEach(([name], i) => {
        if (!name.toLowerCase().includes($('query').value.trim().toLowerCase()))
            return;
        const b = document.createElement('button');
        b.append(cupThumb(i), name);
        b.setAttribute('aria-pressed', i === (menuChoice ? menuChoice.id : types[s]));
        b.onclick = () => {
            if (menuChoice) {
                menuChoice.pick(i);
                drinkMenu.close();
                return;
            }
            cupIndex = i;
            paintCups(i);
            $('menu').close();
            if (!choosing)
                sync();
        };
        field.append(b);
    });
    if (!field.childElementCount)
        field.innerHTML = '<p class="emptyDrink">没找到这杯，换个关键词试试</p>';
}
$('query').oninput = showOptions;
$('allCups').onclick = $('drinkLabel').onclick = showAll;
const qty = $('qty');
function showQuantity(s) {
    qty.textContent = counts[s] ? counts[s] + ' 杯' : '记杯数';
}
qty.onclick = () => {
    const s = sr(month);
    openCount(qty, s, counts[s], value => {
        counts[s] = value;
        showQuantity(s);
        refreshCover();
    });
};
function finishInput() {
    if (document.activeElement === qty)
        qty.blur();
}
both('[data-close]', b => b.onclick = () => b.closest('dialog').close());
both('dialog', d => d.onclick = e => {
    if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            d.close();
    }
});
let pickIndex = 0, importingPhotos = false;
function pick(multiple = true) {
    if (importingPhotos) {
        feedback('正在添加照片，请稍候');
        return;
    }
    stop();
    pickIndex = month;
    $('pick').multiple = multiple;
    $('pick').value = '';
    $('pick').click();
}
$('addPhoto').onclick = () => pick(true);
async function readPhoto(file) {
    const url = URL.createObjectURL(file);
    try {
        // Keep only the centre square used by the reel and cards, one decode at a time.
        const im = await loaded(url), edge = Math.min(im.naturalWidth, im.naturalHeight);
        const pic = canvas(Math.min(edge, 720));
        const c = pic.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(im, (im.naturalWidth - edge) / 2, (im.naturalHeight - edge) / 2, edge, edge, 0, 0, pic.width, pic.height);
        im.removeAttribute('src');
        return pic;
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
$('pick').onchange = async (e) => {
    const files = Array.from(e.target.files), start = pickIndex;
    e.target.value = '';
    if (!files.length || importingPhotos)
        return;
    importingPhotos = true;
    const batch = files.slice(0, e.target.multiple ? 12 : 1), pictures = [];
    try {
        for (const file of batch) {
            if (batch.length > 1)
                feedback('正在添加照片 ' + (pictures.length + 1) + ' / ' + batch.length);
            try {
                pictures.push(await readPhoto(file));
            }
            catch (_a) {
                pictures.push(null);
            }
        }
        const total = pictures.filter(Boolean).length;
        if (!total) {
            feedback('未能读取照片，请重新选择');
            return;
        }
        pictures.forEach((pic, index) => { if (pic)
            photos[wrap(start + index)] = pic; });
        stop();
        redraw();
        setMonth(start);
        const skipped = batch.length - total;
        feedback([files.length > 12 ? '最多 12 张，仅取前 12 张' : '', '已添加 ' + total + ' 张照片', skipped ? skipped + ' 张无法读取' : ''].filter(Boolean).join(' · '));
    }
    finally {
        importingPhotos = false;
    }
};
const openCount = (() => {
    const sheet = $('countSheet'), roll = $('countRoll'), row = 40;
    let owner, trigger, commit, dragging, selected;
    const current = () => clamp(Math.round(roll.scrollTop / row), 0, roll.children.length - 1);
    function highlight() {
        const n = current();
        selected === null || selected === void 0 ? void 0 : selected.classList.remove('selected');
        selected = roll.children[n];
        selected.classList.add('selected');
        roll.setAttribute('aria-valuenow', n);
        roll.setAttribute('aria-valuetext', selected.textContent);
    }
    function jump(n) {
        roll.scrollTop = n * row;
        highlight();
    }
    roll.onscroll = highlight;
    roll.onpointerdown = e => {
        if (e.pointerType !== 'mouse' || e.button !== 0)
            return;
        dragging = { y: e.clientY, top: roll.scrollTop, scale: roll.getBoundingClientRect().height / roll.clientHeight, item: e.target, moved: false };
        if (roll.setPointerCapture)
            roll.setPointerCapture(e.pointerId);
    };
    roll.onpointermove = e => {
        if (!dragging)
            return;
        const dy = (e.clientY - dragging.y) / dragging.scale;
        if (Math.abs(dy) < 4 && !dragging.moved)
            return;
        dragging.moved = true;
        roll.style.scrollSnapType = 'none';
        roll.scrollTop = dragging.top - dy;
    };
    roll.onpointerup = roll.onpointercancel = roll.onlostpointercapture = e => {
        if (!dragging)
            return;
        const g = dragging;
        dragging = null;
        const n = !g.moved && g.item.dataset.n != null ? +g.item.dataset.n : current();
        roll.style.scrollSnapType = '';
        jump(n);
    };
    roll.onclick = e => { if (e.target.dataset.n != null)
        jump(+e.target.dataset.n); };
    roll.onkeydown = e => {
        const delta = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[e.key];
        if (delta) {
            e.preventDefault();
            jump(current() + delta);
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            $('applyCount').click();
        }
    };
    function finish(n) {
        commit(n ? String(n) : '');
        sheet.close();
    }
    $('applyCount').onclick = () => finish(current());
    $('noCount').onclick = () => finish(0);
    sheet.onkeydown = e => { if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        sheet.close();
    } };
    sheet.onclose = () => {
        owner.inert = false;
        $('guideReplay').disabled = false;
        trigger.focus({ preventScroll: true });
    };
    return (button, s, value, save) => {
        owner = button.closest('dialog') || view;
        trigger = button;
        commit = save;
        const max = Math.min(1000, Math.max(366, (Number(value) || 0) + 1));
        for (let n = roll.children.length; n <= max; n++) {
            const item = document.createElement('div');
            item.dataset.n = n;
            item.textContent = n ? n + ' 杯' : '不记录';
            roll.append(item);
        }
        roll.setAttribute('aria-valuemax', roll.children.length - 1);
        $('countTitle').textContent = zh[s] + '天喝了几杯？';
        styleSheetForSeason(sheet, s);
        owner.inert = true;
        $('guideReplay').disabled = true;
        sheet.show();
        jump(Number(value) || 1);
        roll.focus({ preventScroll: true });
    };
})();
function makeReader(menu) {
    const abs = Math.abs, floor = Math.floor, round = Math.round, min = Math.min, max = Math.max;
    const templates = new Map();
    function sheet(w, h) {
        const el = document.createElement('canvas');
        el.width = w;
        el.height = h;
        return el.getContext('2d', { willReadFrequently: true });
    }
    function template(text, sz) {
        const key = text + '|' + sz;
        if (templates.has(key))
            return templates.get(key);
        const family = ' "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
        const a = sheet(760, 110);
        a.font = 'bold 64px' + family;
        a.textBaseline = 'middle';
        a.fillText(text, 0, 55);
        const w = round(a.measureText(text).width * sz / 64), h = round(sz) + 4;
        const b = sheet(w, h);
        b.imageSmoothingQuality = 'high';
        b.drawImage(a.canvas, 0, (h - 110 * sz / 64) / 2, 760 * sz / 64, 110 * sz / 64);
        const p = b.getImageData(0, 0, w, h).data, t = new Float32Array(w * h);
        a.canvas.width = b.canvas.width = 1;
        let sum = 0, norm = 0;
        for (let i = 0; i < t.length; i++) {
            t[i] = p[4 * i + 3] / 255;
            sum += t[i];
        }
        for (let i = 0; i < t.length; i++) {
            t[i] -= sum / t.length;
            norm += t[i] * t[i];
        }
        const rowMeans = new Float32Array(h);
        for (let i = 0; i < t.length; i++)
            rowMeans[floor(i / w)] += t[i] / w;
        norm = 0;
        for (let i = 0; i < t.length; i++) {
            t[i] -= .8 * rowMeans[floor(i / w)];
            norm += t[i] * t[i];
        }
        const obj = { w, h, t, norm };
        if (templates.size > 1200)
            templates.clear();
        templates.set(key, obj);
        return obj;
    }
    function surface(im, W) {
        const H = round(im.height * W / im.width);
        if (H < 90 || H > 4600)
            throw Error('请裁出年报里的四季图片再试');
        const c = sheet(W, H);
        c.fillStyle = 'white';
        c.fillRect(0, 0, W, H);
        c.imageSmoothingQuality = 'high';
        c.drawImage(im, 0, 0, W, H);
        const rgb = c.getImageData(0, 0, W, H).data, N = W * H;
        c.canvas.width = 1;
        const lum = new Uint8Array(N), sum = new Uint32Array(N + W + 1), stride = W + 1;
        for (let y = 0, i = 0; y < H; y++) {
            let v = 0;
            for (let x = 0; x < W; x++, i++) {
                v += lum[i] = (rgb[i * 4] * 3 + rgb[i * 4 + 1] * 5 + rgb[i * 4 + 2] * 2) / 10;
                sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1] + v;
            }
        }
        function area(tab, x, y, w, h) {
            const a = y * stride + x, b = a + h * stride;
            return tab[b + w] - tab[b] - tab[a + w] + tab[a];
        }
        const ink = new Uint8Array(N), pow = new Float64Array(sum.length), acc = new Uint32Array(sum.length);
        for (let y = 0; y < H; y++) {
            let v = 0, q = 0;
            for (let x = 0; x < W; x++) {
                const left = max(0, x - 8), top = max(0, y - 8), w = min(W, x + 9) - left, h = min(H, y + 9) - top;
                const i = y * W + x, j = (y + 1) * stride + x + 1;
                const d = ink[i] = max(0, area(sum, left, top, w, h) / (w * h) - lum[i] + 7);
                v += d;
                q += d * d;
                acc[j] = acc[j - stride] + v;
                pow[j] = pow[j - stride] + q;
            }
        }
        function cmp(tpl, x, y) {
            const { w, h, t, norm } = tpl;
            if (x < 0 || y < 0 || x + w > W || y + h > H)
                return -1;
            const sum = area(acc, x, y, w, h), s2 = area(pow, x, y, w, h) - sum * sum / (w * h);
            if (s2 < 95 * w * h)
                return -1;
            let dot = 0, k = 0;
            for (let j = 0; j < h; j++) {
                const offset = (y + j) * W + x;
                for (let i = 0; i < w; i++)
                    dot += t[k++] * ink[offset + i];
            }
            return dot / Math.sqrt(norm * s2);
        }
        function phrase(x0, x1, y0, y1, sizes, skip = 1) {
            let best = { score: -1 };
            for (const sz of sizes) {
                const t = template('你最爱喝', sz);
                for (let y = max(0, y0); y < min(H - t.h, y1); y += skip) {
                    for (let x = x0; x <= x1; x += skip) {
                        if (area(acc, x, y, t.w, t.h) < t.w * t.h * 14)
                            continue;
                        const score = cmp(t, x, y);
                        if (score > best.score)
                            best = { score, x, y, w: t.w, h: t.h, sz };
                    }
                }
            }
            return best;
        }
        function locate(group) {
            const options = [];
            const n = group ? 4 : 1;
            // Width of a single illustrated column. The image can include the screen margin.
            for (let cw = group ? 216 : 232; cw <= W / n + 4; cw += 4) {
                const L = (W - cw * n) / 2;
                const x = round(L + cw * .129), pw = cw * .151;
                for (let y = 16; y < H - 18; y += 2) {
                    let total = 0;
                    for (let k = 0; k < n; k++) {
                        const z = area(acc, x + k * cw, y, round(pw), round(pw / 4)) / (round(pw) * round(pw / 4));
                        const u = x + k * cw;
                        const diff = abs(area(acc, u, y, round(pw), round(pw / 4)) - area(acc, u - 10, y, round(pw), round(pw / 4))) / (pw * 2.5);
                        total += min(z, 60) * min(1, diff / 9);
                    }
                    if (total / n > 18)
                        options.push({ v: total / n, y: y + round(pw / 8), cw });
                }
            }
            options.sort((a, b) => b.v - a.v);
            const regions = [];
            if (!group) {
                for (let w of [320, 280, 256]) {
                    const x = round((W - w) * .5 + w * .13);
                    let start = round(H * .2), end = round(H * .51);
                    const anchor = phrase(x - 6, x + 6, start, end, [-.5, 0, .5].map(d => round(w * .038) + d));
                    if (anchor.score > .48)
                        return { quality: anchor.score, anchors: [anchor], cw: w };
                }
            }
            for (const u of options) {
                if (regions.some(r => Math.abs(r.y - u.y) < 10 && Math.abs(r.cw - u.cw) < (group ? 16 : 56)))
                    continue;
                regions.push(u);
                if (regions.length >= (group ? 12 : 25))
                    break;
            }
            let best = { quality: -1 };
            for (const r of regions) {
                const anchors = [], base = r.cw * .038;
                const widths = Array.from({ length: 7 }, (_, i) => round(2 * base) * .5 - 1.5 + i * .5);
                for (let k = 0; k < n; k++) {
                    const x = round((W - r.cw * n) / 2 + (k + .13) * r.cw);
                    anchors.push(phrase(x - 12, x + 12, r.y - 16, r.y + 2, widths));
                }
                const quality = anchors.reduce((v, a) => v + max(0, a.score), 0) / n;
                if (quality > best.quality)
                    best = { quality, anchors, cw: r.cw };
                if (quality > (group ? .55 : .68))
                    break;
            }
            if (group && best.quality > .33) {
                const strong = best.anchors.map((a, k) => Object.assign({ k: k }, a)).filter(a => a.score > .43);
                if (strong.length >= 2) {
                    const pred = (field, k) => {
                        const avg = f => strong.reduce((sum, a) => sum + f(a), 0) / strong.length;
                        const xc = avg(a => a.k), yc = avg(a => a[field]);
                        return round(yc + (k - xc) * avg(a => (a.k - xc) * (a[field] - yc)) / avg(a => (a.k - xc) ** 2));
                    };
                    best.anchors = best.anchors.map((a, k) => {
                        if (a.score > .43)
                            return a;
                        const x = pred('x', k), y = pred('y', k), sz = pred('sz', k);
                        return phrase(x - 6, x + 6, y - 4, y + 5, [sz - 1, sz - .5, sz, sz + .5, sz + 1]);
                    });
                }
            }
            return best;
        }
        // A number is eligible only in a short, aligned "喝了 N 杯" line
        // directly under the favourite. Skip lower anecdotes and seasonal totals.
        function readCups(a, X, Y) {
            const f = a.sz, left = a.x;
            let lead = null, best = .45;
            const sizes = [.94, 1, 1.07, 1.15, 1.22, 1.3, 1.4, 1.5];
            for (const scale of sizes) {
                const size = round(f * scale * 2) / 2, t = template('喝了', size);
                for (const start of [left, X]) {
                    for (let x = start - 3; x <= start + 3; x++) {
                        for (let y = Y + round(f * 1.18); y < Y + round(f * 3.35); y++) {
                            const val = cmp(t, x, y);
                            if (val > best) {
                                if (x > 10 && area(acc, x - 10, y + 2, 9, t.h - 4) > 9 * (t.h - 4) * 16)
                                    continue;
                                lead = { x, y, t, size };
                                best = val;
                            }
                        }
                    }
                }
            }
            if (!lead)
                return null;
            const start = lead.x + lead.t.w, cy = round(lead.y + lead.t.h * .5);
            let unit = null, unitScore = .52;
            for (const scale of [1, .92, 1.1, 1.24]) {
                const t = template('杯', round(lead.size * scale * 2) / 2);
                for (let x = start + floor(lead.size * .48); x <= start + round(f * 3.7); x++) {
                    for (let y = cy - round(t.h / 2) - 2; y <= cy - round(t.h / 2) + 2; y++) {
                        const val = cmp(t, x, y);
                        if (val > unitScore) {
                            unitScore = val;
                            unit = { x, y, t };
                        }
                    }
                }
            }
            if (!unit)
                return null;
            const end = unit.x;
            if (end + unit.t.w + 10 >= W || cy + 12 >= H)
                return null;
            if (area(acc, end + unit.t.w + 1, cy - 5, 9, 10) > 90 * 16)
                return null;
            let l = start, r = end;
            const hasInk = x => area(acc, x, cy - 5, 1, 10) > 176;
            while (l < end && !hasInk(l))
                l++;
            while (r > start && !hasInk(r - 1))
                r--;
            if (r - l < 3 || r - l > f * 3.45)
                return null;
            // Compare whole numeral groups. Reading the first digit alone can turn 12 into 1.
            const hits = [];
            for (let num = 1; num <= 99; num++) {
                const value = String(num);
                if (value.length === 1 && r - l > lead.size * .8)
                    continue;
                if (value.length === 2 && r - l < lead.size * .52)
                    continue;
                let score = -1;
                for (let sz = round(lead.size) - 2; sz <= round(lead.size) + 3; sz++) {
                    const t = template(value, sz);
                    if (t.w < r - l - 1 || t.w > r - l + 6)
                        continue;
                    const middle = round((l + r - t.w) / 2), y0 = cy - round(t.h / 2);
                    for (let xx = middle - 2; xx <= middle + 2; xx++) {
                        if (xx > l + 1 || xx + t.w < r - 1)
                            continue;
                        for (let yy = y0 - 2; yy <= y0 + 2; yy++) {
                            const val = cmp(t, xx, yy) - .014 * abs(t.w - (r - l) - 2) - .014 * abs(sz - lead.size);
                            score = max(score, val);
                        }
                    }
                }
                hits.push({ score, value });
            }
            hits.sort((a, b) => b.score - a.score);
            const top = hits[0];
            if (!top || top.score < .67 || (hits[1] && top.score - hits[1].score < .035))
                return null;
            return { value: top.value, cut: [(lead.x - 3) / W, (cy - 12) / H, (end + unit.t.w - lead.x + 6) / W, 24 / H] };
        }
        function scan(a) {
            if (!a || a.score < .37)
                return null;
            const X = a.x + a.w + round(a.sz * .29), Y = round(a.y + a.h / 2 - a.sz * .14);
            const base = a.sz * 1.46;
            const guess = base;
            // Approximate the word's end before comparing lengths.
            let last = X, low = 0;
            for (let x = X; x < min(W, X + base * 10); x++) {
                const v = area(acc, x, Y - 6, 1, 12) / 12;
                if (v >= 14) {
                    last = x;
                    low = 0;
                }
                else if (++low > base * .95)
                    break;
            }
            const length = last - X + 1;
            const ranks = menu.concat(["超A芝士葡萄"]).map(name => {
                let best = { score: -1, name };
                const units = template(name, 16).w / 16;
                if (length < base * units * .69 || length > base * units * 1.36)
                    return best;
                const nominal = length / units;
                for (let k = -4; k <= 5; k++) {
                    const sz = round(nominal * 4 + k) * .25;
                    if (Math.abs(sz / guess - 1) > .245)
                        continue;
                    const t = template(name, sz);
                    for (let dx = -3; dx <= 3; dx++)
                        for (let dy = -2; dy <= 2; dy++) {
                            const x = X + dx, y = Y - round(t.h / 2) + dy;
                            const score = cmp(t, x, y) - .22 * Math.abs(sz / guess - 1) - .005 * Math.abs(t.w - length);
                            if (score > best.score)
                                best = { name, score, x, y, w: t.w, h: t.h, sz };
                        }
                }
                return best;
            }).sort((a, b) => b.score - a.score);
            const top = ranks[0], gap = top.score - ranks[1].score;
            let r = 0, g = 0, b = 0;
            for (let y = Y - 7; y <= Y + 7; y++)
                for (let x = X; x <= last; x++) {
                    const i = y * W + x, z = ink[i] * ink[i];
                    r += z * rgb[i * 4];
                    g += z * rgb[i * 4 + 1];
                    b += z * rgb[i * 4 + 2];
                }
            // Spring and summer both use green ink. Use the illustration hue as a second signal.
            let hue = 0, pixels = 0;
            for (let j = max(0, Y - 140); j < min(H, Y + 20); j += 3)
                for (let i = max(0, X - 82); i < min(W, X + 178); i += 3) {
                    const off = 4 * (j * W + i);
                    hue += rgb[off + 1] - rgb[off + 2];
                    pixels++;
                }
            hue /= max(1, pixels);
            const season = r > g * 1.07 ? 2 : b > g * 1.08 ? 3 : hue > 41 ? 0 : 1;
            const match = menu.includes(top.name) && top.score > .50 && gap > .065 ? top.name : '';
            const count = match ? readCups(a, X, Y) : null;
            return { anchor: a, season, match, qty: count ? count.value : '', qtyCut: count ? count.cut : null,
                cut: [(a.x - 4) / W, (Y - 13) / H, min(W - a.x + 4, a.w + max(length + 13, 78)) / W, 26 / H] };
        }
        // The new landscape report places each favourite at its own height.
        function column(k) {
            const w = W / 4, x = k * w;
            const a = phrase(x + round(.06 * w), x + round(.21 * w), round(H * .08), round(H * .88), [11, 11.5, 12, 12.5, 13, 13.5, 14]);
            const row = a.score > .40 ? scan(a) : null;
            if (row)
                row.season = k;
            return row;
        }
        return { locate, scan, column };
    }
    return function inspect(im) {
        if (!im.width || !im.height)
            throw Error('图片读取失败');
        if (im.height / im.width < .8) {
            const board = surface(im, 1320);
            const rows = [0, 1, 2, 3].map(board.column);
            if (rows.some(r => r === null || r === void 0 ? void 0 : r.match))
                return { kind: 'four', rows };
        }
        if (im.height / im.width > 1.6) {
            const small = surface(im, 320), v = small.locate(false);
            if (v.quality > .42) {
                const row = small.scan(v.anchors[0]), rows = [null, null, null, null];
                if (row && row.match) {
                    rows[row.season] = row;
                    return { kind: 'one', rows, p: v };
                }
            }
        }
        if (im.height / im.width < 3.45) {
            const board = surface(im, 1320), p = board.locate(true);
            if (p.quality > .33 && p.anchors.filter(a => a.score > .33).length >= 3) {
                const rows = p.anchors.map(board.scan);
                if (rows.some(v => v && v.match) || im.width >= im.height * .8)
                    return { kind: 'four', rows, p };
            }
        }
        if (im.height / im.width < 1.2)
            return { kind: "none", rows: [null, null, null, null], p: {} };
        const single = surface(im, 320), q = single.locate(false);
        if (q.quality > .42) {
            const row = single.scan(q.anchors[0]), rows = [null, null, null, null];
            if (row) {
                rows[row.season] = row;
                return { kind: 'one', rows, p: q };
            }
        }
        return { kind: 'none', rows: [null, null, null, null], p: q };
    };
}
;
;
(() => {
    const scan = $('scan'), file = $('reportFile'), reader = makeReader(library.reportNames);
    let session = 0, items = [], single = -1, randomMode = false;
    const empty = () => ({ id: -1, qty: '' });
    const blank = () => zh.map(empty);
    zh.forEach((name, i) => $('seasonPick').add(new Option(name + '天', i)));
    function display(title, hint, mode) {
        $('scanTitle').textContent = title;
        $('scanStatus').textContent = hint;
        $('scanGuide').hidden = mode === 'review';
        $('review').hidden = mode !== 'review';
        for (const id of ['readNew', 'randomDrinks'])
            $(id).disabled = mode === 'busy';
        $('readNew').textContent = mode === 'busy' ? '识别中…' : '选择年报截图';
        scan.scrollTop = 0;
    }
    let scanTimer;
    function resetScanLabel() {
        clearTimeout(scanTimer);
        $('openScan').classList.remove('imported');
        $('scanLabel').textContent = '年报识别';
    }
    $('openScan').onclick = () => {
        resetScanLabel();
        stop();
        items = blank();
        single = -1;
        replaceKids($('strip'), ...squares.map(square => {
            const el = canvas(240);
            el.getContext('2d').drawImage(square, 0, 0, 240, 240);
            return el;
        }));
        display('年报识别', '随机搭配四季饮品，或用年报里的「四季回忆」横图识别。', 'start');
        view.inert = true;
        styleSheetForSeason(scan, sr(month));
        scan.show();
    };
    scan.onclose = () => {
        session++;
        file.value = '';
        view.inert = false;
        $('openScan').focus({ preventScroll: true });
    };
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && scan.open && !drinkMenu.open && !e.defaultPrevented)
            scan.close();
    });
    $('readNew').onclick = () => { file.value = ''; file.click(); };
    file.onchange = () => { if (file.files[0])
        run(file.files[0]); };
    function randomize() {
        randomMode = true;
        single = -1;
        const pool = data.map((_, i) => i);
        items = zh.map(() => ({
            id: pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
            qty: String(1 + Math.floor(Math.random() * 12))
        }));
        review('随机搭配了四季饮品，点饮品或杯数就能调整。');
    }
    $('randomDrinks').onclick = randomize;
    $('retry').onclick = () => randomMode ? randomize() : $('readNew').click();
    function paint() {
        replaceKids($('scanRows'), ...items.map(({ id, qty }, s) => {
            const row = document.createElement('div');
            row.className = 'scanRow';
            const choose = document.createElement('button');
            const tag = document.createElement('strong');
            tag.style.color = color[s];
            tag.textContent = zh[s] + '天';
            tag.prepend(all('#seasons .symbol')[s].cloneNode(true));
            const icon = id < 0 ? document.createElement('i') : cupThumb(id);
            if (id < 0)
                icon.textContent = '＋';
            const name = document.createElement('span');
            name.textContent = id < 0 ? '手动选饮品' : data[id][0];
            if (id < 0)
                name.className = 'missing';
            choose.append(tag, icon, name);
            choose.onclick = () => openDrinks({ id, season: s, pick(next) {
                    if (id !== next)
                        items[s] = { id: next, qty: randomMode ? items[s].qty : '' };
                    paint();
                } });
            row.append(choose);
            if (id >= 0) {
                const amount = document.createElement('button');
                amount.className = 'scanQty';
                amount.setAttribute('aria-haspopup', 'dialog');
                amount.textContent = qty ? qty + ' 杯' : '记杯数';
                amount.onclick = () => openCount(amount, s, items[s].qty, value => {
                    items[s].qty = value;
                    amount.textContent = value ? value + ' 杯' : '记杯数';
                });
                row.append(amount);
                const remove = document.createElement('button');
                remove.className = 'omit';
                remove.textContent = '×';
                remove.setAttribute('aria-label', '不导入' + zh[s] + '季饮品');
                remove.onclick = () => { items[s] = empty(); paint(); };
                row.append(remove);
            }
            return row;
        }));
        const n = items.filter(e => e.id >= 0).length;
        $('toReel').disabled = !n;
        $('scanHelp').textContent = n < 4 ? '未选择的季节保留原有内容' : '只更新饮品和杯数，保留已添加的照片';
    }
    function review(hint) {
        $('retry').textContent = randomMode ? '再随机一次' : '重新选择截图';
        display('我的四季饮品', hint, 'review');
        $('singlePick').hidden = single < 0;
        if (single >= 0)
            $('seasonPick').value = single;
        paint();
    }
    $('seasonPick').onchange = () => {
        const next = +$('seasonPick').value;
        [items[next], items[single]] = [items[single], items[next]];
        single = next;
        paint();
    };
    async function run(source) {
        randomMode = false;
        const token = ++session;
        display('正在识别四季饮品', '正在查找「你最爱喝」旁边的饮品名。', 'busy');
        let url;
        try {
            const im = await loaded(url = URL.createObjectURL(source));
            await new Promise(resolve => setTimeout(resolve, 85));
            if (!scan.open || token !== session)
                return;
            const result = reader(im);
            items = result.rows.map(row => (row === null || row === void 0 ? void 0 : row.match) ? { id: data.findIndex(d => d[0] === row.match), qty: row.qty || '' } : empty());
            const n = items.filter(item => item.id >= 0).length;
            single = result.kind === 'one' ? items.findIndex(e => e.id >= 0) : -1;
            review(!n ? '没认出饮品。可以手动选择，或换一张清晰的四季横图。' :
                '识别到 ' + n + ' 季，点对应行可' + (n < 4 ? '补选或修改。' : '修改。'));
        }
        catch (err) {
            if (scan.open && token === session)
                display('图片读取失败', '请换一张完整的四季横图，或点「随机试试」。', 'start');
        }
        finally {
            if (url)
                URL.revokeObjectURL(url);
        }
    }
    $('toReel').onclick = () => {
        const first = items.findIndex(item => item.id >= 0);
        if (first < 0)
            return;
        items.forEach(({ id, qty }, s) => {
            if (id < 0)
                return;
            drinkHistory[s].set(types[s], counts[s]);
            types[s] = id;
            counts[s] = qty;
            drinkHistory[s].set(id, qty);
        });
        scan.close();
        setMonth(first * 3);
        $('openScan').classList.add('imported');
        $('scanLabel').textContent = '已带入 ' + items.filter(e => e.id >= 0).length + ' 季饮品';
        scanTimer = setTimeout(resetScanLabel, 2400);
    };
})();
const guide = $('guide'), guideKey = 'goodme.reel.guide.v1' + (document.body.hasAttribute('data-brand') ? '.brand' : '.work');
const steps = [
    ['识别你最爱喝的饮品', '上传古茗年报里的「四季回忆」截图，识别每季最爱的饮品和杯数。\n或者可以点「随机试试」，再调整饮品和杯数。', '#openScan'],
    ['更换你喜欢的饮品', '点右下角的奶茶，换一杯你喜欢的饮品，也可以记下喝了几杯。', '.beverage'],
    ['放入你的四季回忆', '点照片选月份，再点顶部照片添加或替换。点「添加照片」一次最多可选 12 张。', '.rotor', '#addPhoto'],
    ['保存你的年度回忆', '点保存预览当前画面，点分享可选单张或四季拼图。', '#shareImage', '#saveImage']
];
let guideIndex = 0;
function paintGuide() {
    if (!guide.open)
        return;
    const [title, text, ...targets] = steps[guideIndex];
    $('guideTitle').textContent = title;
    $('guideCopy').textContent = text;
    $('guideCount').textContent = num(guideIndex);
    $('guideNext').textContent = guideIndex === 3 ? '开始制作' : '下一步';
    $('guideBack').hidden = !guideIndex;
    guide.style.setProperty('--guideInk', color[sr(month)]);
    guide.dataset.step = guideIndex;
    if (guideIndex === 3)
        both('.guideExamples img', im => { if (!im.getAttribute('src'))
            im.src = im.dataset.src; });
    const base = view.getBoundingClientRect(), zoom = base.width / 390;
    const layer = $('guideMask');
    layer.hidden = false;
    const bounds = layer.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(bounds.width * dpr), bh = Math.round(bounds.height * dpr);
    if (!bw || !bh)
        return;
    if (layer.width !== bw)
        layer.width = bw;
    if (layer.height !== bh)
        layer.height = bh;
    const c = layer.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, bw, bh);
    c.setTransform(bw / bounds.width, 0, 0, bh / bounds.height, -bounds.left * bw / bounds.width, -bounds.top * bh / bounds.height);
    c.fillStyle = 'rgba(17,24,25,.56)';
    c.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
    const holes = [];
    const shapes = targets.map(selector => {
        const r = one(selector).getBoundingClientRect(), w = r.width / zoom, h = r.height / zoom;
        const x = (r.left - base.left) / zoom + w / 2, y = (r.top - base.top) / zoom + h / 2;
        const p = new Path2D(), sx = r.left + r.width / 2, sy = r.top + r.height / 2;
        if (selector === '.rotor')
            p.arc(sx, sy, r.width / 2 + 3 * zoom, 0, TAU);
        else if (selector === '.beverage')
            p.ellipse(sx, sy, 66 * zoom, 96 * zoom, .17, 0, TAU);
        else
            roundedPath(p, r.left - 4 * zoom, r.top - 4 * zoom, r.width + 8 * zoom, r.height + 8 * zoom, 30 * zoom);
        holes.push(p);
        return { top: y - h / 2, bottom: y + h / 2 };
    });
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    for (const p of holes)
        c.fill(p);
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.lineWidth = 1.2 * zoom;
    for (const p of holes)
        c.stroke(p);
    const card = $('guideCard'), rect = shapes[0];
    const top = guideIndex === 3 ? rect.bottom + 24 : rect.top - card.offsetHeight - 24;
    card.style.top = Math.max(6, Math.min(top, height - card.offsetHeight - 6)) + 'px';
}
function startGuide(force = false) {
    if (!force && guideSeen)
        return;
    if (!ready || guide.open)
        return;
    stop();
    if (choosing)
        togglePicker(false);
    if (panel.open && !wide.matches)
        panel.close();
    guideIndex = 0;
    view.inert = true;
    guide.show();
    paintGuide();
    guide.focus({ preventScroll: true });
}
function endGuide() {
    guide.close();
    $('guideMask').hidden = true;
    view.inert = false;
    rememberGuide();
}
$('guideNext').onclick = () => { if (guideIndex === 3)
    return endGuide(); guideIndex++; paintGuide(); };
$('guideSkip').onclick = endGuide;
$('guideBack').onclick = () => { if (guideIndex)
    guideIndex--; paintGuide(); };
$('guideReplay').onclick = () => startGuide(true);
guide.onkeydown = e => {
    if (e.key === 'Escape')
        endGuide();
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && e.target === guide))
        $('guideNext').click();
    else if (e.key === 'ArrowLeft')
        $('guideBack').click();
    else
        return;
    e.preventDefault();
    e.stopPropagation();
};
if (window.ResizeObserver)
    new ResizeObserver(paintGuide).observe(view);
else
    window.addEventListener('resize', paintGuide);
const output = $('output');
let mediaFile, preparedMedia, objectURL, feedbackTimer, job, outputTrigger, mediaBusy = false;
const exportDpr = 2;
function feedback(message) { clearTimeout(feedbackTimer); $('feedback').textContent = message; feedbackTimer = setTimeout(() => $('feedback').textContent = '', 2500); }
function releaseURL() { preparedMedia = null; if (objectURL) {
    $('still').removeAttribute('src');
    URL.revokeObjectURL(objectURL);
    objectURL = null;
} }
function openOutput(title, tip = '', imageModes = false) {
    $('outTitle').textContent = title;
    $('outTip').textContent = tip;
    for (const id of ['meter', 'still', 'saveMedia', 'send', 'shareModes'])
        $(id).hidden = true;
    output.classList.toggle('image-modes', imageModes);
    output.classList.remove('can-export');
    if (!output.open) {
        outputTrigger = document.activeElement;
        styleSheetForSeason(output, sr(month));
        view.inert = true;
        $('guideReplay').disabled = true;
        output.show();
    }
}
async function exposeMedia(file, isImage, task, label) {
    releaseURL();
    mediaFile = file;
    if (isImage) {
        objectURL = URL.createObjectURL(file);
        $('still').src = objectURL;
        $('still').hidden = false;
    }
    $('meter').hidden = true;
    const kind = isImage ? 'image' : 'video', canSave = writableMedia(kind), canShare = isImage && canNativeShare();
    if (!mini() && isImage && objectURL) {
        preparedMedia = { browserDownload: true, name: label.includes('拼图') ? '古茗四季胶片-四季拼图.png' : '古茗四季胶片-单张.png' };
        $('saveMedia').textContent = '下载图片';
        $('saveMedia').hidden = false;
        output.classList.add('can-export');
        $('outTip').textContent = label;
        return;
    }
    if (!canSave && !canShare) {
        $('outTip').textContent = label + '。当前环境仅支持预览，不能保存或分享。';
        return;
    }
    $('outTip').textContent = label + ' · 正在准备文件…';
    try {
        const filePath = await mediaPath(file);
        if (task.cancelled || file !== mediaFile || !output.open)
            return;
        preparedMedia = { filePath, kind };
        $('saveMedia').hidden = !canSave;
        $('send').hidden = !canShare;
        output.classList.add('can-export');
        $('outTip').textContent = isImage ? label : '点击保存到相册。';
    }
    catch (e) {
        if (!task.cancelled && file === mediaFile && output.open)
            $('outTip').textContent = '文件准备失败，请重新生成后再试。';
    }
}
function settleAction(request, button, prepared, onSuccess, onError) {
    bridgeTimeout(request, 30000).then(result => {
        const message = onSuccess(result);
        if (prepared === preparedMedia)
            $('outTip').textContent = message;
    }).catch(e => { if (prepared === preparedMedia)
        $('outTip').textContent = onError(e && e.errCode); }).then(() => { mediaBusy = false; button.disabled = false; });
}
function hasGesture(e) { return e.isTrusted && (!navigator.userActivation || navigator.userActivation.isActive); }
function saveError(code) { return code === 20001 ? '未获得相册权限，请授权后重试。' : '未能保存，请确认相册权限和小红书版本后重试。'; }
$('saveMedia').addEventListener('click', function (e) {
    if (!hasGesture(e) || !output.open || !preparedMedia || mediaBusy)
        return;
    const item = preparedMedia, button = e.currentTarget;
    if (item.browserDownload && mediaFile) {
        const link = document.createElement('a'), url = URL.createObjectURL(mediaFile);
        link.href = url;
        link.download = item.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        $('outTip').textContent = '已发起下载';
        return;
    }
    const modern = apiFor(9560, 'saveMediaToPhotosAlbum'), legacy = item.kind === 'image' && apiFor(9420, 'saveImageToPhotosAlbum');
    if (!modern && !legacy)
        return;
    mediaBusy = true;
    button.disabled = true;
    try {
        // The only album writes are direct synchronous invocations from this trusted click.
        if (modern) {
            const request = window.xhs.miniTool.saveMediaToPhotosAlbum({ items: [{ type: item.kind, filePath: item.filePath }] });
            settleAction(request, button, item, result => {
                const saved = result && result.results && result.results[0];
                if (!saved || saved.errCode !== 0)
                    throw Object.assign(Error('相册未保存成功'), { errCode: saved && saved.errCode });
                return '已保存到相册';
            }, saveError);
        }
        else {
            const request = window.xhs.miniTool.saveImageToPhotosAlbum({ filePath: item.filePath });
            settleAction(request, button, item, result => {
                if (!result || result.errMsg !== 'saveImageToPhotosAlbum:ok')
                    throw Error('相册未保存成功');
                return '已保存到相册';
            }, saveError);
        }
    }
    catch (e) {
        mediaBusy = false;
        button.disabled = false;
        $('outTip').textContent = saveError(e && e.errCode);
    }
});
$('send').addEventListener('click', function (e) {
    if (!hasGesture(e) || !output.open || !preparedMedia || preparedMedia.kind !== 'image' || mediaBusy || !canNativeShare())
        return;
    const item = preparedMedia, button = e.currentTarget;
    const shareError = code => code === 15503 ? '已达今日分享次数上限，可先保存到相册。' : '分享未完成：请在全屏工具里重试，或先保存到相册。';
    mediaBusy = true;
    button.disabled = true;
    try {
        const request = window.xhs.miniTool.share({ type: 'image', image_resource: item.filePath });
        settleAction(request, button, item, () => '已打开分享面板', shareError);
    }
    catch (e) {
        mediaBusy = false;
        button.disabled = false;
        $('outTip').textContent = shareError(e && e.errCode);
    }
});
const sheetStage = $('sheetStage'), screenShade = $('screenShade');
const layerOrder = ['scan', 'menu', 'output', 'countSheet'];
function updateSheetShade() {
    const active = layerOrder.filter(id => $(id).open).pop();
    screenShade.hidden = !active;
    document.body.classList.toggle('sheet-open', !!active);
    for (const id of layerOrder)
        $(id).classList.toggle('active-sheet', id === active);
}
new MutationObserver(updateSheetShade).observe(sheetStage, { subtree: true, attributes: true, attributeFilter: ['open'] });
screenShade.addEventListener('click', () => { const active = layerOrder.filter(id => $(id).open).pop(); if (active)
    $(active).close(); });
document.addEventListener('keydown', e => { if (output.open && e.key === 'Escape') {
    e.preventDefault();
    output.close();
} });
output.addEventListener('close', () => { if (job)
    job.cancel(); releaseURL(); mediaFile = null; view.inert = false; $('guideReplay').disabled = false; if (outputTrigger)
    outputTrigger.focus({ preventScroll: true }); });
function progress(n) { $('bar').value = n; $('percent').textContent = Math.round(n) + '%'; }
const waitFrame = () => new Promise(resolve => setTimeout(resolve, 0));
function rgbMix(a, b, t) { const nums = h => h.replace('#', '').match(/.{2}/g).map(v => parseInt(v, 16)); const A = nums(a), B = nums(b); return 'rgb(' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t))).join(',') + ')'; }
function fitPhoto(c, im, w, h) { const scale = Math.max(w / im.width, h / im.height), iw = im.width * scale, ih = im.height * scale; c.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih); }
// Render the actual photo/cup/caption state to Canvas 2D without serializing DOM into an SVG image.
function snapshot(index, tile = false, detail = false, video = false) {
    const s = sr(index), h = tile ? 520 : video ? Math.round(height) : 650, w = 390, t = tile ? 0 : detail ? 0 : .4;
    const out = canvas(w * exportDpr, h * exportDpr), c = out.getContext('2d');
    c.scale(exportDpr, exportDpr);
    const ink = color[s], cream = '#fff4df', dark = '#303238';
    box(c, 0, 0, w, h, ['#e7ebbb', '#cce9c8', '#eacd97', '#c9dcee'][s]);
    const bg = paintedSeasons[s];
    if (bg)
        fitPhoto(c, bg, w, h);
    c.globalAlpha = .23;
    const wash = c.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, ['#c4e35a', '#96d9b2', '#ffbc8e', '#c6d9f8'][s]);
    wash.addColorStop(1, ['#ffacc7', '#68baf4', '#ffce90', '#bcbbed'][s]);
    box(c, 0, 0, w, h, wash);
    c.globalAlpha = 1;
    grain(c, 0, 0, w, h, .055);
    if (detail)
        box(c, 0, 0, w, h, 'rgba(55,39,27,.43)');
    if (!tile) {
        txt(c, 'goodme', 21, 25, '700 24px Good,Arial,sans-serif', detail ? cream : dark, 'left');
        if (detail)
            txt(c, 'to be goodme', 369, 25, '600 15px Good,Arial,sans-serif', cream, 'right');
    }
    txt(c, eng[s], 195, tile ? 39 : 93, (tile ? '55' : '59') + 'px ' + (s === 3 ? 'JasonWinter,' : '') + 'Mynerve,Reel,cursive', detail ? cream : ink);
    if (!tile && !detail) {
        txt(c, '我和古茗的四季', 195, 133, '13px system-ui,sans-serif', dark);
        box(c, 114, 133, 24, 1, dark);
        box(c, 252, 133, 24, 1, dark);
    }
    const oldRim = rimIndex, oldAngle = angle;
    if (oldRim !== index) {
        drawRim(index);
        drawLabel();
    }
    const d = tile ? 350 : 350 + 16 * t, rx = (w - d) / 2, ry = tile ? 78 : 165;
    c.save();
    if (detail)
        c.globalAlpha = .44;
    c.translate(w / 2, ry + d / 2);
    c.rotate((oldAngle - (wrap(index - month + 6) - 6) * 30) * Math.PI / 180);
    c.drawImage(film, -d / 2, -d / 2, d, d);
    c.restore();
    c.save();
    if (detail)
        c.globalAlpha = .44;
    c.drawImage($('paperLabel'), rx, ry, d, d);
    c.restore();
    if (oldRim !== index) {
        drawRim(oldRim);
        drawLabel();
    }
    if (detail) {
        const x = 31, y = 123;
        c.save();
        c.fillStyle = '#d5c7af';
        roundedPath(c, x - 12, y + 14, 334, 366, 12);
        c.fill();
        c.restore();
        c.save();
        c.fillStyle = cream;
        roundedPath(c, x, y, 328, 386, 12);
        c.fill();
        c.beginPath();
        roundedPath(c, x + 10, y + 10, 308, 308, 7);
        c.clip();
        photo(c, index, x + 10, y + 10, 308, 308);
        c.restore();
        txt(c, num(index), x + 17, y + 350, '600 20px Good,Arial,sans-serif', dark, 'left');
        txt(c, drinkIntro(s) + (counts[s] ? ' ' + counts[s] + ' 杯' : ''), x + 304, y + 340, '12px system-ui,sans-serif', dark, 'right');
        txt(c, drinkName(s), x + 304, y + 361, 'bold 16px system-ui,sans-serif', ink, 'right', 220);
        txt(c, drinkName(s) + (counts[s] ? '  ·  ' + counts[s] + ' 杯' : ''), 195, h - 85, '600 17px system-ui,sans-serif', cream);
        txt(c, '2026   /   ' + zh[s] + '天   ·   to be goodme', 195, h - 61, '13px Good,system-ui,sans-serif', cream);
    }
    else {
        const y = tile ? 463 : h - 115;
        txt(c, drinkIntro(s) + (counts[s] ? ' ' + counts[s] + ' 杯' : ''), 25, y, '14px system-ui,sans-serif', dark, 'left', 225);
        txt(c, drinkName(s), 25, y + 30, '28px JasonDrinks,system-ui,sans-serif', ink, 'left', 229);
        c.save();
        c.beginPath();
        c.strokeStyle = ink;
        c.lineWidth = 1.3;
        c.moveTo(25, y + 49);
        c.quadraticCurveTo(89, y + 54, 154, y + 47);
        c.stroke();
        c.restore();
    }
    const cup = cupImages[types[s]];
    if (cup && cup.naturalWidth) {
        c.save();
        c.translate(detail ? 293 : 313, detail ? 349 : tile ? 420 : h - 168);
        c.rotate(.17);
        c.scale(detail ? .73 : .84, detail ? .73 : .84);
        c.translate(-68, -97);
        sticker(c, cup, 137, 194);
        c.restore();
    }
    return out;
}
async function preflight(indices) {
    for (const s of new Set(indices)) {
        await Promise.all([loadSeason(s), waitImage(activateCup(types[s]))]);
        await waitFrame();
    }
}
function encodePNG(c) { return new Promise((resolve, reject) => { if (!c.toBlob) {
    reject(Error('当前设备不支持图片编码'));
    return;
} c.toBlob(blob => { if (blob)
    resolve(blob);
else
    reject(Error('图片编码失败')); }, 'image/png'); }); }
async function prepareImages(mode) {
    if (!ready)
        return;
    const collage = mode === 'collage', selected = month, wasOpen = opened;
    stop();
    finishInput();
    if (choosing)
        togglePicker(false);
    if (job)
        job.cancel();
    const task = { cancelled: false, cancel() { this.cancelled = true; } };
    job = task;
    releaseURL();
    mediaFile = null;
    openOutput('保存与分享', collage ? '正在拼合四季…' : '正在生成当前画面…', true);
    $('shareModes').hidden = false;
    $('singleMode').setAttribute('aria-pressed', !collage);
    $('collageMode').setAttribute('aria-pressed', collage);
    $('meter').hidden = false;
    progress(0);
    try {
        let out;
        if (collage) {
            out = canvas(780 * exportDpr, 1040 * exportDpr);
            const c = out.getContext('2d');
            for (let s = 0; s < 4; s++) {
                await preflight([s]);
                if (task.cancelled)
                    return;
                const tile = snapshot(s * 3, true);
                c.drawImage(tile, (s % 2) * tile.width, Math.floor(s / 2) * tile.height);
                tile.width = tile.height = 1;
                progress((s + 1) * 24);
                await waitFrame();
            }
        }
        else {
            await preflight([sr(selected)]);
            if (task.cancelled)
                return;
            out = snapshot(selected, false, wasOpen);
        }
        const file = await encodePNG(out);
        out.width = out.height = 1;
        if (task.cancelled)
            return;
        $('still').alt = collage ? '四季拼图预览' : '当前画面预览';
        await exposeMedia(file, true, task, collage ? '四季拼图 · 3:4' : '当前画面 · 单张');
    }
    catch (e) {
        if (!task.cancelled) {
            console.error(e);
            $('meter').hidden = true;
            $('outTip').textContent = '未能生成图片，请重试。';
        }
    }
    finally {
        if (job === task)
            job = null;
    }
}
$('singleMode').addEventListener('click', () => prepareImages('single'));
$('collageMode').addEventListener('click', () => prepareImages('collage'));
$('shareImage').addEventListener('click', () => prepareImages('collage'));
$('saveImage').addEventListener('click', () => prepareImages('single'));
async function startApp() {
    const cap = readVersion().then(() => Promise.all([readHostWindow(), restoreGuide()]));
    try {
        await waitFrame();
        await init();
        $('phone').setAttribute('aria-busy', 'false');
        await cap;
        startGuide();
    }
    catch (e) {
        console.error(e);
        $('startState').textContent = '胶片未能加载。请退出小工具后重新打开。';
    }
}
startApp();
