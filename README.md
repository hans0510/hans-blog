# Hans‘s Blog

Hans‘s Blog 是一个基于 Next.js、PostgreSQL 和 Prisma 的个人技术博客。公开端提供文章阅读、搜索、标签、分类、归档与系列导航；管理端提供受保护的单管理员 Markdown-backed WYSIWYG 写作、媒体管理和发布流程。

本仓库已经通过应用层安全审计，但**尚不能仅凭仓库检查结果直接暴露到公网**。TLS、反向代理/WAF、生产秘密、私有数据库、监控、恢复演练和独立基础设施测试仍是发布阻塞门禁，详见[公网暴露安全审计](docs/security/public-exposure-audit-2026-07-11.md)。

## 环境要求

- Node.js 22
- 与 Node.js 一起安装的 npm
- PostgreSQL（本地开发或受控的远程实例）
- 完整克隆的仓库和已提交的 `package-lock.json`

安装依赖：

```bash
npm ci
```

## 环境变量

本地开发时复制空白模板，并只在被 Git 忽略的 `.env.local` 中填写值：

```bash
cp .env.example .env.local
```

| 变量 | 用途 | 生产要求 |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL 连接串 | 必填；使用 TLS、私网或严格网络 ACL、最小权限应用账号 |
| `ADMIN_EMAIL` | 唯一允许登录的管理员邮箱 | 必填 |
| `ADMIN_PASSWORD_HASH` | 管理员密码的 Argon2 hash | 必填；由密码生成脚本产生，不保存明文 |
| `ADMIN_SESSION_SECRET` | 会话 token 的服务端签名秘密 | 必填；至少 32 个字符，使用随机值并通过 secret manager 注入 |
| `ADMIN_SITE_ORIGIN` | 管理端 CSRF 与退出跳转的规范 origin | 生产必填；必须是最终绝对 HTTPS origin，不能带凭据、路径、查询或 fragment；构建和运行时保持一致 |
| `PLAYWRIGHT_ADMIN_PASSWORD` | 浏览器测试登录所需的本地明文密码 | 仅本地/CI 测试；必须匹配 hash，禁止注入生产应用运行时 |

生产值必须由部署环境的 secret manager 注入，不要复制到镜像、仓库、CI 日志或构建产物。`.env.example` 只保留空值。

### 生成管理员密码 hash

脚本从标准输入读取密码，避免把明文放进命令参数：

```bash
read -r -s ADMIN_PLAINTEXT
printf '\n'
printf '%s' "$ADMIN_PLAINTEXT" | npm run --silent admin:hash-password
unset ADMIN_PLAINTEXT
```

将输出安全地写入 `ADMIN_PASSWORD_HASH`。在本地 `.env.local` 中，每个 `$` 要写成 `\$`，应用的环境解析器会在读取后还原；在生产 secret manager 中保存原始 hash，不要添加反斜杠。浏览器测试的 `PLAYWRIGHT_ADMIN_PASSWORD` 必须是生成该 hash 时使用的同一明文，但它不属于生产运行时配置。

## 初始化与本地开发

首次连接一个新数据库时，顺序执行已提交迁移、生成 Prisma client，再引导唯一管理员：

```bash
npm run db:migrate:deploy
npm run db:generate
npm run admin:bootstrap
```

`admin:bootstrap` 是幂等操作：它按 `ADMIN_EMAIL` upsert 管理员，并删除不在单管理员 allowlist 中的其他 `AdminUser`。修改 Prisma schema 并创建新迁移只用于开发维护，使用 `npm run db:migrate -- --name <migration-name>`；生产环境只运行 `db:migrate:deploy`。

启动开发服务器：

```bash
npm run dev
```

默认访问 `http://127.0.0.1:3000`，管理端入口为 `/admin/login`。

## 验证命令

基础发布门禁：

```bash
npm run verify
```

