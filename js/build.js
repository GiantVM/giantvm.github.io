(() => {
const $ = selector => document.querySelector(selector);
if ($('#quick-link')) {
    const labels = document.querySelectorAll('[data-zh]');
    labels.forEach(el => el.dataset.en = el.textContent);
    function translate(lang) {
        document.documentElement.lang = lang;
        labels.forEach(el => el.textContent = el.dataset[lang]);
        $('#lang').textContent = lang === 'zh' ? 'EN' : '中文';
    }
    $('#lang').onclick = () => {
        const lang = document.documentElement.lang === 'zh' ? 'en' : 'zh';
        translate(lang);
        localStorage.setItem('giantvm-lang', lang);
    };
    translate(localStorage.getItem('giantvm-lang') === 'zh' ? 'zh' : 'en');
}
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
    function fillConfig(id, values) {
        $(id).replaceChildren(...values.map(option => {
            const item = document.createElement('code');
            item.textContent = 'CONFIG_' + option;
            return item;
        }));
    }
    fillConfig('#base-config', options.filter(x => !/^(KVM_INTEL|KVM_AMD|INFINIBAND)/.test(x)));
    fillConfig('#rdma-config', options.filter(x => x.startsWith('INFINIBAND')));
    const kernel = make + ' -j4 ' + spec.image + ' modules' + (host === 'x86' ? '' : ' dtbs');
    const qemu = [
        'cd GVM-qemu', 'mkdir -p build && cd build',
        '../configure --target-list=' + spec.target + '-softmmu \\',
        '  --enable-kvm --enable-rdma --enable-gvm',
        'ninja -j4'
    ];
    if ($('#full-guide')) {
        $('#full-guide').hash = 'build-' + host;
        $('#build-kernel').textContent = ['cd GVM-kernel', make + ' olddefconfig', kernel, 'cd ..'].join('\n');
        $('#build-qemu').textContent = qemu.join('\n');
        return;
    }
    $('#quick-link').hash = 'build-' + host;
    $('#build-options').textContent = [
        'scripts/config -e MODULES -e VIRTUALIZATION -e NET -e INET \\',
        '  ' + spec.options + ' \\',
        '  -m INFINIBAND -e INFINIBAND_ADDR_TRANS \\',
        '  --set-str LOCALVERSION "-gvm-lts"',
        make + ' olddefconfig',
        "grep -E '^CONFIG_(" + options.map(x => x.split('=')[0]).join('|') + ")=' .config"
    ].join('\n');
    $('#build-kernel').textContent = [
        kernel,
        'ls arch/' + host + '/boot/' + spec.image + ' arch/' + host + '/kvm/kvm-gvm.ko',
        'sudo ' + make + ' modules_install'
    ].join('\n');
    $('#build-install').textContent = 'sudo ' + make + ' install';
    $('#build-check').textContent = ['uname -r', ...spec.load, 'sudo modprobe kvm-gvm',
        'ls -l /dev/kvm', 'test -r /dev/kvm && test -w /dev/kvm && echo "KVM OK"'].join('\n');
    $('#build-qemu').textContent = [...qemu, binary + ' -accel help',
        binary + ' -help | grep -- -gvm-transport'].join('\n');
}
function routeBuild() {
    const host = location.hash.slice('#build-'.length);
    if (!location.hash.startsWith('#build-') || !Object.hasOwn(buildHosts, host)) return;
    showBuild(host);
    if ($('#full-guide')) {
        $('#build-guide').open = true;
        $('#build-guide').scrollIntoView({block: 'start'});
    }
}
showBuild('x86');
window.addEventListener('hashchange', routeBuild);
window.addEventListener('load', routeBuild);
})();
