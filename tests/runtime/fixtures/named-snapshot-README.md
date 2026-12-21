# 命名快照测试样本

`named-snapshot-gui.json` 和 `named-snapshot-gui-origin.json` 均由合成的双层视图生成，后者还携带一份合成原件。两份文件都经过浏览器快照导入和导出。

在根目录运行 `npm run build:core`，再运行 `node tests/runtime/named-snapshot-cli.test.mjs`，核对快照摘要、预览、写入、输出路径和输入文件完整性。
