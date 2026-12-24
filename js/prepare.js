function renderPreparation({tr, host, arch, os, x86, rv, custom, direct, filename, kernel, boot, tty, root}) {
    const guide = document.getElementById('guest-details');
    guide.replaceChildren();
    let number = 0;
    function add(tag, text) {
        const el = document.createElement(tag);
        el.textContent = text;
        guide.append(el);
    }
    const step = (en, cn) => add('h4', ++number + ' · ' + tr(en,cn));
    const note = (en, cn) => add('p', tr(en,cn));
    const code = text => add('pre', text);
    let shared = '';
    if (filename) {
        step('Prepare the system disk on host 0','在主机 0 准备系统盘');
        note('Use Get image above. Verify the download against the publisher’s checksum. Work in a fresh directory with only that download. Replace * with the exact release string.',
            '点击上方「获取镜像」，按发行方公布的校验值核对文件。在只含该下载文件的新目录中操作，星号代表实际版本号。');
        if (os === 'rhel') note('Red Hat may require sign-in.','下载可能需要登录 Red Hat 账号。');
        const compressed = filename.endsWith('.xz');
        code('cp -- ' + filename + ' guest.img' + (compressed ? '.xz\nxz -dk guest.img.xz' : '') +
            '\nqemu-img info guest.img\nqemu-img convert -O qcow2 guest.img guest.qcow2\nqemu-img info guest.qcow2');
        if (rv && os === 'rhel') {
            note('Only if the virtual size is below 13 GiB, expand the copy before boot.','若虚拟容量小于 13 GiB，启动前将副本扩至 13 GiB。');
            code('qemu-img resize guest.qcow2 13G');
        }
        note('Check for qcow2 format and no backing file. Step 04 attaches this copy as /dev/vda with a temporary snapshot.',
            '确认格式为 qcow2，且没有 backing file。第 04 步以临时快照方式将副本挂为 /dev/vda。');
        if (direct) {
            step('Identify the root filesystem','确认根文件系统');
            code('virt-filesystems -a guest.qcow2 --filesystems --long --uuid\nguestfish --ro -a guest.qcow2 -i cat /etc/fstab');
            note('Match / by UUID or label. For example, /dev/sda1 in the inspection VM becomes /dev/vda1 on VirtIO. Check root=' + root + ' and any Btrfs subvolume against your disk. Adjust -append on all hosts if needed.',
                '按 UUID 或卷标找到 / 对应的分区。例如检查工具中的 /dev/sda1 对应 VirtIO 的 /dev/vda1。核对示例 root=' + root + ' 和 Btrfs 子卷名。如有差异，统一修改各主机的 -append。');
        }
        if (custom) {
            step('Boot your own Linux kernel','使用自定义 Linux 内核');
            note('QEMU loads your kernel directly. The disk still provides /sbin/init, libraries and applications. Start from a working ' + arch + ' guest configuration in your Linux source tree.',
                'QEMU 直接加载你的内核，系统盘仍提供 /sbin/init、库和应用。在 Linux 源码目录中，从可用的 ' + arch + ' 客户机配置开始。');
            note('Example for an Ubuntu ext4 disk without an initramfs. Build these drivers into the kernel. Keep platform defaults and substitute the filesystem driver if needed.',
                '以 Ubuntu 的 ext4 系统盘、不使用 initramfs 为例。保留平台默认配置，将以下驱动内建为 y。其他文件系统需换用对应驱动。');
            code('CONFIG_VIRTIO=y\nCONFIG_VIRTIO_BLK=y\n' +
                (rv ? 'CONFIG_VIRTIO_MMIO=y' : 'CONFIG_PCI=y\nCONFIG_VIRTIO_PCI=y' + (x86 ? '' : '\nCONFIG_PCI_HOST_GENERIC=y')) +
                '\nCONFIG_EFI_PARTITION=y\nCONFIG_EXT4_FS=y\nCONFIG_DEVTMPFS=y\n' +
                (host === 'arm64' ? 'CONFIG_SERIAL_AMBA_PL011=y\nCONFIG_SERIAL_AMBA_PL011_CONSOLE=y' : 'CONFIG_SERIAL_8250=y\nCONFIG_SERIAL_8250_CONSOLE=y' + (rv ? '\nCONFIG_SERIAL_OF_PLATFORM=y' : '')));
            code('make ARCH=' + host + ' olddefconfig\nmake ARCH=' + host + ' -j4 ' + kernel + '\nls arch/' + host + '/boot/' + kernel);
            note('For modular storage, LVM or root=LABEL/UUID, supply a matching initramfs named initrd on every host. Install matching modules under /lib/modules/<kernel-release> in the disk if needed. Remove any unrelated initrd from the launch directory.',
                '存储驱动为模块、使用 LVM 或通过 LABEL/UUID 定位根分区时，每台主机还需提供同版本的 initramfs，命名为 initrd。按需将对应模块安装到系统盘内的 /lib/modules/<内核版本>。启动目录中不要遗留其他版本的 initrd。');
            shared = kernel;
        } else if (direct) {
            step('Extract the kernel and initramfs','提取内核与 initramfs');
            const init = ['debian','ubuntu'].includes(os) ? 'initrd.img-$version' : 'initramfs-$version.img';
            note('With the VM off, inspect /boot. Enter the suffix after vmlinuz- for a matching pair. Adjust paths to the listing.',
                '在虚拟机关机时查看 /boot。选取同一版本的两个文件，输入 vmlinuz- 后的完整版本号。若文件名不同，请按列表调整路径。');
            code('guestfish --ro -a guest.qcow2 -i ls /boot\nread -r -p "Kernel version: " version\nguestfish --ro -a guest.qcow2 -i download "/boot/vmlinuz-$version" ' +
                (x86 ? kernel : 'vmlinuz') + '\nguestfish --ro -a guest.qcow2 -i download "/boot/' + init + '" initrd\nfile ' + (x86 ? kernel : 'vmlinuz') + ' initrd');
            if (!x86) note('Use an uncompressed Linux Image. For a raw kernel use cp vmlinuz Image. Only for plain gzip use gzip -dc vmlinuz > Image. For EFI zboot obtain the matching uncompressed Image from the distribution build.',
                '直接引导需要未压缩的 Linux Image。原始内核可用 cp vmlinuz Image。仅对普通 gzip 使用 gzip -dc vmlinuz > Image。遇到 EFI zboot 封装，请从发行版构建产物取得同版本的未压缩 Image。');
            shared = kernel + ' initrd';
        } else {
            step('Boot from disk','从系统盘引导');
            note('Use a BIOS-bootable x86 disk. Keep SeaBIOS available to QEMU. No separate kernel or initrd is required.','选择支持 BIOS 引导的 x86 云镜像。确保 QEMU 可以找到 SeaBIOS。无需单独复制内核或 initrd。');
        }
        if (direct) code(boot);
        step('Optional serial boot check','可选的串口启动检查');
        note('For cloud-init images with NoCloud, create a seed disk on host 0 to print online CPUs without login. For interactive access configure a console account in the disk. These scripts omit guest networking.',
            '对启用了 cloud-init 和 NoCloud 的镜像，在主机 0 创建初始化盘，免登录即可在串口查看在线 CPU 范围。如需交互登录，请在镜像中预先配置串口账户。脚本未配置客户机网卡。');
        code("cat > user-data <<'EOF'\n#cloud-config\nruncmd:\n  - cat /sys/devices/system/cpu/online > /dev/" + tty +
            "\nEOF\necho 'instance-id: giantvm-01' > meta-data\ncloud-localds seed.img user-data meta-data");
    } else if (os === 'sel4') {
        step('Build seL4test for four cores','构建四核 seL4test');
        note('Use the linked guide with the 16.0.0 manifest. Enable SMP and four nodes for ' + arch + '. No Linux disk is used.',
            '按上方构建指南使用 16.0.0 manifest，为 ' + arch + ' 启用 SMP 并配置四核。无需 Linux 系统盘。');
        if (x86) note('Name the kernel kernel.elf and the test payload sel4test.elf. The x86 MULTICORE0003 check used a timer retry adjustment in the test library.',
            '将内核命名为 kernel.elf，测试负载命名为 sel4test.elf。x86 的 MULTICORE0003 验证在测试库中调整过定时器重试。');
        else if (rv) note('Use the S-mode ELF for virt with 3072 MiB in the device tree. Name it sel4test.elf.', '使用 virt 平台的 S 模式 ELF，设备树内存配置为 3072 MiB，命名为 sel4test.elf。');
        else note('Build for virt with GICv3 and 2048 MiB. Use an ELF loader with PSCI over HVC. Name the combined image sel4test.elf.',
            '针对 virt、GICv3 和 2048 MiB 内存构建。ELF 加载器需通过 PSCI HVC 启动从核。将合并后的镜像命名为 sel4test.elf。');
        shared = x86 ? 'kernel.elf sel4test.elf' : 'sel4test.elf';
    } else {
        step('Build the first x86 kernel','构建首个 x86 内核');
        note('Follow the upstream guide for v7.0-mk2. Enable initramfs, gzip, devtmpfs and the 8250 console. Copy arch/x86/boot/bzImage to a new working directory.',
            '按上方指南构建 v7.0-mk2，开启 initramfs、gzip、devtmpfs 和 8250 串口控制台。将 arch/x86/boot/bzImage 放入新工作目录。');
        step('Create a BusyBox root filesystem','制作 BusyBox 根文件系统');
        note('Use a statically linked x86-64 BusyBox with sh, mount and cat. This example boots the first kernel only.',
            '使用静态链接的 x86-64 BusyBox，包含 sh、mount 和 cat。示例仅引导首个内核。');
        code(`mkdir -p root/{bin,dev,proc,sys}
cp "$(command -v busybox)" root/bin/
cat > root/init <<'EOF'
#!/bin/busybox sh
/bin/busybox mount -t devtmpfs devtmpfs /dev
/bin/busybox mount -t proc proc /proc
/bin/busybox mount -t sysfs sysfs /sys
/bin/busybox cat /sys/devices/system/cpu/online >/dev/console
exec /bin/busybox sh </dev/console >/dev/console 2>&1
EOF
chmod +x root/init
(cd root && find . | cpio -o -H newc) | gzip > initramfs.cpio.gz`);
        shared = 'bzImage initramfs.cpio.gz';
    }
    step('Stage files in GVM-qemu/build','将文件放入 GVM-qemu/build');
    note('Check each host’s build directory. Compare checksums for shared boot files. Save the corresponding script from step 04 here.', '在各主机的构建目录执行检查，核对各端引导文件的校验值是否一致。将第 04 步对应的脚本也保存到此处。');
    code(tr('# Every host','# 每台主机') + '\ntest -x ./qemu-system-' + arch + ' && echo "QEMU OK"' +
        (shared ? '\nsha256sum ' + shared : '') + (custom ? '\nif [ -f initrd ]; then sha256sum initrd; fi' : '') +
        (filename ? tr('\n# Host 0 only','\n# 仅主机 0') + '\nqemu-img info guest.qcow2\nif [ -f seed.img ]; then file seed.img; fi' : ''));
}
