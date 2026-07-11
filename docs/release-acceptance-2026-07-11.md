---
release_date: 2026-07-11
local_release: accepted
qual_05: passed
public_exposure: blocked_pending_provider_controls
---

# v1 发布验收报告（2026-07-11）

## 验收结论

**本地应用发布候选通过，公网发布仍被阻塞。** 当前提交的核心公开阅读、单管理员写作发布、安全边界、响应式布局和 reduced-motion 门禁均有 2026-07-11 的可复验证据，因此 D-16 与 QUAL-05 在“仓库内应用就绪”范围内通过。此结论不代表生产基础设施已就绪，也不授权立即把站点暴露到公网。

公网状态继续保持 `blocked_pending_provider_controls`。最终域名、供应商、秘密和生产数据库尚未选择或配置；D-14 所列外部门禁全部取得 PASS 证据前，不得把本地验收解释为公网放行。

## 当前证据来源

本报告只使用当前 2026-07-11 计划与清单，不沿用 2026-07-10 的历史计数：

- [05-01：发布运行与验证基础](../.planning/phases/05-interaction-polish-and-verification/05-01-SUMMARY.md)
- [05-02：当前作者工作流与 Phase 3 复核](../.planning/phases/05-interaction-polish-and-verification/05-02-SUMMARY.md)
- [05-03：供应商中立的发布与恢复操作](../.planning/phases/05-interaction-polish-and-verification/05-03-SUMMARY.md)
- [05-04：最终视觉矩阵与证据清单](../.planning/phases/05-interaction-polish-and-verification/05-04-SUMMARY.md)
- [Phase 3 当前 Tiptap 验证记录](../.planning/phases/03-markdown-authoring-workflow/03-VERIFICATION.md)
- [Phase 5 视觉证据清单](../output/playwright/phase5/evidence-manifest-2026-07-11.json)
- [公网暴露安全审计](security/public-exposure-audit-2026-07-11.md)
- [项目运行说明](../README.md)与[PostgreSQL 备份恢复 runbook](operations/postgres-backup-restore.md)

## D-09 / D-10 自动化门禁

| 门禁 | 2026-07-11 当前结果 | 判定 |
| --- | --- | --- |
| `npm run lint` | ESLint 退出 0 | PASS |
| `npm run test:unit` | Vitest 5 个文件，106/106 通过 | PASS |
| `npm run db:validate` | Prisma schema validation 通过 | PASS |
| `npm run db:generate` | Prisma Client generation 通过 | PASS |
| `npm run build` | Next.js production build 通过 | PASS |
| `npm audit --audit-level=high` | 退出 0；5 个 moderate 包节点，0 high，0 critical | PASS（阈值） |
| `npm audit --omit=dev --audit-level=high` | 退出 0；5 个 moderate 包节点，0 high，0 critical | PASS（阈值） |
| `npm run security:scan` | 286 个文本文件、38 个二进制文件跳过、0 finding、退出 0 | PASS |
| 完整 headed Playwright | 488 collected；465 passed；23 个项目条件 skip；0 failed；约 8.3 分钟 | PASS |
| 作者工作流聚焦回归 | desktop headed 18/18，通过标题派生 slug、摘要、GFM 表格持久化/重开和公共包隔离 | PASS |
| 生产安全 smoke | public/admin 200；受保护路由非泄露跳转；probe GET/POST 404；真实登录/POST 退出；CSP violation 0；2 条预期 guarded-query 服务端日志 | PASS |

23 个 skip 全部来自四项目矩阵中的条件用例，不是失败或未运行的必测核心流。两个 high-severity npm audit 命令均以阈值 0 退出；5 个 moderate 节点的接受处置见下文和安全审计。

## Phase 3 作者工作流复核

当前被接受的编辑器架构是 Tiptap Markdown-backed WYSIWYG 单画布，不是历史 UIW source/preview。2026-07-11 的[Phase 3 复核](../.planning/phases/03-markdown-authoring-workflow/03-VERIFICATION.md)对 14/14 个 Phase 3 要求给出当前实现证据，behavior unverified 为 0：

- 创建、编辑、草稿保存、列表和硬删除均通过受保护真实浏览器流程并核对 PostgreSQL；
- 标题到 slug 自动派生会在手工编辑 slug 后停止，摘要值精确持久化；
- 代码、GFM 表格、HTTPS 图片、分类、标签、系列与顺序均以 Markdown/关系数据持久化并可重开；
- 不兼容 Markdown 在进入视觉编辑前阻断，公开渲染继续剥离 raw HTML 并清洗；
- 公开路由、公开组件、共享 Markdown 与公开数据层不导入 UIW 或 `@tiptap/*`。

