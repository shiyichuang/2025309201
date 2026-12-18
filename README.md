> **仓库说明**：本仓库为课程项目源码仓库，包含全部源码、构建脚本、可运行产物（H5/小程序/Android APK）与测试日志；完整报告、演示图文说明与全部截图随课程提交压缩包提供（`01_项目报告/`、`04_测试记录/截图*/`、`05_演示材料/演示图文说明.html`）。

# 拾光笔记 PickNote —— 基于 uni-app 的多端云端备忘录

> 学号：2025309201　姓名：郭宏昊　版本：v1.0.0　提交前自检：2026-12-18
> 课程：智能移动应用开发（期末项目）

一个可多端运行的云端备忘录：注册登录后可新建、编辑、检索、置顶、删除与恢复笔记并管理分类，数据按账号隔离，只有本人可见；H5、微信小程序与 Android App 共用同一后端，**多端实时同步（WebSocket）并支持并发字段合并/冲突处理**。

---

## 一、交付包结构

```
2025309201-郭宏昊-拾光笔记/
├─ README.md                       本文件
├─ 01_项目报告/                    49 页 DOCX 与同版 PDF（2026-12-18）
├─ 02_源码/
│  ├─ uni-app端（HBuilderX工程）/  HBuilderX 可直接导入
│  ├─ uni-app端（npm工程）/        命令行构建（H5 / mp-weixin）
│  ├─ 后端server/                  Node.js + Express + JSON + WebSocket（ws）
│  └─ App端（Android WebView工程）/ Android 安装包源码与 build_apk.sh
├─ 03_构建产物/
│  ├─ h5/                          H5 生产构建（含实时同步/冲突处理）
│  ├─ mp-weixin/                   微信小程序生产构建（含 BUG-06 补丁）
│  └─ app/PickNote-v1.0.0.apk      Android 安装包（已签名，minSdk 21）
├─ 04_测试记录/                    接口/同步日志、两端走查日志与截图、App 构建日志
├─ 05_演示材料/                    演示图文说明（HTML）＋ 演示脚本（MD）
├─ 06_设计源文件/                  结构图/流程图脚本、SVG 与 TabBar 图标源文件
├─ 07_GitHub仓库/PickNote/         已初始化并提交的 Git 仓库（见第十节）
└─ tools/                          H5/小程序/同步回归脚本、构建补丁
```

## 二、环境要求

| 项目 | 版本（实测） |
| --- | --- |
| 操作系统 | Windows 11 |
| Node.js | 22.23.4（要求 ≥ 18） |
| 浏览器（H5） | Edge 158.0.4370.61 |
| 微信小程序 | 微信开发者工具 2.02.2609231 RC（需扫码登录；iPhone 12/13 Pro 模拟器实测） |
| Android 构建 | Oracle JDK 25、Android SDK build-tools 34.0.0、platforms/android-34（APK 已随包提供，无需重构建即可安装） |
| HBuilderX（可选） | 5.26 |

前端依赖全部锁定，见 `02_源码/uni-app端（npm工程）/package.json`；后端依赖见 `02_源码/后端server/package.json`（新增 `ws 8.18.0`）。`node_modules` 未打包，按下面步骤安装即可。

## 三、快速开始

### 1. 启动后端（端口 3000，含 WebSocket `/ws`）

```bash
cd "02_源码/后端server"
npm install
npm start          # 首次启动自动生成演示数据；重置：npm run reset
```

看到 `拾光笔记 PickNote 后端服务已启动` 即成功；健康检查：<http://localhost:3000/api/health>，同步地址：`ws://localhost:3000/ws`。

### 2. 运行 H5

```bash
# 方式 A：直接运行构建产物
cd "03_构建产物/h5"
npx serve .        # 浏览器打开提示的地址；如需改后端地址可在 URL 后加 ?api=http://IP:3000

# 方式 B：源码开发
cd "02_源码/uni-app端（npm工程）"
npm install --legacy-peer-deps
npm run dev:h5     # http://localhost:8080
```

> `--legacy-peer-deps` 解决 uni-app 2 与 vue-cli 4 的历史 peer 依赖告警；npm scripts 已内置 `--openssl-legacy-provider`。

### 3. 运行微信小程序

1. 微信开发者工具（已登录）→ 导入项目 → 目录选 `03_构建产物/mp-weixin`；
2. AppID 选「测试号」（产物中为 `touristappid`）；
3. 详情 → 本地设置 → 勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」；
4. 后端运行在 `http://localhost:3000`，编译即进入登录页。重新构建：

