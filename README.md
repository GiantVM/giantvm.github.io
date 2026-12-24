# GiantVM

GiantVM combines CPU, memory and I/O resources from multiple hosts into one virtual machine. Each host runs a QEMU process backed by KVM. The guest sees one set of CPUs, one physical address space and one set of devices.

[Supported guests](https://giantvm.github.io/#platforms) · [Quick start](https://giantvm.github.io/#start) · [Source map](https://giantvm.github.io/#code) · [People](https://giantvm.github.io/#people)

## LTS source code

x86-64, Arm64 and RISC-V 64 share the same two LTS branches. Use both repositories together.

| Repository | Shared code | Architecture-specific code |
| --- | --- | --- |
| [GVM-kernel](https://github.com/GiantVM/GVM-kernel/tree/LTS) | [virt/kvm/gvm/](https://github.com/GiantVM/GVM-kernel/tree/LTS/virt/kvm/gvm) handles distributed shared memory (DSM), interrupt transport and device notifications. | `arch/{x86,arm64,riscv}/kvm/gvm/` connects these services to each architecture’s KVM implementation. |
| [GVM-qemu](https://github.com/GiantVM/GVM-qemu/tree/LTS) | [gvm/](https://github.com/GiantVM/GVM-qemu/tree/LTS/gvm) manages CPU placement, device aggregation, clock synchronization and VM lifecycle. | `target/{i386,arm,riscv}/gvm/` implements platform-specific timers and x86 compatibility code. |

Across hosts, GiantVM uses TCP or RDMA to keep guest memory coherent. Two instances on one machine can instead share the same guest RAM directly.

For the original implementation, see [kernel v4](https://github.com/GiantVM/GVM-kernel/tree/v4), [QEMU v2.8](https://github.com/GiantVM/GVM-qemu/tree/v2.8) and the [archived website](https://giantvm.github.io/archive.html).

## Project resources

This work is supported by the NSFC Key Program (No. 61732010) and the National Key Research & Development Program of China (2016YFB1000502).

### Publication

<a href ="https://doi.org/10.1145/3381052.3381324">GiantVM: A Type-II Hypervisor Implementing Many-to-one Virtualization</a>


Jin Zhang, Zhuocheng Ding, Yubin Chen, Xingguo Jia, Boshi Yu, Zhengwei Qi, Haibing Guan

VEE '20: Proceedings of the 16th ACM SIGPLAN/SIGOPS International Conference on Virtual Execution Environments
· March 2020 · Pages 30–44

### Book

[《深入浅出系统虚拟化：原理与实现》](https://github.com/GiantVM/Book)


### Demo

[kvm_forum_v4.mp4](video/kvm_forum_v4.mp4)

### Slides
[Distributed QEMU](slides/giantvm-turing.pdf) - KVM forum 2018

### About us

[Institute of Scalable Computing, TCLOUD Group](https://giantvm.github.io/#people), Shanghai Jiao Tong University