该命令按顺序运行 lint、217 项当前单元测试、Prisma validate/generate、生产构建和源码安全扫描。CI 阈值门禁还会检查生产及完整依赖树中是否存在 high/critical advisory：

```bash
npm run verify:ci
```

完整浏览器矩阵覆盖 desktop、390px、320px 和 reduced-motion。它依赖可用的测试数据库、已执行的迁移/管理员 bootstrap，以及只用于测试的 `PLAYWRIGHT_ADMIN_PASSWORD`：

```bash
npm run test:e2e -- --headed
```

无桌面显示的 Linux 环境使用 Xvfb：

```bash
xvfb-run --auto-servernum npm run test:e2e -- --headed
```

Phase 6 最终 headed 四项目矩阵记录为 491 passed、32 个项目条件 skip，以及 1 个隔离 timeout。该 timeout 没有被隐藏：同一精确用例随后独立重复 3/3 通过；完整 reduced-motion 项目另行得到 122 passed、9 个项目条件 skip。后续若该用例再次超时，必须重新打开调查，不能沿用本次结论。

## 写入、会话与媒体边界

- 管理员 session 使用 32-byte 随机 bearer（数据库只保存 HMAC-SHA256 hash），服务端同时执行 7 天绝对寿命和 2 小时 idle cutoff；刷新和清理都重复时间与 allowlist 条件，避免陈旧请求删除已并发刷新的会话。
- 文章写入只接受 JSON；声明长度和实际流式读取均限制为 2 MiB，正文再按 UTF-8 字节独立限制为 1 MiB。Markdown 导入同样在读取前和解析时限制为 1 MiB。
- 媒体上传只接受一个 JPEG/PNG/WebP：multipart 请求上限 11 MiB，原图上限 10 MiB，解码限制为单边 8192、总计 2500 万像素；输出统一为最长边 2560、最大 5 MiB 的 WebP。
- 每位管理员每分钟最多尝试上传 20 次，每个应用进程最多同时执行 2 个图片解码；数据库媒体总量限制为 512 MiB。超过 7 天且仍为私有、未被任何文章 AST 引用的媒体按最多 25 条一批回收。
- 发布事务必须同时确认文章引用的站内媒体存在并把 `publicAt` 单调推进为公开；缺失媒体、并发回收或部分曝光都会使文章事务失败，而不会提交断裂的公开内容。

`security:smoke` 使用已生成的 `.next` 构建，在 loopback 上启动真实 `next start`，检查安全响应头、受保护路由、生产诊断路由关闭、管理员登录/退出和 CSP。它同样需要测试密码，且**不是**对最终公网域名或供应商基础设施的测试：

```bash
npm run build
xvfb-run --auto-servernum npm run security:smoke
```

GitHub Actions 会使用一次性 PostgreSQL 和运行时生成的管理员凭据执行 `verify:ci`、四项目 headed Playwright 和 `security:smoke`；工作流不部署应用，也不提供生产门禁证据。

## 生产构建与启动

在候选提交已通过上述验证后，对目标环境执行以下顺序。迁移必须先于管理员 bootstrap，二者都必须先于该版本的 build/start：

```bash
npm ci
npm run db:migrate:deploy
npm run admin:bootstrap
npm run build
npm run start
```

构建和运行阶段必须注入同一个最终 HTTPS `ADMIN_SITE_ORIGIN`。运行层只应包含启动应用所需的生产文件和依赖；不要把开发工具、`.env.local`、测试明文密码或构建缓存带入生产镜像。

### 健康检查

- `GET /api/health` 是**进程存活**检查：成功时返回 `200 {"status":"ok"}`，不访问数据库。
- `GET /api/health/ready` 是**服务就绪**检查：执行一次只读 `SELECT 1`；数据库可用时返回 `200 {"status":"ready"}`，失败时返回通用的 `503 {"status":"unavailable"}`。
- 两个响应均为 `Cache-Control: no-store`。不能用 liveness 代替数据库 readiness。

