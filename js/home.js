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
    select('#topics', index);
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

// Curated LTS entry points. Folder names end in a slash.
// Native build examples for the LTS branches.
const buildHosts = {
    x86: {
        arch: 'x86_64', target: 'x86_64', image: 'bzImage', kvm: 'm',
        options: '-e HIGH_RES_TIMERS -m KVM -m KVM_INTEL -m KVM_AMD',
        check: ['HIGH_RES_TIMERS=y', 'KVM_INTEL=m', 'KVM_AMD=m'],
        load: [
            'case "$(awk \'/^vendor_id/ {print $3; exit}\' /proc/cpuinfo)" in',
            '  GenuineIntel) sudo modprobe kvm-intel ;;',
            '  AuthenticAMD) sudo modprobe kvm-amd ;;',
            'esac'
        ]
    },
    arm64: {
        arch: 'arm64', target: 'aarch64', image: 'Image', kvm: 'y',
        options: '-e KVM', check: [], load: []
    },
    riscv: {
        arch: 'riscv', target: 'riscv64', image: 'Image', kvm: 'm',
        options: '-e MMU -m KVM', check: ['MMU=y', 'RISCV_SBI=y'],
        load: ['sudo modprobe kvm']
    }
};
function showBuild(host) {
    const guide = $('#build-guide');
    const spec = buildHosts[host];
    const make = 'make ARCH=' + spec.arch;
    const binary = './qemu-system-' + spec.target;
    const options = ['MODULES=y', 'NET=y', 'INET=y', 'VIRTUALIZATION=y',
        'KVM=' + spec.kvm, ...spec.check, 'INFINIBAND=m', 'INFINIBAND_ADDR_TRANS=y'];
    guide.querySelectorAll('[data-host]').forEach(el => el.hidden = el.dataset.host !== host);
    guide.querySelectorAll('.build-choices a').forEach(a => {
        if (a.hash === '#build-' + host) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
    });
    $('.build-config').replaceChildren(...options.map(option => {
        const item = document.createElement('code');
        item.textContent = 'CONFIG_' + option;
        return item;
    }));
    $('#build-options').textContent = [
        'scripts/config -e MODULES -e VIRTUALIZATION -e NET -e INET \\',
        '  ' + spec.options + ' \\',
        '  -m INFINIBAND -e INFINIBAND_ADDR_TRANS \\',
        '  --set-str LOCALVERSION "-gvm-lts"',
        make + ' olddefconfig',
        "grep -E '^CONFIG_(" + options.map(x => x.split('=')[0]).join('|') + ")=' .config"
    ].join('\n');
    $('#build-kernel').textContent = [
        make + ' -j4 ' + spec.image + ' modules' + (host === 'x86' ? '' : ' dtbs'),
        'ls arch/' + host + '/boot/' + spec.image + ' arch/' + host + '/kvm/kvm-gvm.ko',
        'sudo ' + make + ' modules_install'
    ].join('\n');
    $('#build-install').textContent = 'sudo ' + make + ' install';
    $('#build-check').textContent = ['uname -r', ...spec.load, 'sudo modprobe kvm-gvm',
        'ls -l /dev/kvm', 'test -r /dev/kvm && test -w /dev/kvm && echo "KVM OK"'].join('\n');
    $('#build-qemu').textContent = [
        'cd GVM-qemu', 'mkdir -p build && cd build',
        '../configure --target-list=' + spec.target + '-softmmu \\',
        '  --enable-kvm --enable-rdma --enable-gvm',
        'ninja -j4', binary + ' -accel help', binary + ' -help | grep -- -gvm-transport'
    ].join('\n');
}
function routeBuild() {
    const host = location.hash.slice('#build-'.length);
    if (!location.hash.startsWith('#build-') || !Object.hasOwn(buildHosts, host)) return;
    showBuild(host);
    $('#build-guide').open = true;
    $('#build-guide').scrollIntoView({block: 'start'});
}
showBuild('x86');
window.addEventListener('hashchange', routeBuild);
window.addEventListener('load', routeBuild);