```bash
cd "02_源码/uni-app端（npm工程）"
npm run build:mp-weixin     # 输出 dist/build/mp-weixin，并自动执行 BUG-06 补丁
```

> 兼容性补丁（BUG-06）：微信开发者工具 2.02 + 新版基础库下，uni-app 2 产物中的 core-js DOMException polyfill 会因全局无 DOMException 报 `Cannot read properties of undefined (reading 'prototype')` 导致白屏。`npm run build:mp-weixin` 会自动执行 `tools/patch-mp-dom-exception.js`，在生成的 `app.js` 顶层注入 DOMException 占位构造器；交付产物已包含该补丁。若用 HBuilderX 编译，编译后执行：
> `node tools/patch-mp-dom-exception.js "02_源码/uni-app端（HBuilderX工程）/unpackage/dist/dev/mp-weixin/app.js"`

### 4. 运行 Android App（安装包已产出）

- 安装包：`03_构建产物/app/PickNote-v1.0.0.apk`（303 KB，已签名校验）
- 安装：`adb install -r "03_构建产物/app/PickNote-v1.0.0.apk"`，或传到手机后允许安装未知来源应用。
- 首次打开先填后端地址：Android 模拟器默认 `http://10.0.2.2:3000`；真机填电脑局域网 IP（如 `http://192.168.1.8:3000`，手机与电脑同一 Wi-Fi，后端需先 `npm start`）；登录 demo / demo123。右上角菜单可改服务器地址、刷新、查看关于。
- 重新构建（可选，需要 JDK 17+ 与 Android SDK 34）：

```bash
cd "02_源码/App端（Android WebView工程）"
bash build_apk.sh          # 自动同步最新 H5 产物到 assets/www → aapt2/javac/d8/zipalign/apksigner
```

> App 端说明：采用系统 WebView 容器加载同一份 H5 生产构建产物（`assets/www`），REST 与 WebSocket 均指向用户配置的后端，因此与 H5/小程序共用页面、业务逻辑与实时同步。本机没有 Android 设备/模拟器，安装包已完成结构/签名/资源校验但未做设备端运行截图，详见报告 F6。

### 5. 运行 HBuilderX 工程（可选）

导入 `02_源码/uni-app端（HBuilderX工程）` → 运行到浏览器或小程序模拟器。

## 四、演示账号

| 账号 | 密码 | 说明 |
| --- | --- | --- |
| demo | demo123 | 主演示账号：6 条正常笔记 + 1 条回收站笔记 + 3 个分类 |
| bobcat | bob12345 | 第二账号：演示用户间数据隔离 / 越权被拒 |

## 五、多端实时同步（WebSocket）

- 服务端：`02_源码/后端server/src/sync.js`，与 REST 共用 3000 端口 `/ws`，JWT 鉴权（`?token=JWT&clientId=...`），只向当前用户自己的连接广播；每次写操作修订号 +1 并原子落盘，广播 `{entity, action, noteId, note, version, revision, userRevision, clientId, at}`。
- 客户端：`src/utils/sync.js` 用 `uni.connectSocket` 封装（H5/小程序/App 通用）；收到其他端事件后各页面防抖刷新；自己事件按 `clientId` 忽略；断线指数退避重连，并通过 `hello.revision` 对比触发 `sync:resync` 全量补偿；25 秒心跳。
- 并发合并：笔记新增 `version`；编辑页提交 `baseVersion` 与基线 `base{title,content,categoryId,pinned}`；不同字段并发修改由服务端三方合并，同字段冲突返回 `409 NOTE_CONFLICT`（带 `conflictFields/serverNote/serverVersion`），编辑页弹窗选择「覆盖保存 / 载入最新」。
- 覆盖事件：笔记 create/update/merge/pin/delete/restore/purge、分类 create/update/delete、昵称 profile update。
- 验证：`04_测试记录/多端实时同步验证日志.txt`、`04_测试记录/截图-同步/`（H5 双客户端 E2E 与小程序端推送验证）、`tools/sync-h5.js`、`tests/sync.test.js`（TC31～TC36）。

## 六、测试与构建

