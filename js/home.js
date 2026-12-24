const $ = selector => document.querySelector(selector);
const buttons = selector => [...document.querySelectorAll(selector + ' button')];
const labels = [...document.querySelectorAll('[data-zh]')];
labels.forEach(el => el.dataset.en = el.textContent);

function select(group, index) {
    buttons(group).forEach((button, i) => button.setAttribute('aria-pressed', i === index));
}

function draw(count) {
    const positions = {
        2: [[164,304],[436,304]],
        3: [[113,273],[300,331],[487,273]],
        4: [[78,266],[226,331],[374,331],[522,266]]
    }[count];
    select('#counts', count - 2);
    $('#links').innerHTML = positions.map(([x,y]) => {
        const path = 'M' + x + ' ' + y + 'v-39L300 142';
        return '<path d="' + path + '" stroke="#92b3fb" stroke-width="2" fill="none"/>' +
               '<path class="flow" d="' + path + '" stroke="#1550ef" stroke-width="3" fill="none"/>';
    }).join('');
    $('#machines').innerHTML = positions.map(([x,y], i) =>
        '<g transform="translate(' + x + ' ' + y + ')"><use href="#host"/>' +
        '<text class="node" text-anchor="middle" y="111">HOST 0' + (i + 1) + '</text></g>'
    ).join('');
    $('output').textContent = '→ 1 VM';
    $('#diagram').setAttribute('aria-label', document.documentElement.lang === 'zh' ?
        count + ' 台物理主机组成一台虚拟机' : count + ' physical hosts running one VM');
}

buttons('#counts').forEach(button => button.onclick = () => draw(Number(button.textContent)));
buttons('#topics').forEach((button, i) => button.onclick = () => {
    select('#topics', i);
    [...$('#descriptions').children].forEach((el, j) => el.hidden = j !== i);
});

function language(lang) {
    document.documentElement.lang = lang;
    labels.forEach(el => el.textContent = el.dataset[lang]);
    $('#lang').textContent = lang === 'zh' ? 'EN' : '中文';
    draw(Number($('#counts [aria-pressed=true]').textContent));
}
$('#lang').onclick = () => {
    language(document.documentElement.lang === 'zh' ? 'en' : 'zh');
    localStorage.setItem('giantvm-lang', document.documentElement.lang);
};
language(localStorage.getItem('giantvm-lang') === 'zh' ? 'zh' : 'en');
function menu(open) {
    $('#nav').classList.toggle('open', open);
    $('#menu').setAttribute('aria-expanded', open);
    $('#menu').textContent = open ? '×' : '☰';
}
$('#menu').onclick = () => menu(!$('#nav').classList.contains('open'));
$('#nav').onclick = () => menu(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });

const demo = $('#demo');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const titles = [
    ['Inter-processor interrupt', '跨主机处理器间中断'],
    ['Remote page read', '跨主机读内存页'],
    ['PCI device discovery', 'PCI 设备发现']
];
let topic = 0;
let paused = reduced.matches;
const zh = () => document.documentElement.lang === 'zh';

function motionControls() {
    $('#motion').textContent = paused ? (zh() ? '播放' : 'Play') : (zh() ? '暂停' : 'Pause');
    $('#scene-title').textContent = titles[topic][zh() ? 1 : 0];
}

function pulse(start, end) {
    return `<animate attributeName="opacity" values="0;0;1;1;0;0"
        keyTimes="0;${start};${start + .04};${end};${end + .05};1" dur="5s" repeatCount="indefinite"/>`;
}

function packet(x, y, dx, dy, start, end, body) {
    return `<g transform="translate(${x} ${y})"><g opacity="0">
      ${pulse(start, end)}
      <animateTransform attributeName="transform" type="translate" dur="5s"
        values="0 0;0 0;${dx} ${dy};${dx} ${dy}" keyTimes="0;${start};${end};1" repeatCount="indefinite"/>
      ${body}</g></g>`;
}

function host(x, name, content) {
    return `<g transform="translate(${x} 0)"><rect class="box" x="-78" y="17" width="156" height="146" rx="10"/>
      <text class="host-name" y="40">${name}</text>${content}</g>`;
}