const sources = [
    [
        ['virt/kvm/gvm/', 'Shared KVM code', 'KVM 公共代码', [
            ['core.c', 'Connect KVM to the GiantVM module', 'KVM 与 GiantVM 模块的接口'],
            ['module.c', 'Register the module and manage VM lifetime', '模块注册与虚拟机生命周期'],
            ['dsm/', 'Distributed shared memory', '分布式共享内存', [
                ['dsm.c', 'Coordinate guest memory access', '协调虚拟机内存访问'],
                ['ivy.c', 'Maintain page coherence', '维护页面一致性'],
                ['memslot.c', 'Manage guest memory regions', '管理虚拟机内存区域'],
                ['dma.c', 'Pin guest pages and copy DMA buffers one page at a time', '固定客户机内存页，逐页拷贝 DMA 缓冲区']
            ]],
            ['transport/', 'Interrupt routing and data transfer', '中断路由与数据传输', [
                ['irq.c', 'Queue and deliver interrupts between instances', '实例间中断排队与投递'],
                ['channel.c', 'Manage communication channels', '通信通道管理'],
                ['channel-rdma.c', 'Transfer control messages over RDMA', '通过 RDMA 传输控制消息'],
                ['dsm-network.c', 'Connect DSM to TCP and RDMA', '为 DSM 提供统一的 TCP 和 RDMA 接口'],
                ['ktcp.c', 'TCP transport for DSM', 'DSM 的 TCP 传输'],
                ['krdma.c', 'RDMA transport for DSM', 'DSM 的 RDMA 传输']
            ]],
            ['device/', 'Device notifications and shared sessions', '设备通知与共享会话', [
                ['gvm-ioeventfd.c', 'Forward device notifications across hosts', '跨主机转发设备通知'],
                ['gvm-shm.c', 'Pair two instances on one machine', '配对同一台机器上的两个实例']
            ]]
        ]],
        ['arch/x86/kvm/gvm/', 'x86 · APIC and TSC', 'x86 · APIC 与 TSC', [
            ['apic.c', 'Route APIC interrupts', 'APIC 中断路由'],
            ['tsc.c', 'Adjust the virtual time stamp counter', '调整虚拟时间戳计数器'],
            ['hooks.c', 'Connect x86 KVM to GiantVM', 'x86 KVM 接入点']
        ]],
        ['arch/arm64/kvm/gvm/', 'Arm · GIC and KVM integration', 'Arm · GIC 与 KVM 接入', [
            ['gic.c', 'Route GIC interrupts', 'GIC 中断路由'],
            ['hooks.c', 'Connect Arm KVM to GiantVM', 'Arm KVM 接入点']
        ]],
        ['arch/riscv/kvm/', 'RISC-V · Guest execution', 'RISC-V · 客户机执行', [
            ['guest-access.c', 'Read guest memory, fetch instructions and handle G-stage faults', '读取客户机内存、取指并处理二阶段缺页'],
            ['gvm/', 'Hart startup and interrupts', '硬件线程启动与中断', [
                ['arch.c', 'Route requests to the host running each hart', '将请求送到目标硬件线程所在的主机'],
                ['hooks.c', 'Start harts, deliver interrupts and flush remote TLBs', '启动硬件线程、投递中断并刷新远端 TLB'],
                ['irq-message.h', 'Define interrupt requests and replies', '定义中断请求与应答格式']
            ]]
        ]]
    ],
    [
        ['gvm/', 'Shared QEMU code', 'QEMU 公共代码', [
            ['core.c', 'Check KVM capabilities and start DSM', '检测 KVM 能力并启动 DSM'],
            ['cpu.c', 'Manage virtual CPUs', '管理虚拟 CPU'],
            ['topology.c', 'Assign vCPUs and configure NUMA', '分配虚拟 CPU 并配置 NUMA'],
            ['gvm-irq.c', 'Set up kernel interrupt channels', '建立内核中断通道'],
            ['router.c', 'Dispatch messages between instances', '分发实例间消息'],
            ['transport/', 'RPC over TCP, RDMA or shared memory', 'TCP、RDMA 与共享内存 RPC', [
                ['rpc.c', 'Match requests and replies', '匹配请求与响应'],
                ['tcp.c', 'Send and receive framed messages', '收发消息帧'],
                ['rdma.c', 'Manage RDMA queues and buffers', '管理 RDMA 队列与缓冲区'],
                ['shm.c', 'Share guest RAM and message queues without DSM', '同机共享虚拟机内存和消息队列，绕过 DSM']
            ]],
            ['device/', 'PCI device aggregation and DMA', 'PCI 设备聚合与 DMA', [
                ['pci.c', 'Discover devices and expose them to the guest', '发现设备并呈现给虚拟机'],
                ['rpc.c', 'Exchange PCI requests between hosts', '跨主机交换 PCI 请求'],
                ['io.c', 'Forward PIO and MMIO', '转发 PIO 与 MMIO'],
                ['dma.c', 'Map guest buffers for DMA', '映射 DMA 缓冲区']
            ]],
            ['clock/', 'Clock synchronization', '分布式时钟同步', [
                ['sync.c', 'Synchronize clocks across hosts', '跨主机时钟同步'],
                ['fit.h', 'Estimate clock offset and drift', '估计时钟偏移和漂移'],
                ['counter.c', 'Adjust virtual counter offsets on Arm and RISC-V', '调整 Arm 和 RISC-V 的虚拟计数器偏移']
            ]],
            ['control/', 'VM lifecycle', '虚拟机生命周期', [
                ['lifecycle.c', 'Coordinate reset and shutdown', '协调重置和关机']
            ]]
        ]],
        ['system/runstate.c', 'Forward host shutdown signals from the main loop', '在主循环中转发主机发来的关机信号'],
        ['target/i386/gvm/', 'x86 · Clock and compatibility', 'x86 · 时钟与兼容路径', [
            ['gvm-tsc.c', 'Calibrate the virtual TSC', '校准虚拟 TSC'],
            ['legacy.c', 'Support older KVM interrupt and clock paths', '兼容旧版 KVM 的中断与时钟路径']
        ]],
        ['target/arm/gvm/', 'Arm · Virtual timer', 'Arm · 虚拟计时器', [
            ['timer.c', 'Adjust the Arm virtual counter', '调整 Arm 虚拟计数器']
        ]],
        ['target/riscv/gvm/', 'RISC-V · Virtual timer', 'RISC-V · 虚拟计时器', [
            ['timer.c', 'Read the time counter and apply the guest offset', '读取时间计数器并设置虚拟机时钟偏移']
        ]]
    ]
];