```bash
# 1) 后端 36 条测试（30 基础接口 + 6 同步/并发/鉴权；独立临时库）
cd "02_源码/后端server" && npm test

# 2) H5 / 小程序构建（build:mp-weixin 自动打 BUG-06 补丁）
cd "02_源码/uni-app端（npm工程）"
npm run build:h5
npm run build:mp-weixin

# 3) 安装回归脚本依赖（playwright-core、miniprogram-automator）
cd "tools" && npm install

# 4) H5 端到端回归（后端 3000、H5 托管在 8080）
H5_URL=http://127.0.0.1:8080 node flow-h5.js

# 5) H5 双客户端实时同步/并发合并验证（后端 3000、H5 托管在 8080）
H5_URL=http://127.0.0.1:8080 node sync-h5.js

# 6) 微信小程序端走查（前置：已登录开发者工具；把 03_构建产物/mp-weixin 复制为验证副本并把 appid 改为测试号 AppID；
#    cli.bat auto --project <验证副本> --auto-port 9420 --trust-project；清空该小程序本地存储从登录页开始）
MP_WS=ws://127.0.0.1:9420 node flow-mp.js

# 7) Android 安装包构建（可选）
cd "02_源码/App端（Android WebView工程）" && bash build_apk.sh
```

2026-12-18 最终实测：

- 后端 36/36 通过（`04_测试记录/接口自动测试日志.txt`）；WebSocket 同步另见 `多端实时同步验证日志.txt`；
- H5 回归 17 张截图全通过（`H5端回归走查日志.txt`、`截图-回归/`）；
- H5 双客户端同步/冲突 E2E 4 场景全通过（A 新建 B 端约 13ms 自动出现；远端删除详情自动提示；并发字段合并；冲突弹窗与载入最新）；小程序端同步新建约 151ms、彻底删除约 138ms 自动刷新；
- 小程序端 16 步走查全通过，16 张高清截图见 `04_测试记录/截图-小程序/`（报告图 9、图 10）；
- Android APK 已构建并签名，`aapt2 badging` 与 `apksigner verify`（v1/v2/v3）通过（`04_测试记录/App安装包构建日志.txt`）；
- 两个走查脚本均自动清理回归数据，演示库最终为 6 条正常 + 1 条回收站 + 3 个分类。

详细自检见 `04_测试记录/提交前自检记录_20261218.txt`。

## 七、接口一览（统一前缀 /api，实时同步 `/ws`）

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| POST | /auth/register | 注册（预置 3 个分类） | 公开 |
| POST | /auth/login | 登录，返回 JWT（7 天） | 公开 |
| GET / PUT | /auth/me | 读取 / 修改昵称（触发 profile 同步） | 需登录 |
| GET | /notes | 列表：keyword / categoryId / sort / page / pageSize | 需登录 |
| GET | /notes/:id | 详情（含 version；软删除笔记返回 deleted=true） | 本人 |
| POST | /notes | 新建（title 1-40，content ≤2000） | 需登录 |
| PUT | /notes/:id | 部分更新；可带 `baseVersion`+`base` 做字段级合并，冲突返回 409 `NOTE_CONFLICT` | 本人 |
| PATCH | /notes/:id/pin | 置顶 / 取消置顶 | 本人 |
| DELETE | /notes/:id | 软删除；`?hard=1` 彻底删除（需先软删） | 本人 |
| POST | /notes/:id/restore | 从回收站恢复 | 本人 |
| GET | /notes/trash | 回收站列表 | 需登录 |
| GET/POST/PUT/DELETE | /categories[/:id] | 分类增删改查（同名 409，仍被任一笔记引用时 409） | 需登录 |
| GET | /stats | 汇总、分类分布、7 日趋势 | 需登录 |
| WS | /ws?token=JWT&clientId=... | 实时同步事件（只推送本人数据） | JWT |

错误约定：`400 VALIDATION_FAILED`、`401 UNAUTHORIZED`、`403 FORBIDDEN`、`404 NOT_FOUND`、`409`（USERNAME_TAKEN / CATEGORY_DUPLICATED / CATEGORY_IN_USE / NOTE_IN_TRASH / NEED_SOFT_DELETE / NOTE_CONFLICT）。

## 八、常见问题