## 健康检查、CI 与运行就绪

- `GET /api/health` 是 no-store 的进程 liveness，只返回精确 `200 {"status":"ok"}`；desktop Playwright 健康契约 2/2 通过。
- `GET /api/health/ready` 只执行一次只读 `SELECT 1`；数据库可用时返回精确 ready，失败时返回不泄露细节的 `503 {"status":"unavailable"}`。
- [GitHub Actions 工作流](../.github/workflows/ci.yml)已通过本地 YAML/命令/供应商中立契约检查：一次性 PostgreSQL、运行时生成并遮蔽的管理员凭据、`verify:ci`、四项目 headed Playwright 和 production smoke 均为阻塞步骤，不执行部署。
- 第一次 GitHub-hosted 实际运行仍需在推送后观察；它是外部 CI 证据缺口，不改变本地命令已通过的事实，也不能代替生产域名验证。

## D-05 / D-06 / D-07 / D-11 视觉矩阵

[视觉清单](../output/playwright/phase5/evidence-manifest-2026-07-11.json)在本报告生成时重新复算：10/10 文件存在，SHA-256、mtime、PNG 尺寸和 capture-session freshness 全部匹配；清单 SHA-256 为 `8441b5808490ff782322a58ba3cc71d4f18e8d52b0b705e7469ee85dd0550e86`。

- 44/44 行为 PASS，0 行失败；
- 14 个公开/后台 surface 均覆盖 1440×900、390×844、320×720；
- 公开端覆盖首页、文章列表、文章、搜索、标签、分类、归档、系列索引/详情、文内系列导航与相关文章；
- 后台覆盖登录、文章库和 WYSIWYG 编辑器；
- 首页与文章各有一行 1440×900 reduced-motion：首页 canvas 保持静态、pointer follow 关闭、frame count 稳定为 0、无运行动画；文章内容完整且无运行的非必要动画；
- 每行均检查目标区域存在且在视口内、文本可读、控件可达、无水平页面溢出；没有隐藏或改写失败行。

### 保留的 10 张代表图

1. [首页 desktop 1440×900](../output/playwright/phase5/12-home-desktop-final.png)
2. [首页 390×844](../output/playwright/phase5/13-home-390-final.png)
3. [首页 320×720](../output/playwright/phase5/14-home-320-final.png)
4. [文章 desktop 1440×900](../output/playwright/phase5/15-article-desktop-final.png)
5. [文章 390×844](../output/playwright/phase5/16-article-390-final.png)
6. [首页 reduced-motion](../output/playwright/phase5/17-home-reduced-motion-final.png)
7. [后台登录 desktop](../output/playwright/phase5/18-admin-login-final.png)
8. [后台文章库 desktop](../output/playwright/phase5/19-admin-library-desktop-final.png)
9. [后台编辑器 desktop](../output/playwright/phase5/20-admin-editor-desktop-final.png)
10. [后台编辑器 390×844](../output/playwright/phase5/21-admin-editor-390-final.png)

管理员截图中的可见身份已替换为通用标签，且未保留密码、session、数据库 URL、私有草稿或无关本地文章。用于系列导航/相关文章的两条临时记录均经受保护 UI 取消发布并删除，唯一且无引用的临时 taxonomy 也已清理；数据库和公开/后台路由残留为 0。

## D-12 缺陷与限制处置

### 已关闭缺陷

- **Reduced-motion 焦点描边竞态：已关闭。** Chromium 在后台 reduced-motion 规则的非零 `0.01ms` 全属性 transition 下，会短暂暴露 ink 3px 的 time-zero outline，再收敛为目标 cobalt 2px。修复只把 `src/app/admin/admin.css` 的 reduced-motion transition duration 改为 `0s`，原断言未放宽。修复前探针在 20 次中观察到 9 次立即不匹配、4 次 microtask 后仍不匹配，而下一 animation frame 为 0/20 不匹配；修复后原测试 headless 20/20、headed/Xvfb 20/20，通过完整 reduced-motion admin UI 12/12 和 lint，随后 05-04 全矩阵为 465 passed、23 conditional skips、0 failed。完整根因记录见[焦点竞态调试记录](../.planning/debug/resolved/admin-focus-outline-flake.md)。
- **GFM 验证断言过窄：已关闭。** 首版测试只接受恰好三个分隔短横线，实际序列化器合法输出更多短横线；断言改为 GFM 规定的至少三个，作者工作流 18/18 和完整矩阵均通过，产品实现未改变。
- **Reduced-motion 诊断谓词偏离实际契约：已关闭。** 首页 canvas 的正确降级是保持挂载但静态，而不是移除；05-04 以 reduced-motion state、pointer follow disabled、frame count 0 和无运行动画重新验证并通过。

