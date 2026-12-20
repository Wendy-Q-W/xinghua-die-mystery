# 《杏花牒：残页疑云》合镜追忆状态机设计 (Mirror State Machine)

`STATE_INIT` --(dist <= 4.5%)--> `STATE_SNAPPING` --(300ms)--> `STATE_SCANNING` --(foundHotspots === 3)--> `STATE_SOLVED` --> `STAGE_3_VERDICT`


## C03 已实现状态（2026-12-04）

沿用 STATE_INIT → STATE_SNAPPING → STATE_SCANNING → STATE_SOLVED。TICK 必须 elapsedMs>=300；HIT 只在扫描期生效，三处不同热点才完成。重复命中、未知热点、镜光外点击不改变状态。未完成时 RESET 回初始几何并保留降低动画偏好。完成锁定进度并只产生一次 NODE_204；继续按钮将既有校勘 activePuzzleId 指向第三题，对应原设计的执笔验证阶段，不提前实现终局。

MirrorState 与 CollationState 在同一次 GameStore 通知中更新。存档同一校验载荷增加可选 mirror 与 evidenceOrder 字段，兼容既有 C02 存档；镜面状态、几何、线索唯一性、完成事件、前置题及奖励完整性均校验。中途刷新可恢复镜光、线索及偏好；在吸附期恢复时重新等待300ms。C02老存档或独立旧测试夹具无 mirror 字段时从初始镜面开始。FNV用于损坏检测，不是反作弊认证。
