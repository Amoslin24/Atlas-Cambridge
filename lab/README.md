# Merit · 剑桥成绩工作台

[我的班级](https://amoslin24.github.io/Atlas-Cambridge/lab/?space=class) · [演示班级](https://amoslin24.github.io/Atlas-Cambridge/lab/)

## 从原工作台迁移

1. 在原来录分的浏览器里打开原工作台的「我的班级」。选择「数据管理 → 下载数据备份」。
2. 打开上方「我的班级」，选择「导入或恢复备份 · JSON」。若已有班级，先在「数据管理」下载当前备份，再选择恢复。
3. 选择刚下载的 JSON（改名前的工作台备份也可使用），核对预览中的人数、记录和分数，确认后恢复。恢复会替换当前工作区。保留原备份以便核对。

各域名的本地数据独立保存，不会自动同步。演示班级使用合成数据。请勿向公开仓库提交真实学生名单、成绩或备份。清空浏览器网站数据也会移除本机恢复点。

## 语法图谱

[知识图谱](https://amoslin24.github.io/Atlas-Cambridge/lab/#grammar/A1-12) · [全级总览](https://amoslin24.github.io/Atlas-Cambridge/lab/#grammar/overview) · [教学路径](https://amoslin24.github.io/Atlas-Cambridge/lab/#grammar/paths)

在工作台点击「语法图谱」，搜索语法、例句或编号。复制链接只包含公开的教学目标。图谱和阅读教学都保留录入中的表单，返回时点左上角 Merit。分级是备课建议，考查范围和来源见图谱内的「分级与来源」。

## 验证

使用 Node.js 22.18 或更新版本，在 lab 目录运行 `node --test tests/*.mjs`。
