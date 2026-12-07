# 2026-12-07 章节正则重划分与引号标题识别

## 工程内正则重划分

- 入口：工程详情 → 整理章节 → 章节正则、卷正则 → 重新划分。
- 基于整理窗口中的当前草稿，不重新读取原始 TXT；适用于 TXT/EPUB/JSON 工程。
- 空规则使用默认识别，填写的规则替换对应默认规则；卷优先。正文以顶层段落或标题块匹配，不拆散引用等嵌套内容。
- 原正文块原样移动，保留格式、图片、备注；已有章节/卷被重新识别时沿用 ID、样式和卷装饰。原标题不匹配时保留为正文。重划分卷可能移除原卷装饰，界面明确提示。
- 结果先显示在整理草稿中，点击“应用修改”才改变工程；取消不应用。错误规则不改变草稿。
- 规则使用浏览器 JavaScript Unicode RegExp；TXT 导入仍使用 Rust regex，共同的常用规则如 `^第[0-9]+章.*$` 可通用，高级方言并不保证一致。

## 第130章及同类遗漏

原始标题 `第130章 “羊脂球”之夜！` 被“章号后以引号起始即正文”的规则排除。删除此过宽排除，保留段落边界、长度、句末句号等既有检查。完整引号标题也应识别，不能只放行带引号后缀的情况。正文负例采用带叙述及句号的真实句式；仅凭无上下文的“章号 + 引号短语”无法可靠断定是正文。

用户 TXT 原文件只读，未修改：

- 文件：`/Users/eastwood-mac/Downloads/文豪1879：独行法兰西(全本+番外).txt`
- SHA256：`60fe26a7cab501456dbbbce59a29ddd73c648b11e98b45d167170842e897d7e7`
- 使用原版 `9cec433^:src-tauri/src/txt.rs` 与修改版分别解析同一文件。临时验证驱动位于 `/tmp/epub-heading-verification/`，不包含小说副本。
- 命令：`rustc --edition 2024 /tmp/epub-heading-verification/check.rs --extern "regex=$REGEX_LIB" -L dependency=src-tauri/target/debug/deps -o /tmp/epub-heading-verification/check`（REGEX_LIB 为现有构建的 libregex rlib），然后运行该程序，参数为上述 TXT 路径。
- 编译和程序均退出 0；有未使用函数警告。
- 原始输出摘要：`before=1015 after=1052`、`chapter130 before=false after=true`、`numbered_heading_lines=1049`、`before missing=37`、`after missing=0: []`。
- 候选标题独立提取自以“第 + 阿拉伯数字 + 章”起始的独立行，比较前先 trim。覆盖全部 1049 个编号标题；1052 是解析出的全部章节项，不仅是编号章。不宣称已经人工逐章核对全文。

## 检查

- 修改前前端回归：6 个新增断言失败；整理窗口管理模式缺少规则控件的测试失败。
- 修改前 Rust：第130章及完整引号标题测试分别失败（预期3/2章，实际2/1章）。
- `npm test`：26 文件，117 测试通过，退出0。
- `npm run build`：通过，退出0；Vite 提示存在大于500KB的 bundle，不阻塞构建。
- `cd src-tauri && cargo test --test txt`：12 测试通过，退出0。
- React/happy-dom 实际点击测试覆盖预览不应用、确认后两章、无效规则保留草稿、取消不应用。
- 未打包或安装桌面应用，未直接修改用户已有工程数据。

## 恢复

变更已使用 Git 独立提交；可通过 `git revert <对应提交>` 撤销。原 TXT 无需恢复；工程重划分尚在草稿时可直接取消，应用后保存前可重新打开未改动的工程（注意放弃未保存改动）。