function sourceRows(nodes, repo, prefix = '') {
    return nodes.map(([name, en, cn, children]) => {
        const path = prefix + name;
        const url = repo + (children ? '/tree/LTS/' : '/blob/LTS/') + path;
        const row = '<span class="filename">' + name + '</span><span class="purpose" data-zh="' + cn + '">' + en + '</span>';
        if (!children) return '<a class="file-row" href="' + url + '">' + row + '</a>';
        const open = path === 'gvm/' || path === 'virt/kvm/gvm/';
        return '<div class="folder"><details' + (open ? ' open' : '') +
            '><summary class="file-row">' + row + '</summary><div class="children">' +
            sourceRows(children, repo, path) + '</div></details>' +
            '<a class="folder-link" aria-label="GitHub ' + path + '" href="' + url + '">↗</a></div>';
    }).join('');
}

sources.forEach((nodes, i) => {
    const repo = 'https://github.com/GiantVM/' + buttons('#repos')[i].textContent;
    const panel = document.createElement('div');
    panel.innerHTML = sourceRows(nodes, repo);
    panel.hidden = i !== 0;
    $('#file-tree').append(panel);
    panel.querySelectorAll('[data-zh]').forEach(el => {
        el.dataset.en = el.textContent;
        labels.push(el);
        if (zh()) el.textContent = el.dataset.zh;
    });
    buttons('#repos')[i].onclick = () => {
        select('#repos', i);
        [...$('#file-tree').children].forEach(child => child.hidden = child !== panel);
        $('#repository').href = repo + '/tree/LTS';
    };
});
