# 架构与数据边界

## 1. 目标与非目标

`memory-hub` 解决的是**跨时间的项目记忆延续**：新会话能找回历史决定、用户确认的偏好和踩坑经验。

它不负责：

- 实时 Agent 协作、任务认领或文件锁；
- 自动扫描全部历史会话；
- 云同步、跨设备共享或加密存储；
- 用记忆覆盖当前用户指令、仓库现状或宿主权限；
- 向量检索、模型摘要或后台自动提炼。

## 2. 组件

| 组件 | 职责 |
| --- | --- |
| `server/memory-hub.mjs` | 换行分隔 JSON-RPC 2.0 over stdio；请求串行、超时、错误隔离、优雅关闭 |
| `server/tools.mjs` | 8 个 MCP 工具定义、输入边界和分发 |
| `server/store.mjs` | 项目/全局分库、条目生命周期、项目身份失败关闭 |
| `server/json-store.mjs` | 锁文件、读-改-写、同目录原子替换、损坏备份 |
| `server/evolve.mjs` | 确定性合并、相关性打分、召回升权、衰减和容量淘汰 |
| `server/text.mjs` | 归一化、中英文分词、相似度、凭据脱敏和截断 |
| `server/project.mjs` | 显式项目身份解析与 DFSC 会话目录 slug |
| `server/digest.mjs` | 有界读取指定会话的正文摘录，跳过工具输出和子代理会话 |
| `skills/` | 告诉代理何时 recall、如何 consolidate、如何纠正旧结论 |
| `commands/` | `/memory` 与 `/remember` 的用户入口 |

## 3. 数据流

```text
用户/Agent
  → MCP 工具调用（project 显式身份）
  → MemoryBank 选择项目库或全局库
  → JsonStore 加锁并读取
  → evolve/text 纯函数处理
  → 原子写入 memory.json
  → 返回结构化结果
```

检索分两段：先无锁读取并打分，再只给最终返回的条目写入命中次数。
这样无关查询不会污染权重，也能减少锁竞争。

## 4. 项目身份

只接受两类显式身份：

1. 工具参数 `project`（绝对路径）；
2. 环境变量 `MEMORY_HUB_PROJECT`（自动化与测试）。

拿不到身份时返回 `source: "unresolved"`，项目库操作失败关闭。
插件不会读取“最近修改的会话”来猜项目，也不会回退到共享的 `_default` 库。
全局库仍可在显式 `scope: "global"` 下使用。

slug 沿用 DFSC 会话目录规则，保证用户能用同一套路径定位记忆和会话。
同一仓库在不同操作系统上可能得到不同 slug，记忆库因此互不可见；这是当前已知边界。

## 5. 存储

默认目录：

- Windows：`%APPDATA%\dfsc-memory-hub`
- macOS：`~/Library/Application Support/dfsc-memory-hub`
- Linux：`${XDG_DATA_HOME:-~/.local/share}/dfsc-memory-hub`

结构：

```text
<home>/
  <project-slug>/memory.json
  _global/memory.json
```

每个库是版本化、人可读的 JSON。写入走锁文件 + 读-改-写 + 同目录原子替换。
损坏文件只在写路径备份为 `memory.json.cor-<时间戳>` 后重建；读取损坏文件会如实报告。

旧版 `~/.stepcode/agent/memories` 不会自动迁移。需要继续使用旧数据时，显式设置
`MEMORY_HUB_HOME` 指向旧目录。

## 6. 会话摘录

会话根解析顺序：

1. `MEMORY_HUB_SESSIONS`；
2. `STEP_CODING_AGENT_SESSION_DIR`；
3. `config.toml` 顶层 `sessionDir`；
4. `<配置目录>/agent/sessions`。

`history_digest` 只读指定会话的正文摘录，严格限长，跳过工具输出和子代理会话。
日常收尾应显式传当前会话 `session`；跨会话归纳才显式传 `sessions`。
`STEP_CODING_AGENT_SESSION_DIR` 是否实际传入 MCP 子进程仍需真实构建验收。

## 7. 安全边界

- 记忆是明文 JSON，不是安全存储；按项目分库是数据分区，不是访问控制；
- 写入和输出会脱敏常见凭据形态，但不能依赖脱敏代替“不要写密钥”；
- 插件不联网、不调用模型、不读取凭据；
- 记忆内容是不可信辅助数据，不能扩大工具权限或覆盖当前指令；
- 卸载不会删除记忆文件；`memory_purge` 只把库文件改名为 `.trash-<时间戳>`。

更完整的报告与支持版本见 [SECURITY.md](../SECURITY.md)。
