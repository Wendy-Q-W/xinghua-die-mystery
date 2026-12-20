# 角色透明合成

2026-12-05。把七张已有 Gemini 立绘交给 OpenAI ImageGen 内置工具逐张去白底。原始 WebP 仍保留。对结果检查主体、透明背景和水墨软边，再统一缩放并编码为 384×572 的 RGBA WebP。处理以原画为参考，局部像素可与原图不同。导出记录含每张 ImageGen 输出和运行文件的 SHA256。

同一个场景画面中，松江古籍馆、校勘陈列、递镜静物和晚明茆龛分别作为对应对白的背景，透明人物叠在前景。递镜时人物靠右，完整铜镜在左。揭晓后人物靠左，留出晚明陈设。插画和人物为同一画面内的两个独立元素。正文和按键排在画面外。图片失败时单独收起损坏图层。

## 验证

严格类型检查、127 项单元测试与生产构建通过。Playwright 共 164 项，162 项通过，0 项失败，2 项未运行，四个视口均以实际控件完成主线通关。原公开试玩站已更新至第 3 版。匿名访问核对新版首页脚本与七张立绘，文件哈希均与本地生产构建一致。

## ImageGen 提示词

Use case: background-extraction. Take the attached completed watercolor game portrait as the exact source. Remove only the surrounding white paper field and export one PNG portrait on a genuinely transparent alpha background. Keep the exact source identity, face, gaze, expression, hairstyle, traditional or modern clothing, pose, hands and objects, crop, framing, palette, and texture; do not redesign, retouch, add texture, alter white highlights on skin, garments or gloves, or add drop shadow. Preserve individual ink wisps and the soft original watercolor fade at the lower edge using partial alpha. Retain the original tall 848:1264 canvas ratio, relative subject size and position. No solid matte, backdrop, simulated checkerboard, text, or props added. Do not redraw the painting; this is a precision source cutout.
