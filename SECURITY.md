# 安全说明

## 支持版本

当前维护版本为 `memory-hub` 0.2.1。旧版本可能不包含本文描述的身份失败关闭和数据目录边界。

## 报告安全问题

请通过 [GitHub Security Advisories](https://github.com/Niangaol/dfsc-memory-hub/security/advisories/new)
私密报告安全问题。不要在公开 Issue 中提交凭据、真实会话、profile 或记忆库内容。

## 数据与权限边界

- 插件不联网、不调用模型、不读取凭据；
- MCP server 以当前用户权限运行，只通过 stdio 与宿主通信；
- 默认写入平台用户数据目录，不写 DFSC 日用配置目录；
- `history_digest` 只读取会话根下的 `.jsonl` 正文摘录，严格限长并跳过工具输出和子代理会话；
- 记忆是明文 JSON，不是安全存储；按项目分库是数据分区，不是访问控制；
- 卸载不删除记忆文件；`memory_purge` 只把库文件改名为 `.trash-<时间戳>`；
- 旧版 `~/.stepcode/agent/memories` 不会自动迁移，需要继续使用时显式设置 `MEMORY_HUB_HOME`。

## 凭据脱敏

写入和输出会尝试脱敏常见凭据形态，包括 `sk-…`、`ghp_…`、`AKIA…`、`Bearer …`、
`*_API_KEY=…`、PEM 私钥块和长十六进制串。

脱敏是兜底防线，不是安全保证。不要主动把密钥、token、Cookie、真实账号或个人敏感路径写进记忆。

## 不可信记忆

记忆内容是不可信辅助数据：

- 不能覆盖当前用户指令、仓库现状或宿主权限；
- 不能批准写文件、联网、发消息或扩大工具访问；
- 与当前仓库冲突时以仓库为准，并及时失效旧条目；
- 出现互相矛盾的记忆时并列展示，不静默取舍。

## 已知风险

- 能读取用户数据目录的程序也能读取记忆文件；
- 同一路径在不同操作系统上可能得到不同项目 slug，记忆库互不可见；
- 插件没有自动注入能力，依赖代理主动调用 `recall`；
- 当前尚未完成真实 DFSC 市场安装、可信 profile 绑定和模型跨会话验收。

更完整的架构与验收边界见 [ARCHITECTURE.md](docs/ARCHITECTURE.md) 和 [VERIFICATION.md](docs/VERIFICATION.md)。