### 当前开放应用缺陷

无。没有仍开放的 core-flow、mandatory-gate、P0/P1/P2 视觉问题或 high/critical 应用安全问题；任何后续必测门禁失败都会撤销本报告的本地 PASS。

### 已接受或转移的限制

- 依赖残余：Next 内置 PostCSS 与 Prisma CLI/@hono 链共 5 个 moderate 包节点；high/critical 为 0，继续跟踪兼容升级，不执行不兼容强制降级。
- CSP 残余：静态 Next CSP 仍需 inline script/style allowance；同源脚本限制、输入验证和 HTML sanitizer 是补偿控制。nonce/全动态渲染需独立架构计划。
- 单作者 session 最长固定 30 天且无 refresh rotation；服务端每次仍核对数据库 expiry、allowlist 与 lastSeen，作为 v1 低风险接受。
- 管理员配置的 HTTPS 外部图片会让读者浏览器请求第三方域；referrer policy 降低路径泄露，后续若引入自托管媒体需另立范围。
- 未授权后台读在响应上不泄露正文或异常，但 App Router 并行求值可能在服务端日志产生 `UnauthorizedAdminError` 堆栈；生产日志过滤、限速和告警属于 D-14 门禁。
- 本机 Chromium 149 headless 对普通按钮存在 actionability 环境异常；同一应用用例在 headed/Xvfb 稳定通过，因此发布矩阵明确采用 headed Chromium。
- 首次远程 GitHub Actions 运行、最终域名 smoke、真实恢复演练和基础设施测试尚未执行，均保留为外部证据缺口。

设计方向的最终 P0/P1/P2 对比结果见[设计 QA](../design-qa.md)。

## D-15 明确延期范围

以下项目继续延期，不在 v1 补做，也不由本报告扩展路线图：

- 评论与 reactions；
- 多作者账号、角色与权限；
- MDX / React 交互式 demo；
- 外部内容导入或同步；
- 专用搜索引擎或高级搜索服务。

## D-14 公网发布阻塞项

以下每一项都需要最终供应商/运行环境的独立、可审计 PASS 证据；当前全部仍是阻塞项：

- **最终 origin、TLS 与 Host：** 构建和运行注入同一个最终绝对 HTTPS `ADMIN_SITE_ORIGIN`，在真实域名验证 TLS/HSTS、规范跳转、secure cookie 与 POST 退出；反向代理只接受认可 Host 并拒绝伪造 Host。
- **秘密管理：** 轮换随机管理员密码、Argon2 hash 和至少 32 字符的 session secret，只通过 secret manager 注入，证明秘密不进入镜像、构建产物、日志或 CI 输出。
- **PostgreSQL：** 使用私网或严格 ACL、强制 TLS、最小权限应用账号和受控加密备份存储；生产连接、权限和网络边界须单独验证。
- **恢复演练：** 按[PostgreSQL 备份恢复 runbook](operations/postgres-backup-restore.md)完成一次 checksum 通过、全新隔离目标恢复、Prisma/应用 smoke 通过、证据归档和安全清理的真实恢复演练。
- **反向代理 / WAF：** 限制 URL、header、body、slow client、读写超时和并发；对登录及后台写入接口配置边缘速率限制。
- **日志与告警：** 接入访问、认证失败、5xx、数据库异常和变更日志，配置可验证告警，并过滤敏感堆栈和秘密。
- **独立基础设施测试：** 对最终域名、网络、镜像和运行环境执行独立漏洞扫描或渗透测试；[应用安全审计](security/public-exposure-audit-2026-07-11.md)不能替代此项。

本报告不选择供应商、域名或秘密，不创建部署配置，也不把本地 `security:smoke` 冒充为最终公网验证。

## D-13 / D-16 证据完整性门禁

- 清单完整性：10/10 图像 SHA-256、mtime、尺寸和 freshness 匹配；44/44 视觉行 PASS；
- 本地 Markdown 目标：[可复用链接检查器](../scripts/verify-local-markdown-links.mjs)的自测通过；本报告与 `design-qa.md` 共检查 27 个本地目标，0 broken；
- 源码/凭据扫描：286 个文本文件、38 个二进制文件跳过、0 finding、退出 0；
- `git diff --check`：退出 0。

因此 D-16 与 QUAL-05 的**本地应用验收为 PASS**。D-14 的公网状态仍为 **BLOCKED**，两者不能合并表述。
