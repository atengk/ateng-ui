# 前端发版与 npm 分发流水线规范 (Release & Distribution Workflow)

本规约定义 `ateng-ui` Monorepo 的版本对齐、发版防呆自检、非分发沙箱隔离与远端 CI 发布流水线治理标准。

---

## 1. 主干发版与分支隔离铁律 (Trunk-Based Release Invariant)

1. **严禁非主干发版**：版本发布操作**只能且必须在 `main` 默认主干分支**上发起；日常开发所在的 `dev` 分支或任何特性分支严禁执行发版打标。
2. **发版前工作区零脏状态**：执行发版前，`git status --porcelain` 必须 100% 干净（无未暂存修改、无未提交文件），且本地 `main` 分支必须与 `origin/main` 完全同步（零落后提交）。
3. **非分发模块（Sample 展厅）隔离防线**：
   - `apps/sample-*` 下所有场景体验展厅在各自的 `package.json` 中强制声明 `"private": true`，仅作为开发自验与集成测试沙箱，**绝对严禁发布至 npm Registry**；
   - 仅 `packages/*` 下对外公开的 `@atengk/*` 子包参与构建产物封包与版本分发。
4. **多包元数据、锁文件与 Changesets 同步自检**：
   - 发版前须确认所有 `packages/*/package.json` 均已补齐 `"author"`、`"license": "Apache-2.0"`、`"repository"`（含 `directory`）、`"files"`、`"exports"` 与 `"sideEffects"`，且不存在同时出现在 `dependencies` 与 `devDependencies` 的重复 `workspace:*` 依赖；
   - 新增或下线子包 / Sample 时，必须同步更新 [`.changeset/config.json`](../../.changeset/config.json) 的 `fixed` 与 `ignore` 列表，并确保 `pnpm-lock.yaml` 与全部 `package.json` 保持 `--frozen-lockfile` 自洽。

---

## 2. 标准发版执行协议 (`scripts/release.sh`)

发版严禁手动逐个修改 `package.json` 或裸跑 `git tag`；统一通过项目内置的全生命周期发版防呆脚本 [`scripts/release.sh`](../../scripts/release.sh) 执行：

### 2.1 演练预览模式（Dry-Run 推荐先行）

在正式发版前，建议先运行 `--dry-run`（或 `-n`）模式，安全预览前置环境检查、版本变更范围与 Git 操作指令，不产生任何真实变更：

```bash
bash scripts/release.sh v1.0.0 --dry-run
```

### 2.2 正式发版执行（AI / 自动化非交互模式）

确认演练无误且收到开发者明确发版指令后，附加 `-y`（或 `--yes`）执行非交互式一键发版：

```bash
bash scripts/release.sh v1.0.0 -y
```

### 2.3 脚本内部自动化流水线动作

`scripts/release.sh` 会自动依次完成以下防呆步骤：

1. **前置防呆自检 (Pre-flight Checks)**：校验 `git` / `pnpm (>=9.12.3)` 环境、确认当前处于 `main` 分支、确认工作区干净且已同步 `origin/main`、校验目标 SemVer 标签格式合法且未与历史 Tag 冲突；
2. **全域版本对齐 (Version Bump Hook)**：批量同步更新根目录 `package.json` 与 `packages/*/package.json` 的 `version` 字段，并执行 `pnpm install --lockfile-only --silent` 刷新 `pnpm-lock.yaml`；
3. **版本提交与附注标签 (Commit & Annotated Tag)**：自动生成规范化发版提交 `chore(release): publish vX.Y.Z` 并创建带签名的 Git Tag `vX.Y.Z`；
4. **远端原子推送 (Atomic Push)**：将 `main` 分支与 `vX.Y.Z` 标签同步推送到 `origin` 远端仓库，触发 GitHub Actions 发布流水线。

---

## 3. 推送后 CI 发布流水线守护 (Post-Release CI Gate)

标签推送完成后，必须立即通过 `gh` CLI 持续监控远端发版流水线直至 100% 成功：

```bash
# 1. 获取最新触发的发版工作流 Run ID
gh run list -L 1

# 2. 实时阻塞监控流水线执行状态直至全绿
gh run watch <run-id>
```

若远端流水线在全量 `typecheck`、`lint`、`test`、`build` 或产物发布阶段失败，必须立即读取失败日志（`gh run view <run-id> --log-failed`）排查修复，严禁在流水线飘红状态下宣告发版完成。

---

## 4. npm Trusted Publishing（OIDC）无密钥发布规范

`ateng-ui` 发版流水线（[`.github/workflows/release.yml`](../../.github/workflows/release.yml)）采用 npm Trusted Publishing（OIDC）免密发布，不再使用长期 `NPM_TOKEN` / `NODE_AUTH_TOKEN`：

1. **工作流前置条件**：顶层声明 `permissions: { contents: write, id-token: write }`；`build-and-publish` 使用 `node-version: 24`（内置 `npm >= 11.5.1`）；不设置 `registry-url`（避免 `actions/setup-node` 注入占位 `_authToken` 干扰 OIDC），且严禁传入 `NODE_AUTH_TOKEN`。
2. **存量包绑定参数（最小权限）**：每个对外发布的 `@atengk/*` 子包需绑定 GitHub Actions 信任关系，仓库为 `atengk/ateng-ui`，工作流文件名为 `release.yml`（不含 `.github/workflows/` 前缀），仅授权 `--allow-publish`（不附加 `--allow-dist-tag`）：
   ```bash
   npx -y npm@11 trust github <@atengk/pkg> --repo atengk/ateng-ui --file release.yml --allow-publish -y
   ```
   新增绑定后须在 **48 小时**内完成一次成功的 CI 发布，否则信任关系自动过期作废。
3. **新增子包占位发布策略**：npm 不支持对尚未存在的包直接通过 OIDC 完成首次发布。今后在 `packages/` 新增第 N 个可发布子包时，须先由维护者在本机执行 `npm login`（人工 2FA，无需 Token），完成首次 `npm publish --access public`（初版或 `0.0.0` 占位）后，再按上述命令绑定 Trusted Publisher。
