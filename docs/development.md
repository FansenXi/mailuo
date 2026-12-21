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

1. [App](../apps/web-react/src/App.tsx) 连接页面、项目会话和各编辑器。[画布工具](../apps/web-react/src/useCanvasTools.ts)管理选择、移动、建点和连线的互斥状态。空间画布按[取景](../apps/web-react/src/spatial/interaction/canvas-framing.ts)、[投影](../apps/web-react/src/spatial/interaction/canvas-projection.ts)、[拾取](../apps/web-react/src/spatial/interaction/canvas-picking.ts)划分职责，标题测量和绘制共享尺寸规则。
2. [字段表单](../apps/web-react/src/useFieldEdits.ts)处理输入法、校验、焦点和取消。[输入队列](../apps/web-react/src/useLiveEdits.ts)按会话、目标和序号跟踪待写入的值。同一条记录在不同图中的位置分别归各自的显示对象。
3. [历史管理](../apps/web-react/src/useWorkspaceHistory.ts)接收[命令或已确认的提交计划](../apps/web-react/src/edit-request.ts)，统一处理提交、撤销、重做和工作区更新。回执丢失时，[恢复检查](../apps/web-react/src/edit-recovery.ts)在请求前和接收结果前核对会话、选区、草稿及输入序号。用户在等待时继续输入，旧回执无权清空新草稿。
4. 桌面、浏览器和 [CLI、MCP](../tools/project-client/README.md) 共用[本机项目服务](../tools/local-project-server.mjs)。[请求校验](../tools/project-edit-requests.mjs)和[操作规划](../tools/project-edit-plans.mjs)生成待提交变更，[会话管理](../tools/local-project-authority.mjs)检查版本并提交。[工作区命令](../packages/workspace-commands/src/)通过公共入口导出，内部模块直接依赖各命令的实现。
5. [项目文件](../packages/project-files/README.md)负责读写、冲突检查和备份。[数据包](../packages/package-io/src/)负责工作区导入和关系重建。[视图](../packages/view-engine/src/)保存图层和显示选择，[投影](../packages/projection-engine/src/)根据共享记录、关系和当前视图生成画面。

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
npm run test:browser -- test-results/first
npm run test:browser -- test-results/second recovery editing
node tests/browser/journeys/run.mjs displaycompat test-results/single 1440
```

[浏览器验收清单](../tests/browser/journeys/suite.mjs)与持续集成共用。省略组名时运行全部分组。单条流程失败后继续执行其余流程，最后返回失败状态。每条流程在独立的项目目录中启动，输出目录按流程名和窗口宽度保存截图、步骤与错误。`runs.json` 汇总每条流程的退出状态。

| 分组 | 重点检查 |
| --- | --- |
| `projects` | 创建、退出、重开、大纲复用、Agent 审阅、离线分享 |
| `recovery` | 回执丢失、草稿保留、输入被拒、连续输入与撤销 |
| `editing` | 字段、建点、连线、跨图剪切、合并与图层编辑 |
| `space` | 滚轮逐层阅读、返回、相机复位、拖动、密集连线标号 |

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
