# 验证记录与未覆盖范围

本文区分静态校验、协议闭环、原生安装和真实业务试用，避免把其中一种结果当成另一种。

## 1. 当前自动化验证

在本机 Node.js 24 / Windows 上执行：

| 命令 | 结果 |
| --- | --- |
| `npm test` | 139 项通过，0 失败 |
| `npm run smoke` | 真实 stdio 闭环 12 步通过 |
| `npm run verify:fixes` | 11/11 项累计修复实测通过 |
| `npm run eval` | 8/8 正样本命中，2 个负样本返回空 |
| `npm run verify:native` | 未提供 DFSC exe 时按设计 SKIP |

CI 在 Ubuntu 与 Windows、Node.js 18 与 22 上运行 `npm test`、`npm run smoke`、
`npm run eval` 和 `npm run verify:fixes`。CI 结果以 GitHub Actions 当前提交为准。

## 2. 协议与存储覆盖

自动化测试覆盖：

- MCP `initialize`、`tools/list`、`tools/call`、未知方法和畸形输入；
- 请求串行、单请求失败隔离、25 秒工具超时、stdin 关闭优雅退出；
- 项目库与全局库、显式项目身份、失败关闭、无效相对路径；
- 并发写入、锁超时、陈旧锁接管、原子替换失败回滚；
- 损坏库读取、备份重建、超限文件拒绝；
- 去重合并、数值差异不合并、召回升权、衰减归档、容量淘汰；
- 中英文分词、相关度门槛、标签检索、少量同义展开；
- 常见凭据形态脱敏；
- 会话摘录的完整 ID 匹配、预算、中文截断、子代理与工具输出跳过；
- 默认平台用户数据目录与 `MEMORY_HUB_HOME` 显式覆盖。

## 3. 原生安装验收脚手架

`scripts/verify-native.mjs` 会：

1. 创建临时 DFSC profile；
2. 构造临时本地市场，或使用 `--market-root` 指定的市场仓库；
3. 通过原生能力管理器发现并安装 `memory-hub`；
4. 新建独立会话，确认 MCP connected 且工具数为 8；
5. 确认两个技能与两条命令进入运行时命令表；
6. 卸载并移除市场，确认回到安装前状态；
7. 确认未调用工具时默认记忆目录不会被创建。

运行：

```bash
npm run verify:native -- \
  --exe "<DFSC 可执行文件>" \
  --playwright "<含 node_modules/playwright 的目录>" \
  --market-root "<可选：市场仓库根目录>"
```

该脚本不调用模型，不写真实记忆库。官方 v1.0.5 Windows x64 已发布，可作为下一轮试跑基线，
但本轮尚未执行真实安装验收。

## 4. 明确未覆盖

以下项目不能被上面的自动化结果替代：

- DFSC 插件中心 UI 的实际发现、安装、更新和卸载；
- MCP 子进程是否实际收到 `STEP_CODING_AGENT_SESSION_DIR`；
- 可信 profile、项目、worktree 与会话根的绑定；
- 真实模型在新会话中主动调用 `recall` 并正确使用记忆；
- 真实任务中减少用户重复交代或返工的收益；
- 真实账户、套餐额度、计费和长时间运行；
- macOS / Linux 原生 DFSC 构建；
- 多机同步、跨 worktree 共享、云同步和后台提炼。

## 5. 下一轮试跑验收线

1. 隔离、纠错和撤销反例全部通过；
2. A 会话写入，B 新会话自然接上，不相关任务不乱用；
3. 明确纠正后旧结论失效，新会话只用修正值；
4. 不同项目、worktree、profile 不串库；
5. 停用、删除、排队后撤销均生效；
6. 至少在两类真实任务中重复观察到少一次用户纠正或少一轮返工，且首轮正确率不下降。

出现串库、越权或删除复活时停止试跑。详细阶段与责任边界见 [ROADMAP.md](ROADMAP.md)。
