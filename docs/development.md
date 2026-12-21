# 开发与测试

## 从源码运行

安装 Git、[Node.js](https://nodejs.org/) 24 和 npm。

```sh
git clone https://github.com/FansenXi/mailuo.git
cd mailuo
npm ci
npm start
```

构建完成后，在浏览器打开终端显示的地址，默认为 [127.0.0.1:5180](http://127.0.0.1:5180/)。按 `Ctrl+C` 停止服务。下文的命令均在仓库根目录执行。

服务默认将项目和访问凭据保存在用户主目录的 `.mailuo/projects`。备份完整项目用「下载副本」导出 `.mlproj` 文件。只公开选定内容用[「分享交互图」](#交互图分享)。请勿分享整个数据目录。

测试时可在启动前将 `MAILUO_SERVICE_ROOT` 指向独立的空目录，避免改动日常项目。将 `MAILUO_SERVICE_PORT` 设为 `0` 可由系统分配端口。

## 一次编辑经过的模块

1. [页面入口](../apps/web-react/index.html)加载 [main.tsx](../apps/web-react/src/main.tsx)。React 将 [App](../apps/web-react/src/App.tsx) 挂载到 `#root`。界面由 TypeScript、TSX 和 [CSS](../apps/web-react/src/style.css) 编写，空间画布使用 Three.js。Vite 构建页面和示例资源。
2. [项目服务](../tools/local-project-server.mjs)只监听本机。桌面、浏览器、[CLI 和 MCP](../tools/project-client/README.md) 通过项目会话提交修改。开发完整编辑功能要启动项目服务，单独预览静态页面无法验证项目读写。
3. [数据模型](../packages/core-model/src/)定义记录、关系、角色和判断。[工作区命令](../packages/workspace-commands/src/)组织变更。[视图](../packages/view-engine/src/)保存图层和显示选择，[投影](../packages/projection-engine/src/)生成画面。记录内容在多张图中共享，某张图里的位置和连线显示范围归这张图管理。
4. [项目文件](../packages/project-files/README.md)负责读写、冲突检查和备份。[数据包](../packages/package-io/src/)负责工作区导入和关系重建。

## 验证

[编辑器回归](../.github/workflows/mailuo-regression.yml)在拉取请求和主分支推送时运行。内核与浏览器使用独立的构建目录。本地运行时请顺序执行 `npm test` 和 `npm run build:project`，两个命令都会重写 `dist`。浏览器验收失败时保留步骤和截图三天。

| 命令 | 检查范围 |
| --- | --- |
| `npm run build:project` | 编译内核、检查前端类型并构建站点 |
| `npm test` | 重新编译内核，运行编辑器回归测试，跳过和待办项均会导致失败 |
| `node tests/integration/semantic-newton.mjs` | 编译内核后，用六份新旧项目检查关系合并、引用、保存和重开，保留旧文件中已有的诊断 |
| `npm run test:data` | 使用 Python 3 检查数据迁移和领域包工具 |
| `npm run test:performance` | 单独运行性能测试 |

浏览器测试使用构建后的站点和临时项目目录。安装 Edge，或将 `MAILUO_EDGE` 设为 Chromium 可执行文件的绝对路径。下面的命令把操作记录和截图写到新的输出目录。重复运行时请更换目录名。

```sh
npm run build:project
node tests/browser/journeys/run.mjs displaycompat test-results/first 1440
```

## 桌面客户端

[Windows 构建和验收流程](../.github/workflows/mailuo-client.yml)在 Linux 上下载固定版本的 Electron，核对摘要后生成 MSI。两个独立的 Windows 环境检查安装、项目读写、修复、卸载和重装。安装测试会实际修改当前用户的程序和快捷方式，请在临时账户中运行。

[图标源文件](../apps/web-react/src/brand/)按显示尺寸分为三档。16、20 像素使用两层轮廓，24 到 48 像素保留主要节点，64 像素以上使用完整图案。网页图标跟随背景切换明暗。[桌面构建](../desktop/icons.mjs)通过 `rsvg-convert` 直接渲染各档图标，Windows 窗口、可执行文件和安装程序共用同一组图像。

[安装验收脚本](../desktop/verify-windows.ps1)检查安装包与程序的发布者是否一致。设置 `MAILUO_WINDOWS_PUBLISHER` 后，两者都必须有 Windows 信任的有效签名、时间戳和匹配的证书主体。未配置发布者时允许两者都未签名。发行文件的 GitHub 签名用于独立核验下载内容，不能改变 Windows 的发布者提示。

## 大纲中的同名记录

预览按去除首尾空白后的完整名称匹配已有记录和本次大纲。默认分别新建。选择复用时，多个已有候选须逐项指定。若只有大纲内重名，后续项可引用首项。「此项目不再提示」把默认选择保存在本机，键为项目 ID。下次遇到重名可点「更改」重新设置，取消导入不会写入偏好。

`topic.outline` 的每项始终创建独立的节点显示。仅当 `reuse: true` 时，`recordId` 引用已有或本批前面创建的记录，保留它的类型、字段和笔记。整份大纲一次提交、一次撤销。回归用例见 [outlinereuse](../tests/browser/journeys/outlinereuse.mjs)。

## 交互图分享

在当前视图打开「项目文件 → 分享交互图」，选择图层和节点，预览后下载 HTML。接收者可用浏览器离线打开、搜索、沿入口深入、按来路返回。文件是导出时的快照，修改原项目后需要重新导出。

分享默认选中可见层中未被折叠隐藏的节点。节点名称和图层名会公开，记录说明和笔记分别勾选。关系只保留本处选中且参与者完整的判断。跨层关系可从详情跳到对应节点。图中重复出现的同一记录可以逐处排除。导出使用独立的数字编号，不附加项目文件、原始资料、附件或编辑历史。已选文字中的敏感信息仍须作者在预览时核对。

[投影测试](../tests/runtime/reader.test.mjs)核对字段与范围。[浏览器验收](../tests/browser/journeys/readingexport.mjs)核对逐层阅读、预览与下载一致性，在断网的新浏览器上下文读取下载文件。
