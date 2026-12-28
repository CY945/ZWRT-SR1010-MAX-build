# ZWRT SR1010 Max 自动编译仓库
(个人自用固件的自动编译，以下内容仅供我自己参考，如需创建自己的自动化编译仓库，请移步参照 ZWRT 仓库的 教程issue 。内容由DeepSeek 4.1 Flash 1214整理+我自己的部分修改)

轻量的「配置仓库」：只放配置、工作流和我们的自定义补丁，**不存源码**。
每次 GitHub Actions 运行时临时 `git clone fxfall/ZWRT` 的 **next** 分支，打完补丁后编译，
把产物发布到本仓库的 **GitHub Releases**。

思路来自 fxfall 的教程：ZWRT issue #269 [https://github.com/fxfall/ZWRT/issues/269]

---

## 目录

```
.
├── .github/workflows/build-zwrt.yml   # 自动编译 + 发布 Release + 每周定时同步
├── configs/
│   └── sr1010-max.config             # 我们的 .config
├── custom/
│   ├── 20_memory.js                  # LuCI 概览页「内存」：恢复 可用/已使用/已缓冲/已缓存 4 行
│   └── 25_storage.js                 # LuCI 概览页「存储」：恢复 磁盘空间 / /tmp / 其它挂载点
└── README.md
```

## 这个配置里有什么

| 内容 | 在哪 |
|---|---|
| 机型 = **SR1010 Max**（单槽 ubi，`DEVICE_zte_zxslc-sr1010-max`） | `configs/sr1010-max.config` |
| `dnsmasq-full` 取代精简版 `dnsmasq` | 同上（`CONFIG_PACKAGE_dnsmasq-full=y`，`dnsmasq` 未选） |
| Argon 主题 + 中文语言包（`luci-theme-argon` + `luci-i18n-argon-config-zh-cn`） | 同上 |
| dropbear + `openssh-client/sftp-client/sftp-server/keygen` | 同上 |
| initramfs 用 GZIP 压缩（控制 ~38 MB） | 同上（`CONFIG_TARGET_INITRAMFS_COMPRESSION_GZIP=y`） |
| 概览页 内存/存储 行数补丁 | `custom/*.js`，工作流在 feeds 更新后覆盖到 `feeds/luci/.../status/include/` |
| 445 个包（tailscale、ksmbd、bash、tmux、ttyd …） | `configs/sr1010-max.config` |

## 第一次怎么用

1. 在 GitHub 新建一个**空仓库**（建议 **Public**：公开仓库 Actions 分钟数不限；私有仓库免费 2000 分钟/月，本流程一次大约 1~2 小时）；
   - 名字随意，例如 `zwrt-sr1010-max-build`。
2. 把本目录里的文件**按原样**传上去（保留 `.github/`、`configs/`、`custom/` 三个目录）：
   - 网页方式：**Add file → Upload files**，把 `.github`、`configs`、`custom`、`README.md` 拖进去后 Commit；
   - 或 GitHub Desktop / `git` 本地提交推送。
3. 打开仓库的 **Actions** 标签 → 左侧应出现 **Build ZWRT Firmware (SR1010 Max)** →
   点 **Run workflow** → 保持默认（config = `configs/sr1010-max.config`，ccache 开）→ **Run workflow**。
4. 第一次会跑 1 ~ 2 小时（要建立 ccache / dl 缓存）；之后同步新提交通常 20 ~ 40 分钟。
5. 完成后到仓库 **Releases** 页面下载：
   - `zwrt-zte-zx279133-zte_zxslc-sr1010-max-squashfs-sysupgrade.bin`
   - `zwrt-zte-zx279133-zte_zxslc-sr1010-max-initramfs.itb`
   - `sha256sums` / `feeds.buildinfo` 等
   - Tag 形如 `zwrt-20261224-<上游 sha>`；
   - 同时 Actions 运行页面也有一个 artifact 压缩包（Releases 挂了也能拿）。

## 自动同步

- 已开启 `schedule: cron "0 20 * * 0"` = **每周一 04:00（北京时间）** 自动 clone 上游 `next` 并编译、发新 Release。
- 不想自动跑：把 `.github/workflows/build-zwrt.yml` 里的 `schedule:` 两行注释掉即可。
- 想改为只手动：同样是注释掉 `schedule`。
- 同一上游 commit 重复触发会复用同一个 tag（`action-gh-release` 会更新已有 release）。

## 怎么改配置

