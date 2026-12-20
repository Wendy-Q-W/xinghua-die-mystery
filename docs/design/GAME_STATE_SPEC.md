# 《杏花牒：残页疑云》核心状态数据规格书 (Game State Spec)

定义八大强类型状态：`GameState`、`SceneState`、`PuzzleState`、`EvidenceState`、`DialogueState`、`ChoiceState`、`SaveData`、`EndingState`，内置 `250ms` 防连点节流锁、集合去重防重复获取证据、前置守卫防跳关及零死锁回溯保护。


## C02 已实现状态补充（2026-12-04）

保留上方八类状态规划，本阶段只实现实际参与运行的部分，没有创建未完成模块的空接口。

- `SceneState`：SCN_COVER → SCN_INTRO → STAGE_1；STAGE_1 可返回首页，再继续校勘。首页“进入游戏”仍进入序幕首屏；有进度时增加“继续校勘”。完整序幕演出未在本轮扩展。
- `GameState`：只读 SceneState 与只读 CollationState 的组合，场景只通过 GameStore.dispatch 发送动作。
- `CollationState`：activePuzzleId、各题 PuzzleState、去重 evidenceIds。锁定状态由 prerequisites 和已完成题/已入袋证据动态推导。
- `PuzzleState`：puzzleId、editing/solved、两段关键词选择、引用线索、结论选项、wrongAttempts、hintLevel、反馈码。
- `SaveData`：schemaVersion、contentVersion、payload、checksum。保存草稿与完成答案；恢复时重算奖励，不信任持久化奖励列表。

250ms 锁用于场景跃迁和同一表单的重复提交，不用于正常的连续选择/取消片段。答题和奖励在同一次状态跃迁中完成；完成后 SUBMIT/RESET 不再改变状态。所有层次的状态数组、对象均冻结，订阅者不能直接改写。切换场景时释放订阅与事件；同场景刷新保留当前控件焦点。

第三题守卫在 selectPuzzle 和 reducePuzzle 两处检查。缺少 EV_04 时，禁用按钮之外，直接请求切题/提交也会被拒绝。正式 UI、URL 参数、window 全局对象与快捷键均无发放 EV_04 的入口。测试夹具仅存在于 tests/，允许向纯逻辑初始化及独立测试浏览器的存档注入 EV_04。

未来其他模块的 EvidenceState、DialogueState、ChoiceState、EndingState 等仍待各自任务实现，本轮不实现镜面状态、结局或通关后续。


## 完整流程状态与恢复（2026-12-05）

GameState 增加 StoryState（nodeId、去重 visited、introChoice）；SceneId 增加 SCN_ENDING。SceneState.currentNodeId 是场景锚点，实际对话节点以 story.nodeId 为准。STORY_NEXT 与 STORY_CHOICE 只能在游戏中执行；结局选择必须再次校验 canFinish（三题+合镜+四证），不是仅凭一个布尔完成标记。镜面扫描说明、校勘总结及身份验证分别有状态层门禁。RESTART 原子恢复全局初始状态、清除连点锁并自动保存，不撤销当前游戏以外的用户文件。

存档继续使用同一 XHD_MVP_AUTOSAVE_V1 载荷，schemaVersion=1、contentVersion=C02.1 保持向后兼容；可选 storyVersion=1.0.0 严格验证新的剧情结构。读取先验JSON、版本、FNV、谜题答案、证据集合及镜面；再核对剧情节点和先决条件。旧 C02/C03 存档缺剧情时按已核验进度迁移到安全节点；剧情字段单独损坏/版本不兼容时，保留有效证据与谜题，提示“剧情进度异常”并恢复安全节点。整个存档内容版本或核心校验失败仍安全回初始状态，不在读取时自动覆盖原数据。

加载后先显示首页，点继续时按节点恢复序幕、校勘、镜面或结局；因此刷新不直接使谜题完成，也不会跳过未完成的序幕选择或终局门禁。无痕/禁用存储时降级当前页面内运行并提示；不承诺浏览器关闭后仍保存受限存储下的进度。
