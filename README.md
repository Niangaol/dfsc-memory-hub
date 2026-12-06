# DFSC 记忆中枢（memory-hub）

本地、按项目分库、会自我进化的长期记忆。灵感来自 Oh My Pi 的 `retain` / `recall` /
`reflect` / `memory_edit`，但按 DFSC 的实际能力重做：**不依赖会话钩子、不调用模型、不联网**。

资源版本 **0.2.1**，许可证 MIT。

## 它解决什么

DFSC 的会话默认记不住上一次的事。装好之后，代理可以自己写下「这个仓库构建走 pnpm」
「上次放弃 SQLite 是为了零依赖」「Windows 上子进程测试偶发 EBUSY」，
下次开工前自己取回来，并且这些记忆会随时间合并、强化、淘汰。

- 显式写入、按项目关键词召回、旧结论失效链；
- 项目身份缺失时失败关闭，不猜最近会话，也不使用共享的 `_default` 库；
- 默认数据落在平台用户数据目录，不写 DFSC 日用配置目录；
- 纯本地明文 JSON，可审计、可备份、可停用和清理。

## 当前状态

- 插件已具备 8 个 MCP 工具、2 个技能和 2 条命令；
- 社区市场收录 PR：[7oMB2006/dfsc-community-plugins#18](https://github.com/7oMB2006/dfsc-community-plugins/pull/18)，当前未合并；
- 官方已确认跨会话记忆的原生方向，并邀请以 `memory-hub` 为基础共建；
- 当前阶段是**插件独立发版 + 真实 DFSC 隔离试跑**，不是已内置、已排期或已验收。

## 快速开始

1. 从 DFSC 社区市场安装 `memory-hub`，或把本仓库作为本地市场来源添加；
2. 重启会话，用 `/mcp` 确认 `memory` 已连接；
3. 新会话开工时，让代理用当前工作区绝对路径调用 `recall`；
4. 产生值得复用的结论后，用 `retain` 写入；用户明确纠正时用 `memory_edit invalidate` 关联新条目。

项目记忆必须显式提供 `project` 或 `MEMORY_HUB_PROJECT`。拿不到项目身份时，项目库操作会报错，
`stats` 返回 `source: "unresolved"`；全局库仍可在显式 `scope: "global"` 下使用。

详细安装、数据位置和边界见 [插件 README](plugins/memory-hub/README.md)。

## 和 OMP 的差别（以及为什么）

| OMP | 这里 | 原因 |
| --- | --- | --- |
| 会话结束自动压缩成心智模型 | `/memory consolidate` + `memory-curate` 技能 | DFSC 没有会话结束钩子，做不到自动触发 |
| 开局自动注入 system prompt | `memory-recall` 技能要求代理先 recall | 同上 |
| 可接 Hindsight / Mnemopi 后端 | 只有本地 JSON | 插件进程拿不到宿主模型 Key，外部后端也无从调用 |
| 向量检索 | 词元相似度（拉丁整词 + 汉字单字与二字组） | 零依赖、零下载、可离线验证 |
| 模型驱动的摘要 | 确定性规则：合并、加权、衰减、淘汰 | 不需要模型也能真实地“进化”，且每一行都可测 |

所以“自进化”不是宣传词，是四条能单独测试的规则：写入合并、召回强化、过期归档、容量淘汰。

## 项目结构

```text
plugins/memory-hub/
  step.plugin.json        MCP + 技能 + 命令声明
  dfsc.plugin.json        作者、版本范围、外部依赖、分类
  icon.png                128×128
  README.md               安装、数据位置、权限、边界
  server/
    memory-hub.mjs        协议层（MCP over stdio）
    tools.mjs             八个工具的定义与分发
    store.mjs             分库与条目生命周期
    evolve.mjs            纯函数：合并、打分、衰减、淘汰
    json-store.mjs        锁 + 原子读写
    text.mjs              归一化、分词、相似度、脱敏
    project.mjs           显式项目身份与 slug
    digest.mjs            会话素材摘录
  skills/memory-recall    何时取回、怎么用结果
  skills/memory-curate    怎么收敛地整理
  commands/memory.md      /memory
  commands/remember.md    /remember
tests/                    单元、协议、边界与跨平台回归
scripts/                  smoke、eval、修复实测、原生验收脚手架
docs/                     架构、验证、路线与历史设计
```

## 开发与验证

```bash
npm test                 # 单元 + 协议层 + 边界 + 健壮性
npm run smoke            # 真实 stdio 闭环 12 步
npm run eval             # 两次独立会话的检索效果评估
npm run verify:fixes     # 0.2.0 起累计修复项逐条实测
npm run check            # 以上四项一次跑完
npm run verify:native    # DFSC 实机安装验收（需要 --exe 与 --playwright）
npm run icon             # 重新生成图标
```

原生验收会构造临时本地市场和临时 profile，不调用模型、不写真实记忆库：

```bash
node scripts/verify-native.mjs \
  --exe "<DFSC 可执行文件>" \
  --playwright "<含 node_modules/playwright 的目录>" \
  --market-root "<可选：市场仓库根目录>"
```

不传 `--market-root` 时从插件资源构造临时市场。该脚本只证明发现、安装、MCP 挂载、
技能/命令加载和卸载；真实模型跨会话试用、可信 profile/项目/会话根需要单独验收。

零第三方运行时依赖，`package.json` 的 `dependencies` 保持为空。

## 文档

- [架构与数据边界](docs/ARCHITECTURE.md)
- [验证记录与未覆盖范围](docs/VERIFICATION.md)
- [共建路线与当前阶段](docs/ROADMAP.md)
- [贡献指南](CONTRIBUTING.md)
- [安全说明](SECURITY.md)
- [变更记录](CHANGELOG.md)
- [历史设计](docs/superpowers/specs/2026-11-23-dfsc-memory-hub-design.md)
- [历史实现计划](docs/superpowers/plans/2026-11-23-memory-hub.md)

## 收录到 DFSC 社区市场

这个仓库是上游来源。市场收录需要：推送到 GitHub → 取完整提交 SHA →
在 `7oMB2006/dfsc-community-plugins` 的 `registry.json` 登记 →
写 `docs/plugins/memory-hub.md`（市场说明，会覆盖包内 README）→
跑同步脚本与 `validate-marketplace.py` / `check-plugin-metadata.mjs`。

PR 合并前，本仓库的 `plugins/memory-hub` 只是本地资源，不会出现在默认市场来源中。

## 许可证

MIT。见 [LICENSE](LICENSE)。