1. **端口占用**：后端端口用环境变量 `PORT` 覆盖；前端地址默认 `localhost:3000`，H5/App 可用 `?api=http://IP:3000` 覆盖（保存到本地存储）。
2. **构建报 `ERR_OSSL_EVP_UNSUPPORTED`**：npm scripts 已内置 `--openssl-legacy-provider`；单独执行 `vue-cli-service` 需自行加上。
3. **H5 页面样式全部失效**：确认 `public/index.html` 存在且引用了 `static/index.<hash>.css`。
4. **小程序白屏 / 请求失败**：检查「不校验合法域名」、后端 3000 端口、真机 `BASE_URL` 是否为局域网 IP；若遇到 `Cannot read properties of undefined (reading 'prototype')`，确认产物 `app.js` 顶部有 `tools/patch-mp-dom-exception.js` 注入的 DOMException 兼容语句。
5. **H5/小程序同步不生效**：确认后端已重启（含 `/ws`）、客户端已登录、地址与 REST 同源；H5 可用浏览器控制台看 WebSocket `ws://<host>:3000/ws` 是否 101。
6. **数据被测试污染**：`cd 02_源码/后端server && npm run reset`。
7. **回归脚本找不到浏览器**：`flow-h5.js` / `sync-h5.js` 默认使用 Edge，可用 `EDGE_PATH` 覆盖；`OUT_DIR` 可修改截图/日志输出目录。
8. **运行 APK 连不上后端**：模拟器用 `http://10.0.2.2:3000`；真机用电脑局域网 IP，并允许 Windows 防火墙 3000 端口入站。

## 九、AI 辅助与第三方说明

- 框架与依赖：uni-app（Apache-2.0）、Express / jsonwebtoken / bcryptjs / ws / playwright-core / miniprogram-automator（MIT），均未修改源码。
- Android App：使用 Android 系统框架（WebView、Activity、aapt2/d8/apksigner 等构建工具，Android SDK 许可），无 AndroidX / 第三方 UI 库；Java 源码、图标、清单文件由本人编写/自绘，源码见 `02_源码/App端（Android WebView工程）`。
- 图标与图表：TabBar 图标、页面结构图、流程图、数据模型图、演示拼图均由本人用 SVG/脚本自绘，源文件在 `06_设计源文件`。
- AI 工具（WorkBuddy，2026-12-11 起）：参与脚手架配置、样式草案、测试脚本骨架、文档措辞，并在 2026-12-18 辅助提交前自检、小程序端联调、实时同步与 Android 壳工程实现；所有代码均逐行阅读、改写并在本地运行验证，缺陷（报告 D3 的 BUG-01～BUG-08）由本人复现、定位与修复。报告 F3 有完整清单。

## 十、GitHub 代码仓库

本目录即 PickNote 的 Git 仓库根目录（分支 `main`，已提交源码、构建脚本、可运行产物与测试日志，标签 `v1.0.0`）；在交付包中位于 `07_GitHub仓库/PickNote/`。

由于当前环境没有 GitHub 账号授权（无 token / SSH key / gh 登录），未在 github.com 上创建远程仓库或推送。请在已登录 GitHub 的机器上执行：

```bash
# 在 GitHub 网页新建空仓库 picknote-uniapp（不要勾选初始化 README），然后：
git remote add origin https://github.com/<你的GitHub用户名>/picknote-uniapp.git
git branch -M main
git push -u origin main
git push origin v1.0.0
```

也可直接 `git clone PickNote picknote` 得到带完整历史的本地副本。若提供 GitHub Personal Access Token 或完成 `gh auth login`，可继续代为创建仓库并推送。

## 十一、已知限制（如实说明）

1. **Android App**：安装包已产出并签名校验通过，但本机无 Android 设备/模拟器，未做设备端运行截图；App 采用 WebView 容器复用 H5 产物，未集成原生推送、离线缓存、原生分享等 App 专属能力；正式上架需替换发布签名并做兼容/性能测试。
2. **微信小程序**：已在开发者工具模拟器完成 16 步走查与实时同步验证，但尚未真机预览（局域网请求、软键盘遮挡、安全区需真机确认）；正式发布须配置合法 https 域名并登记。
3. **实时同步**：单进程 WebSocket + JSON 文件原子写，支持单实例下的多端实时推送与字段级合并/冲突提示；不支持多实例集群与数据库级事务。
4. **H5 / App 真机**：H5 已用 Edge 158 移动视口实测；App 内 WebView 与 Edge 内核版本/行为可能略有差异，需设备验证。
5. **报告版本**：`01_项目报告` DOCX 与 PDF 均为 2026-12-18 同版（49 页，含增补章节七：实时同步与 Android 安装包）。