对最终 HTTPS origin 做最小部署 smoke：

```bash
curl --fail --silent --show-error "$ORIGIN/api/health"
curl --fail --silent --show-error "$ORIGIN/api/health/ready"
```

还必须在最终域名验证公开首页/文章读取、管理员登录与 POST 退出、HSTS/CSP、安全 cookie、规范跳转、未认可 Host 拒绝，以及生产 `/api/skeleton-probe` 的 GET/POST 均为 404。不要把本地 `security:smoke` 的结果冒充为最终域名验证。

## 回滚与数据恢复

应用回滚和数据恢复是两种不同操作：

1. 先停止发布流量并保留日志、变更记录和当前数据库证据。
2. 只有在旧应用版本与**当前数据库 schema 向后兼容**时，才回滚应用构建；不要为配合旧构建直接回退数据库。
3. 数据库迁移优先采用新的 forward-fix 迁移。不要在生产执行 `prisma migrate reset`、手工删除 schema 或未经验证的 destructive SQL。
4. 如果无法保证兼容性，停止应用回滚并走审批后的恢复流程。任何破坏性恢复前都必须有可校验的备份，并先恢复到全新隔离数据库完成验证。
5. PostgreSQL 备份、隔离恢复、证据和清理流程见[备份与恢复演练](docs/operations/postgres-backup-restore.md)。

## 公网发布阻塞门禁

仓库内应用检查通过不等于公网发布许可。Phase 6 安全门禁仍有两个外部阻塞项：`T-06-38`（生产边缘、秘密托管与私有数据库）和 `T-06-39`（恢复、监控与事件响应）。以下项目必须由最终供应商/运行环境提供可审计证据，全部完成前保持 `public_exposure: blocked_pending_provider_controls`：

- 最终域名的 TLS/HSTS，以及反向代理只接受认可 Host；构建和运行使用同一 HTTPS `ADMIN_SITE_ORIGIN`。
- 随机管理员密码、Argon2 hash 和 session secret 已轮换并由 secret manager 注入；秘密不进入镜像、日志或构建产物。
- PostgreSQL 位于私网或严格 ACL 后，强制 TLS，应用账号最小权限，备份存储加密且访问受控。
- 反向代理/WAF 限制 URL、header、body、slow client、读写超时和并发，并对登录及写入接口执行边缘速率限制。
- 访问、认证失败、5xx、数据库异常和变更日志已接入监控告警，且告警不会放大敏感堆栈内容。
- 已按[恢复 runbook](docs/operations/postgres-backup-restore.md)完成一次可验证的隔离恢复演练，而不是只确认“存在备份”。
- 已完成独立的基础设施漏洞扫描或渗透测试；应用安全审计不能替代该项。

当前 `npm audit --json` 与 `npm audit --omit=dev --json` 对 841 个依赖均报告 0 vulnerabilities。仍需跟踪三个不阻塞本地候选的应用风险：CSP 的 `script-src` 仍允许 inline script（`T-06-32`）；直接加载管理员选择的外部 HTTPS 图片仍会向第三方暴露读者 IP（`T-06-40`）；上传、发布、编辑和删除尚无持久化安全审计事件（`T-06-41`）。

## v1 范围边界

以下既有事项继续延期，不在本次发布中实现，也不在这里扩展新的路线图：

- 评论与 reactions
- 多作者角色与权限
- MDX 交互式 demo
- 外部内容同步
- 独立搜索引擎

## 相关证据

- [公网暴露安全审计](docs/security/public-exposure-audit-2026-07-11.md)
- [Phase 6 最终发布验收](docs/release-acceptance-2026-07-11.md)
- [Phase 6 五张视觉证据清单](output/playwright/phase6/evidence-manifest-2026-07-11.json)
- [PostgreSQL 备份与恢复演练](docs/operations/postgres-backup-restore.md)