function cpu(id, active) {
    const pins = [-18,-6,6,18].map(x => `<path d="M${x} -34v9 M${x} 25v9 M-34 ${x}h9 M25 ${x}h9"/>`).join('');
    return `<g transform="translate(0 88)"><g stroke="#6386d8" stroke-width="3">${pins}</g>
        <rect x="-26" y="-26" width="52" height="52" rx="7" fill="#e1ebff" stroke="#6188ef"/>
        <rect x="-20" y="-20" width="40" height="40" rx="4" fill="#b5caff"/>
        <rect x="-20" y="-20" width="40" height="40" rx="4" class="accent" opacity="0">${active}</rect></g>
        <text y="145">vCPU ${id}</text>`;
}

function pages(source) {
    const grid = Array.from({length:12}, (_, i) => `<rect x="${i%4*27-52}" y="${53+Math.floor(i/4)*24}" width="23" height="20" rx="3" fill="#dbe6ff"/>`).join('');
    return grid + `<rect x="-25" y="77" width="23" height="20" rx="3" class="accent" opacity="${source ? 1 : 0}">${source ? '' : pulse(.7,.94)}</rect>
        <text y="145">${source ? 'Page A' : 'Read A'}</text>`;
}

function devices() {
    const disk = '<g stroke="#2254d2" fill="#dce8ff"><path d="M-18 -9v18a18 6 0 0 0 36 0V-9"/><ellipse cy="-9" rx="18" ry="6"/><path d="M-18 0a18 6 0 0 0 36 0" fill="none"/></g>';
    const nic = '<g stroke="#2254d2" fill="#dce8ff"><rect x="-21" y="-14" width="42" height="28" rx="4"/><path fill="#426de0" d="M-12-7h24V4H6v4H-6V4h-6Z"/></g>';
    const endpoint = (x,id,icon,name,start) => `<g transform="translate(${x} 0)">
      <path class="rail" d="M0 60V119"/>
      <rect class="box" x="-79" y="111" width="158" height="58" rx="8"/>
      <g transform="translate(-44 140)">${icon}</g><text x="21" y="145" class="host-name">HOST 0${id}</text>
      <g opacity=".3">${pulse(start+.24,.94)}<rect class="accent" x="-62" y="36" width="124" height="32" rx="6"/>
      <text fill="white" y="57">${name}</text></g>
      ${packet(0,112,0,-44,start,start+.24,'<circle r="5" class="accent"/>')}</g>`;
    return '<rect x="27" y="5" width="386" height="74" rx="10" fill="#edf3ff" stroke="#a9c1fa"/><text x="220" y="25" class="host-name">LINUX GUEST</text>' +
        endpoint(118,1,disk,'virtio-blk',.07) + endpoint(322,2,nic,'virtio-net',.46);
}

function showDemo(index) {
    topic = index;
    const dot = '<circle r="11" fill="#245bff" opacity=".15"/><circle r="5" class="accent"/>';
    const rail = '<path class="rail" d="M125 88H315"/>';
    if (index === 0) {
        demo.innerHTML = rail + host(92,'HOST 01',cpu(0,pulse(.03,.38))) +
            host(348,'HOST 02',cpu(1,pulse(.65,.91))) +
            '<text x="220" y="71" class="accent">IPI →</text>' +
            packet(126,88,188,0,.18,.65,dot);
    } else if (index === 1) {
        demo.innerHTML = rail + host(92,'HOST 01',pages(true)) + host(348,'HOST 02',pages(false)) +
            '<text x="220" y="68" class="accent">← GET</text><text x="220" y="119" class="accent">DATA →</text>' +
            packet(296,87,-150,0,.03,.29,dot) +
            packet(78,87,256,0,.34,.70,'<rect x="-11" y="-10" width="23" height="20" rx="3" fill="#2058f6" stroke="white"/>');
    } else {
        demo.innerHTML = devices();
    }
    demo.setCurrentTime(paused ? 3.96 : 0);
    if (paused) demo.pauseAnimations();
    else demo.unpauseAnimations();
    motionControls();
}

$('#motion').onclick = () => {
    paused = !paused;
    if (paused) demo.pauseAnimations();
    else demo.unpauseAnimations();
    motionControls();
};
$('#replay').onclick = () => {
    paused = false;
    showDemo(topic);
};
$('#lang').addEventListener('click', motionControls);
buttons('#topics').forEach((button, i) => button.addEventListener('click', () => showDemo(i)));
showDemo(0);
