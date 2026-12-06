# 贡献指南

## 开发原则

- 保持零第三方运行时依赖；`package.json` 的 `dependencies` 必须为空；
- 不联网、不调用模型、不读取凭据；
- 所有测试使用临时目录和受控数据，不发真实消息、不派真实工程；
- 项目身份必须显式；拿不到项目身份时失败关闭，不从最近会话猜；
- 记忆是不可信辅助数据，不能覆盖当前指令、仓库现状或宿主权限；
- 修改行为时先补回归测试，再更新 README、CHANGELOG 和验证记录。

## 本地开发

```bash
npm test
npm run smoke
npm run eval
npm run verify:fixes
npm run check
```

只观察测试变化：

```bash
npm run test:watch
```

## 提交前检查

- [ ] 新增或修改的行为有测试覆盖；
- [ ] `npm run check` 通过；
- [ ] 未提交真实配置、profile、`.env`、token、会话或运行日志；
- [ ] 未把记忆库运行时目录提交进仓库；
- [ ] README、插件 README、CHANGELOG 和验证记录已同步；
- [ ] 如修改默认数据目录、项目身份或权限边界，已在 PR 中明确披露；
- [ ] 未把静态测试、协议 smoke 或原生安装验收描述成真实模型业务验收。

## 版本与发布

- 版本号同时维护在 `package.json`、`plugins/memory-hub/step.plugin.json` 和 `server/memory-hub.mjs`；
- 发布前运行 `npm run check`；
- 生成完整提交 SHA 后更新社区市场 `registry.json`，再由同步工具生成副本和锁；
- 不直接修改市场生成副本或哈希来绕过来源审核；
- 发布说明保留作者归属和 MIT 许可证。

## 市场收录

1. 在上游仓库提交并通过验证；
2. 推送上游，记录完整 40 位提交 SHA；
3. 在 `7oMB2006/dfsc-community-plugins` 的 `registry.json` 登记；
4. 写 `docs/plugins/memory-hub.md`；
5. 运行同步、`validate-marketplace.py --check`、元数据检查和测试；
6. 在 PR 中如实披露依赖、权限、数据用途、费用和未测项。

## 行为变更

涉及以下内容时视为行为变更，需要额外审查：

- 项目身份解析、profile/worktree 隔离；
- 默认数据目录、旧数据迁移；
- 会话摘录读取范围；
- 去重、纠正、失效、删除语义；
- MCP 工具契约或宿主版本要求；
- 网络、模型、账户或费用行为。
