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
