(() => {
const $ = selector => document.querySelector(selector);
const detailed = !!$('#guest-details');
if ($('#quick-link') || detailed) {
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
        options: '-e HIGH_RES_TIMERS -m KVM',
        check: ['HIGH_RES_TIMERS=y'],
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
    if (guest) {
        $('#guest-arch').value = host;
        showGuest();
        if (detailed) return;
    } else {
        $('#guest-link').hash = 'guest-' + host + '-ubuntu';
    }
    const make = 'make ARCH=' + spec.arch;
    const binary = './qemu-system-' + spec.target;
    const vendor = $('input[name="vendor"]:checked').value;
    const rdma = $('#config-rdma').checked;
    const options = ['MODULES=y', 'NET=y', 'INET=y', 'VIRTUALIZATION=y',
        'KVM=' + spec.kvm, ...spec.check];
    if (host === 'x86') options.push('KVM_' + vendor + '=m');
    if (rdma) options.push('INFINIBAND=m', 'INFINIBAND_ADDR_TRANS=y');
    guide.querySelectorAll('[data-host]').forEach(el => el.hidden = el.dataset.host !== host);
    guide.querySelectorAll('.build-choices a').forEach(a => {
        if (a.hash === '#build-' + host) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
    });
    $('#config-text').textContent = options.map(x => 'CONFIG_' + x).join('\n');
    const link = $('#full-guide') || $('#quick-link');
    link.search = new URLSearchParams({vendor, rdma: rdma ? '1' : '0'});
    link.hash = 'build-' + host;
    const kernel = make + ' -j4 ' + spec.image + ' modules' + (host === 'x86' ? '' : ' dtbs');
    const qemu = [
        'cd GVM-qemu', 'mkdir -p build && cd build',
        '../configure --target-list=' + spec.target + '-softmmu \\',
        '  --enable-kvm --enable-rdma --enable-gvm',
        'ninja -j4'
    ];
    if ($('#full-guide')) {
        $('#build-kernel').textContent = ['cd GVM-kernel', make + ' olddefconfig', kernel, 'cd ..'].join('\n');
        $('#build-qemu').textContent = qemu.join('\n');
        return;
    }
    $('#build-options').textContent = [
        'scripts/config -e MODULES -e VIRTUALIZATION -e NET -e INET \\',
        '  ' + spec.options + (host === 'x86' ? ' -m KVM_' + vendor : '') + ' \\',
        ...(rdma ? ['  -m INFINIBAND -e INFINIBAND_ADDR_TRANS \\'] : []),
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
const guest = $('#guest-guide');
function showGuest() {
    const host = $('#guest-arch').value;
    const picker = $('#guest-os');
    const x86 = host === 'x86', rv = host === 'riscv';
    picker.querySelector('[value="multikernel"]').disabled = !x86;
    if (!x86 && picker.value === 'multikernel') picker.value = 'ubuntu';
    const os = picker.value;
    const arch = buildHosts[host].target;
    const deb = {x86: 'amd64', arm64: 'arm64', riscv: 'riscv64'}[host];
    const tr = (en, cn) => document.documentElement.lang === 'zh' ? cn : en;
    const releases = {
        ubuntu: ['ubuntu.svg', 'Ubuntu Server 24.04 LTS', 'https://cloud-images.ubuntu.com/releases/noble/release/',
            'ubuntu-24.04-server-cloudimg-' + deb + '.img'],
        debian: ['debian.svg', 'Debian 13', 'https://cloud.debian.org/images/cloud/trixie/latest/',
            'debian-13-generic-' + deb + '.qcow2'],
        fedora: ['fed.svg', 'Fedora Cloud 44', 'https://dl.fedoraproject.org/pub/' +
            (rv ? 'alt/risc-v/release/' : 'fedora/linux/releases/') + '44/Cloud/' + arch + '/images/',
            'Fedora-Cloud-Base-Generic-44*.' + arch + '.qcow2'],
        centos: ['centos.png', 'CentOS Stream ' + (rv ? '10' : '9'), rv ?
            'https://sigs.centos.org/altimages/riscv-images/' : 'https://cloud.centos.org/centos/9-stream/' + arch + '/images/',
            rv ? 'CentOS-Stream-Image-Server-Generic.riscv64-10-*.qcow2' : 'CentOS-Stream-GenericCloud*' + arch + '*.qcow2'],
        openeuler: ['oe.ico', 'openEuler 24.03 LTS SP3', 'https://repo.openeuler.org/openEuler-24.03-LTS-SP3/virtual_machine_img/' + arch + '/',
            'openEuler-24.03-LTS-SP3-' + arch + '.qcow2.xz'],
        rhel: ['rh.ico', 'RHEL ' + (rv ? '10.3 Developer Preview' : '9.8'),
            'https://developers.redhat.com/products/rhel/download' + (rv ? '#riscvdownload' : ''),
            rv ? 'rhel-10.3-riscv64-dev-preview.img.xz' : 'rhel-9.8-' + arch + '-kvm.qcow2'],
        sel4: ['sel.svg', 'seL4 16.0.0', 'https://docs.sel4.systems/projects/sel4test/'],
        multikernel: ['multi.png', 'Multikernel Linux v7.0-mk2', 'https://multikernel.io/getting-started.html']
    };
    const [icon, title, url, filename] = releases[os];
    $('.guest-heading img').src = 'images/guests/' + icon;
    $('.guest-heading h3').textContent = title;
    const source = $('.guest-heading a');
    source.href = url;
    source.textContent = filename ? tr('Get image ↗', '获取镜像 ↗') : tr('Build guide ↗', '构建指南 ↗');
    const mode = $('#guest-mode');
    mode.parentNode.hidden = !filename;
    if (!filename) mode.value = 'default';
    const custom = mode.value === 'custom';
    const direct = !!filename && (custom || !x86 || ['openeuler','centos'].includes(os));
    const part = {ubuntu:1,debian:1,fedora:x86?3:2,openeuler:2,centos:x86?4:3,rhel:x86?4:rv?2:3}[os];
    const root = x86 && os === 'openeuler' ? 'LABEL=rootfs' : '/dev/vda' + part;
    const tty = host === 'arm64' ? 'ttyAMA0' : 'ttyS0';
    const args = 'root=' + root + (os === 'fedora' ? ' rootflags=subvol=root' : '') + (custom ? ' rootwait' : '') + ' ro console=' + tty;
    const kernel = x86 ? 'bzImage' : 'Image';
    const boot = direct ? '-kernel ' + kernel + (custom ? '' : ' -initrd initrd') + ' -append "' + args + '"' : '';
    const key = host + '-' + os + (custom ? '-custom' : '');
    const model = {custom, host, os, arch, x86, rv, tr, filename, direct, kernel, boot, tty, root, key};
    if (detailed) {
        $('#guest-back').href = './#guest-' + key;
        $('#to-launch').href = './#launch-' + key;
        $('#guest-back').hidden = $('#to-launch').hidden = false;
        renderPreparation(model);
        return;
    }
    $('#guest-full-link').hash = $('#prepare-link').hash = 'guest-' + key;
    $('#guest-case').hash = 'guest-' + host + '-ubuntu-custom';
    updateLaunch(model);
    let intro, files, note;
    $('#guest-direct').hidden = true;
    let verify = tr('Run lscpu in the guest and check that all configured vCPUs are online.',
        '在客户机中运行 lscpu，确认所有配置的 vCPU 均在线。');
    if (filename) {
        const compressed = filename.endsWith('.xz');
        const local = compressed ? 'guest.img.xz' : 'guest.img';
        intro = tr('On host 0, download the matching image, verify its checksum and save a copy as ' + local + '.',
            '在主机 0 下载对应镜像并校验，将副本命名为 ' + local + '。');
        if (os === 'rhel') intro += tr(' Red Hat may require sign-in.', ' 下载可能需要登录 Red Hat 账号。');
        files = '# ' + filename + '\n' + (compressed ? 'xz -dk guest.img.xz\n' : '') + 'qemu-img info guest.img';
        note = tr('For step 04, convert the image to guest.qcow2 on host 0 only. ',
            '按准备指南在主机 0 将镜像转换为 guest.qcow2。');
        if (direct) {
            $('#guest-direct').hidden = false;
            $('#guest-args').textContent = boot;
            note += tr('For direct boot, copy the same kernel and initramfs from the image to both hosts. Verify the root partition before adding these QEMU options on both hosts. ',
                '直接引导时，将镜像中的内核和 initramfs 复制到两台主机，核对根分区后，在两端 QEMU 命令中加入以下参数。');
        }
        if (custom) note = tr('Keep the guest disk on host 0. Put your own ' + kernel + ' on every host. Build storage and root filesystem drivers into the kernel, or add a matching initramfs. Check root= against the disk.',
            '保留主机 0 上的客户机系统盘。将自定义 ' + kernel + ' 放到每台主机，内建存储和根文件系统驱动，或提供匹配的 initramfs。按磁盘实际分区核对 root=。');
        if (os === 'rhel' && rv) note += tr('The tested raw image was expanded to 13 GiB before boot. ',
            '实测时先将解压后的 raw 副本扩至 13 GiB。');
        if (os === 'rhel' && x86) note += tr('Use a serial console with -vga none. ', '使用串口和 -vga none。');
        if (['ubuntu','debian','fedora','centos'].includes(os)) note += tr('The guide includes a cloud-init serial check.', '详见指南中的 cloud-init 串口检查。');
    } else if (os === 'sel4') {
        intro = tr('Build seL4test for ' + arch + ' with four cores. Put identical boot files on both hosts. No cloud disk is needed.',
            '为 ' + arch + ' 构建四核 seL4test，将相同的引导文件放到两台主机，无需云镜像。');
        files = x86 ? '-m 2048 -kernel kernel.elf -initrd sel4test.elf' :
            rv ? '-m 3072 -kernel sel4test.elf' : '-m 2048 -kernel sel4test.elf';
        note = tr('Use the actual build output paths. ', '请替换为实际构建产物路径。') +
            (rv ? tr('Use the S-mode ELF and match guest RAM to its device tree.', '使用 S 模式 ELF，内存大小须与设备树一致。') :
            x86 ? tr('Pass the kernel and test image separately.', '分别指定内核与测试镜像。') :
            tr('Use an ELF loader with PSCI over HVC for multicore boot.', '多核启动需要支持 PSCI HVC 的 ELF 加载器。'));
        verify = tr('Check the serial console for a passing MULTICORE test.', '在串口确认 MULTICORE 跨核测试通过。');
    } else {
        intro = tr('Prepare an x86-64 Multikernel Linux bzImage and a BusyBox initramfs with /init. Copy both files to each host.',
            '准备 x86-64 的 Multikernel Linux bzImage 和包含 /init 的 BusyBox initramfs，将两个文件复制到每台主机。');
        files = '-m 2048 -kernel bzImage -initrd initramfs.cpio.gz -append "console=ttyS0"';
        note = tr('The boot check covers the first kernel and BusyBox only.', '启动验证范围为首个内核和 BusyBox。');
        verify = tr('In BusyBox, check /sys/devices/system/cpu/online for the configured CPU range.', '在 BusyBox 中查看 /sys/devices/system/cpu/online，核对 CPU 编号范围。');
    }
    $('#guest-image').textContent = intro;
    $('#guest-files').textContent = files;
    $('#guest-note').textContent = note;
    $('#guest-verify').textContent = verify;
}

function routeBuild() {
    const launch = location.hash.startsWith('#launch-');
    const match = /^#(?:guest|launch)-(x86|arm64|riscv)-([a-z0-9]+)(-custom)?$/.exec(location.hash);
    if (guest && match && [...$('#guest-os').options].some(o => o.value === match[2])) {
        $('#guest-os').value = match[2];
        $('#guest-mode').value = match[3] ? 'custom' : 'default';
        showBuild(match[1]);
        if (detailed) return;
        const section = launch ? $('#launch-guide') : guest;
        section.open = true;
        section.scrollIntoView({block: 'start'});
        return;
    }
    const host = location.hash.slice('#build-'.length);
    if (!location.hash.startsWith('#build-') || !Object.hasOwn(buildHosts, host)) return;
    showBuild(host);
    if ($('#full-guide')) {
        $('#build-guide').open = true;
        $('#build-guide').scrollIntoView({block: 'start'});
    }
}
if (!detailed) {
    const params = new URLSearchParams(location.search);
    if (params.get('vendor') === 'AMD') $('input[value="AMD"]').checked = true;
    $('#config-rdma').checked = params.get('rdma') !== '0';
    $('.config-tools').addEventListener('change', () => {
        showBuild($('.build-choices [aria-current]').hash.slice('#build-'.length));
    });
    let resetCopy;
    $('#copy-config').onclick = async () => {
        const text = $('#config-text');
        const label = $('#copy-config span');
        const zh = document.documentElement.lang === 'zh';
        try {
            await navigator.clipboard.writeText(text.textContent + '\n');
            label.textContent = zh ? '已复制' : 'Copied';
        } catch {
            window.getSelection().selectAllChildren(text);
            label.textContent = zh ? '请手动复制' : 'Copy selection';
        }
        clearTimeout(resetCopy);
        resetCopy = setTimeout(() => {
            label.textContent = label.dataset[document.documentElement.lang];
        }, 1800);
    };
}
if (guest) {
    const picker = $('#guest-guide .guest-picker');
    if (!detailed) {
        for (const field of ['arch', 'os', 'mode']) {
            const source = $('#guest-' + field);
            const target = $('#launch-' + field);
            if (field !== 'mode') target.replaceChildren(...Array.from(source.options, opt => opt.cloneNode(true)));
            target.onchange = () => {
                source.value = target.value;
                showBuild($('#guest-arch').value);
                history.replaceState(null, '', $('#guest-full-link').hash.replace('#guest-', '#launch-'));
            };
        }
    }
    picker.addEventListener('change', () => {
        const host = $('#guest-arch').value;
        showBuild(host);
        history.replaceState(null, '', ($('#guest-full-link') || $('#guest-back')).hash);
    });
    $('#lang').addEventListener('click', showGuest);
}
showBuild('x86');
window.addEventListener('hashchange', routeBuild);
routeBuild();
})();