- 加减包：编辑 `configs/sr1010-max.config`，加 `CONFIG_PACKAGE_<包名>=y` 或 `# CONFIG_PACKAGE_<包名> is not set`；
  不确定包名时可以在本地树 `make menuconfig` 后看 `.config`，或参考 `tmp/.config-package.in`。
- 换机型：改 `CONFIG_TARGET_zte_zx279133_DEVICE_zte_zxslc-sr1010-max=y` 那一行（以及 `CONFIG_TARGET_PROFILE=...` 字符串）；
- 工作流里有一个 **Sanity check .config** 步骤：如果上游变动导致 `dnsmasq-full`、`luci-theme-argon` 等关键选项被 `make defconfig` 悄悄丢掉，会**直接报错停下**（`missing CONFIG_...`），不会默默产出不符合预期的固件。

## 自定义 LuCI 补丁的维护

工作流在 `./scripts/feeds update -a && ./scripts/feeds install -a` 之后执行：

```
cp custom/20_memory.js zwrt/feeds/luci/modules/luci-mod-status/htdocs/luci-static/resources/view/status/include/20_memory.js
cp custom/25_storage.js .../25_storage.js
```

- 如果上游 `fxfall/luci` 以后**自己**把这两个文件改丰富了，可以把 `Apply custom LuCI status widgets` 那一步删掉；
- 如果上游把文件路径/文件名挪了，这一步会 `test -d` 失败 → 按报错调整路径。

## 注意

- 缓存策略：**只用 dl 源码包下载缓存（`zwrt/dl`），不用 ccache**——实测开 ccache 的构建会失败，已经弃用
  （workflow 里 ccache 相关步骤、`CONFIG_CCACHE`、`enable_ccache` 输入都已删除）。
  实测一次「dl 缓存 + all_kmods、无 ccache」的完整构建耗时 **约 1 小时 18 分**。
- dl 缓存来自 `actions/cache`（前缀 `zwrt-v2-dl-*`）；GitHub 仓库缓存总共 10 GB，跑多了可去 **Actions → Caches** 手工清旧条目。
- 工作流用内置 `GITHUB_TOKEN` 发布 Release（文件里已声明 `permissions: contents: write`），不需要另外配置 Secret。

## dl 缓存注意事项（2026-12-27 更新）

- `enable_dl_cache` 仍是独立开关（默认 true）；关掉也行，只是每次要重新下载源码包。
- 如果某次 `make download` 报 `Hash mismatch` / `Download failed`（上游改了版本或缓存不完整）：
  去 **Actions → Caches** 删掉 `zwrt-v2-dl-*` 缓存再跑。
- 旧的 ccache 缓存条目（`zwrt-ccache-*` / `zwrt-v2-ccache-*`）已经不会被使用，可以在 Actions → Caches 中删除，释放 10 GB 配额。
- 工作流仍会打印 `df -h` 与 `du -sh zwrt/dl`（"Show cache / disk usage after restore" 步骤）。

## 2026-12-28 失败复盘：`find dl -size -1024c` 误删 Go 模块缓存

- 现象：`tailscale` 编译报大量
  `no required module provides package github.com/coder/websocket/internal/bpool` / `.../internal/errd` 等，
  还有 `build constraints exclude all Go files in .../dl/go-mod-cache/github.com/mattn/go-isatty@v0.0.24`。
  日志里 `make -j$(nproc)` 在 00:43 首次失败，之后 workflow 自动回退 `make -j1 V=s`，01:04 又在同一个包失败。
- 根因：从教程抄来的清理行 `find dl -size -1024c -exec rm -f {} \;` 会把 `dl/go-mod-cache`（Go 模块缓存）
  里小于 1 KB 的 `.go` 文件一起删掉。
  本地实测这棵树的 go-mod-cache：**15475 个文件里有 6712 个 <1024 字节**
  （例如 `coder/websocket@v1.8.15/internal/bpool/bpool.go` 只有 370 B，`go-isatty@v0.0.24/isatty_*.go` 都是 64~609 B）。
  首次构建（dl 缓存为空）时 go-mod-cache 是编译阶段才生成的，`find` 执行时那里没东西 → 成功；
  之后 dl 缓存里带着 go-mod-cache，恢复后就被 `find` 删残 → Go 包编译报错。
- 修复：该行已改成 `find dl -maxdepth 1 -type f -size 0 -delete`（只清 0 字节的顶层残留，不碰子目录）。
- 如果修复后还失败：去 **Actions → Caches** 删掉 `zwrt-v2-dl-*` 缓存，让下一次从零下载重建（下一次成功后会自动存一份新的好缓存）。
