const updateLaunch = (() => {
    const $ = id => document.getElementById(id);
    const addresses = [], tabs = [];
    let guest, current = 0, reset;
    for (let i = 0; i < $('hosts').options.length + 1; i++) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.placeholder = '192.0.2.' + (i + 1);
        input.autocomplete = 'off';
        input.oninput = render;
        label.append(document.createElement('span'), input);
        $('addresses').append(label);
        addresses.push(input);
        const tab = document.createElement('button');
        tab.onclick = () => { current = i; render(); };
        $('host-tabs').append(tab);
        tabs.push(tab);
    }
    function script(ips) {
        const {arch, x86, rv, os, filename, boot} = guest;
        const sel = os === 'sel4';
        const machine = x86 ? 'q35,kernel-irqchip=split -vga none' :
            rv ? 'virt,aia=none' : 'virt,gic-version=3,its=off';
        const ram = sel ? (rv ? 3072 : 2048) : filename ? 4096 : 2048;
        const options = [
            '-machine ' + machine, '-cpu host -accel kvm -m ' + ram + ' -smp ' + ips.length * 2,
            '-nodefaults -display none -monitor none -serial stdio -no-reboot'
        ];
        if (sel) options.push(x86 ? '-kernel kernel.elf -initrd sel4test.elf' : '-kernel sel4test.elf');
        if (os === 'multikernel') options.push('-kernel bzImage -initrd initramfs.cpio.gz -append "console=ttyS0"');
        if (boot) options.push(guest.custom ? boot.replace(' -append', ' "${initrd[@]}" -append') : boot);
        const lines = ['#!/usr/bin/env bash', 'set -eu', 'cd "$(dirname "$0")"',
            'ips="' + ips.map((ip,i) => ip || 'HOST_' + i + '_IP').join(' ') + '"',
            'if [[ $ips == *HOST_* ]]; then echo "Set all host IPv4 addresses in ips" >&2; exit 1; fi'];
        if (guest.custom) lines.push('initrd=()', 'if [[ -f initrd ]]; then initrd=(-initrd initrd); fi');
        if (filename && current === 0) {
            const device = rv ? 'virtio-blk-device' : 'virtio-blk-pci';
            options.push('-drive if=none,id=d,file=guest.qcow2,format=qcow2,snapshot=on',
                '-device ' + device + ',drive=d');
            lines.push('seed=()', 'if [[ -f seed.img ]]; then',
                '  seed=(-drive if=none,id=s,file=seed.img,format=raw,readonly=on',
                '        -device ' + device + ',drive=s)', 'fi');
            options.push('"${seed[@]}"');
        }
        options.push('-gvm-transport ' + $('transport').value,
            '-local-cpu "cpus=2,start=' + 2 * current + ',iplist=$ips"');
        lines.push(['exec ./qemu-system-' + arch, ...options].join(' \\\n  '));
        return lines.join('\n') + '\n';
    }
    function render() {
        const {tr, os, filename} = guest;
        const count = Number($('hosts').value);
        current = Math.min(current, count - 1);
        tabs.forEach((tab,i) => {
            const label = addresses[i].parentNode;
            label.hidden = tab.hidden = i >= count;
            tab.textContent = tr('Host ', '主机 ') + i;
            tab.setAttribute('aria-pressed', i === current);
            label.firstChild.textContent = tab.textContent + ' IPv4';
        });
        const ips = addresses.slice(0,count).map(el => el.value.trim());
        const filled = ips.filter(Boolean);
        const valid = new Set(filled).size === filled.length && filled.every(ip =>
            ip.split('.').length === 4 && ip.split('.').every(n => /^(0|[1-9]\d{0,2})$/.test(n) && +n <= 255));
        $('ip-error').hidden = valid;
        $('ip-error').textContent = valid ? '' : tr('Enter a different IPv4 address for each host.', '请为每台主机填写不同的 IPv4 地址。');
        $('topology').textContent = count + tr(' hosts × 2 vCPUs = ', ' 台主机 × 2 个 vCPU，共 ') + 2*count +
            tr(' vCPUs. Enter host IPs here or replace the placeholders in every script. ', ' 个 vCPU。在这里输入各主机地址，或在每份脚本中替换占位符。') +
            (count > 2 ? tr('Only two hosts have been boot-tested for these guests.', '这些客户机仅完成了双机启动验证。') :
            os === 'sel4' ? tr('This seL4 build targets four cores.', '此 seL4 构建固定为四核。') : '');
        $('launch-note').textContent = tr('Save each script in GVM-qemu/build alongside the files from step 03. Run bash host-0.sh first, then start the others in order. ',
            '将各自的脚本和第 03 步的文件放在对应主机的 GVM-qemu/build 目录。先执行 bash host-0.sh，再按编号依次启动其余主机。') +
            (filename ? tr('Host 0 uses a temporary disk snapshot. Changes disappear on exit. ', '主机 0 使用临时磁盘快照，退出后更改丢失。') : '') +
            ($('transport').value === 'rdma' ? tr('Use RDMA interface addresses and enable RDMA in step 02.', '请填写 RDMA 接口地址，并在第 02 步启用 RDMA。') : '');
        $('script').textContent = valid ? script(ips) : '';
        $('download-script').hidden = $('copy-script').hidden = !valid;
        $('download-script').download = 'host-' + current + '.sh';
        $('download-script').href = 'data:text/plain;charset=utf-8,' + encodeURIComponent($('script').textContent);
        clearTimeout(reset);
        $('copy-script').textContent = tr('Copy script','复制脚本');
    }
    $('copy-script').onclick = async () => {
        try {
            await navigator.clipboard.writeText($('script').textContent);
            $('copy-script').textContent = guest.tr('Copied','已复制');
        } catch {
            window.getSelection().selectAllChildren($('script'));
            $('copy-script').textContent = guest.tr('Copy selection','请手动复制');
        }
        reset = setTimeout(render, 1800);
    };
    $('hosts').onchange = $('transport').onchange = render;
    return model => {
        guest = model;
        $('launch-mode').parentNode.hidden = !model.filename;
        $('launch-mode').value = model.custom ? 'custom' : 'default';
        $('launch-arch').value = model.host;
        const picker = $('launch-os');
        picker.querySelector('[value="multikernel"]').disabled = !model.x86;
        picker.querySelector('[value="multikernel"]').textContent = model.tr('Multikernel Linux (x86 only)','Multikernel Linux（仅限 x86）');
        picker.value = model.os;
        $('hosts').disabled = model.os === 'sel4';
        if ($('hosts').disabled) $('hosts').value = '2';
        render();
    };
})();
