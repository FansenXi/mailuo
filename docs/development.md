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

## 工作区分工

[App](../apps/web-react/src/App.tsx) 显示首页时就启动[工作台](../apps/web-react/src/workbench/Workbench.tsx)加载。模块完成求值后可直接渲染，只有打开项目时模块仍在加载才显示等待画面。生产版[首次操作验收](../tests/browser/journeys/firstopen.mjs)分别检查工作台已就绪和加载中两种情况，核对新建请求只发一次。工作台组合工具栏、画布和面板。每次渲染按下表顺序组装数据和操作。功能模块声明自己读取的输入，组装函数负责连接它们。

| 入口 | 职责 | 典型改动 |
| --- | --- | --- |
| [工作区状态](../apps/web-react/src/workbench/useWorkbenchState.ts) | 保存随工作区存活的会话、选区和草稿 | [记录草稿](../apps/web-react/src/workbench/records/useRecordsState.ts)在关闭面板、切换图层后仍可继续编辑 |
| [当前视图](../apps/web-react/src/workbench/useWorkspaceModel.ts) | 从工作区和选区计算图层、路径、投影与可用操作 | [阅读范围](../apps/web-react/src/workbench/reading/useReadingPlan.ts)决定哪些显示进入画布 |
| [编辑操作](../apps/web-react/src/workbench/useEditOperations.ts) | 连接字段输入、拖动、关系选择和项目会话 | [批量移动](../apps/web-react/src/workbench/canvas/createBatchPosition.ts)在提交前核对选区 |
| [跨面板操作](../apps/web-react/src/workbench/useWorkspaceActions.ts) | 协调多个编辑器参与的操作 | [搜索定位](../apps/web-react/src/workbench/search/useSearchSelection.ts)处理未完成的输入并定位具体显示 |

[空间画布](../apps/web-react/src/spatial/interaction/SpatialCanvas.tsx)组装渲染层。[手势](../apps/web-react/src/spatial/interaction/useCanvasGestures.ts)负责绑定和释放输入事件，[阅读相机](../apps/web-react/src/spatial/interaction/useReadingCamera.ts)选择要看的节点和图层。[取景计算](../apps/web-react/src/spatial/interaction/camera-framing.ts)根据锚点、画幅和遮挡求出距离与平移量，[相机控制器](../apps/web-react/src/spatial/interaction/CameraRig.ts)执行移动。[帧发布](../apps/web-react/src/spatial/interaction/useFramePublication.ts)在新视图实际绘出后更新可交互状态。拾取、关系编号和导出共用[标签坐标](../apps/web-react/src/spatial/interaction/label-contracts.ts)。

[工作区变更](../apps/web-react/src/workspace-changes.ts)按两份已校验的工作区比较记录、来源、关系、类型和显示顺序。投影、引用名称和画布共享同一组变更。只有保留了不可变数据的版本可以复用。访问可编辑的原始副本后，复用依据随之失效。[类型检查](../packages/core-model/src/schema-identity.ts)要求旧定义按原序保留，新增类型不能覆盖旧 ID。符合条件时，已通过校验的旧记录和关系仍可复用。修改名称字段、记录类型或所在图层会使相关引用标签失效，所有标签汇总后再给重名项编号。

[场景管理](../apps/web-react/src/canvas-scene-store.ts)按画布会话保存最近发布的布局。React 订阅完成的画面，选择只改变高亮，折叠、搜索和临时显隐在同一份布局上重新筛选。正在计算的排布会采用发布时最新的可见范围。阅读顺序预览使用临时坐标，既不写回项目，也不替换作者的排布。切换会话时释放对应的排布线程和坐标。

[面板索引](../apps/web-react/src/workbench/project/workspace-catalog.ts)按工作区版本和视图生成。校验、显示绑定、引用名称和目录统计在循环中设检查点。累计用时达到 5 ms 后，交互路径在下一个检查点让出主线程，恢复时检查当前画布是否仍需要这次计算。5 ms 是调度目标，单次复制、排版和浏览器调度仍可能耗时更长。同步读取也运行相同的校验和投影逻辑。

校验器、面板和画布各自持有独立的查找表，只有深度冻结的行可以共享。校验器为每次读取固定起点，较早完成的新版不会被晚到的旧版替换。面板用显示 ID 查找当前图中的节点，阅读、选择和图层计数共用同一份索引。建立目录时同步记录子主题顺序和折叠状态。选中节点后，阅读和主题工具按显示 ID 查找父子节点，邻接判断只查所在层的连线。画布按本次投影的线段查找关系，同一关系的多个分支共用一次查询。只有完整结果可供 React 读取。

图层目录按节点显示和关系显示各自的图层归属分组。同一条记录出现在多个图层时分别保留，层内顺序和重名编号跟随原始显示顺序。排布模式与目录共用这份分组。修改文字时重新计算名称和关系上下文。只有编辑模式下的固定高度行允许浏览器跳过屏幕外的绘制，弹出菜单和展开内容独立排版。

每个已发布的布局可以保留一份独立的图层坐标和关系位置。复用前要比对本层全部记录的位置、聚合节点顺序和本层成员。标签避让和跨层优化仍按当前布局重新计算。

[生产构建](../apps/web-react/vite.config.ts)把布局线程和主线程放在同一个模块图中，两者共用一份 ELK 文件。线程不可用时由主线程计算。[浏览器回归](../tests/browser/journeys/solvertransfer.mjs)分别走两条路径，比对资源地址、节点位置和导出的项目。

## 一次编辑经过的模块

[画布连线](../apps/web-react/src/workbench/relations/createLinkDrawing.ts)查询候选时，比对同一次服务端读取的版本与工作区摘要。直接提交后按请求生成的关系 ID 查找结果。新连线与默认类型偏好在同一次历史操作中提交，视图只追加新线和分支。

1. [项目会话](../apps/web-react/src/workbench/project/useSessionState.ts)区分当前显示的视图和已提交的工作区版本。仅切换视图时保留编辑版本。安装提交结果时同步更新版本和工作区引用，后续操作在 React 重绘前也能读到新内容。
2. [字段表单](../apps/web-react/src/useFieldEdits.ts)处理输入法、校验、焦点和取消。[输入队列](../apps/web-react/src/useLiveEdits.ts)按会话、目标和序号跟踪待写入的值。同一条记录在不同图中的位置分别归各自的显示对象。
3. [历史管理](../apps/web-react/src/useWorkspaceHistory.ts)接收[命令或已确认的提交计划](../apps/web-react/src/edit-request.ts)，统一处理提交、撤销、重做和工作区更新。回执丢失时，[恢复检查](../apps/web-react/src/edit-recovery.ts)在请求前和接收结果前核对会话、选区、草稿及输入序号。用户在等待时继续输入，旧回执无权清空新草稿。
4. 浏览器和桌面端共用[编辑契约](../apps/web-react/src/project-edit-contracts.ts)。[项目客户端](../apps/web-react/src/project-service.ts)在直接提交前[核对工作区](../apps/web-react/src/project-edit-baseline.ts)，将请求与[原始预览](../apps/web-react/src/project-edit-plans.ts)绑定。正常提交和回执恢复共用[结果核对](../apps/web-react/src/project-edit-verification.ts)。
5. 浏览器、桌面端与 [CLI、MCP](../tools/project-client/README.md) 共用[本机项目服务](../tools/local-project-server.mjs)。[会话管理](../tools/local-project-authority.mjs)在队列内核对版本和权限，再分派[记录](../tools/project-record-previews.mjs)、[关系](../tools/project-relation-previews.mjs)、[视图](../tools/project-view-previews.mjs)或[内容与类型](../tools/project-content-previews.mjs)预览。[预览存储](../tools/project-preview-store.mjs)按客户端和操作保留有效预览，提交时由[工作区命令](../packages/workspace-commands/src/)重新核对基准版本。
6. [项目文件](../packages/project-files/README.md)负责读写、冲突检查和备份。[数据包](../packages/package-io/src/)负责工作区导入和关系重建。[视图](../packages/view-engine/src/)保存图层和显示选择，[投影](../packages/projection-engine/src/)根据共享记录、关系和当前视图生成画面。

[历史会话](../packages/workspace-commands/src/workspace-history.ts)负责预演、提交和恢复。[历史状态校验](../packages/workspace-commands/src/history-state.ts)检查操作、撤销链和重做链。[回执索引](../packages/workspace-commands/src/history-receipts.ts)处理重复请求，只有经过验证并深度冻结的同一组回执才能复用前缀。

[草稿规则](../apps/web-react/src/workbench/drafts/createDraftStatus.ts)分别决定能否执行历史操作、替换选区、操作文件，以及退出时是否提示。比如浮窗中未保存的文字需要在退出时保留，但仍允许用户在画布上选中其他记录。修改这些规则时同步核对[草稿组合测试](../tests/runtime/workbench-draft-status.test.mjs)。

[项目服务](../apps/web-react/src/project-service.ts)在提交或重新核对回执时持有写入锁。[文件操作](../apps/web-react/src/ProjectFileControls.tsx)订阅同一把锁，下载和写回在版本确认前不可用。准备文件期间仍要校验会话、版本和草稿，防止导出过程中发生的修改被误标为已保存。

[切换选区](../apps/web-react/src/workbench/navigation/createSelectionGuard.ts)时，画布与搜索共用同一套草稿确认和过期检查。等待写入期间切换项目、改选同一记录的另一处显示或发起新搜索，都会使旧请求失效。[恢复协调器](../apps/web-react/src/workbench/drafts/useRecoveryActions.ts)核对回执并决定何时恢复队列。字段、批量编辑、位移、专题和图层各自恢复自己的输入。

[工作区权限](../apps/web-react/src/workbench/project/createAvailability.ts)决定当前图层是否允许编辑。[画布操作条件](../apps/web-react/src/workbench/canvas/createCanvasAccess.ts)在此基础上区分新建主题与修改已有选择。菜单和快捷键使用[同一组命令](../apps/web-react/src/workbench/canvas/createCanvasCommands.ts)。重命名提交前由[记录编辑](../apps/web-react/src/workbench/records/createCanvasRename.ts)复核字段和所选显示，[画布焦点](../apps/web-react/src/workbench/canvas/useCanvasFocus.ts)只在投影就绪、用户还未转向其他控件时恢复。

### 连续编辑

字段、画布建点和拖动共用输入队列。同一次聚焦中，尚未发送的相邻字段值可以合并。切换对象、输入法组词、重试、增删操作各自保留顺序。已发送的写入要等服务核对，期间到达的新输入先显示。服务在核对回执期间保留原工作区和写入锁。新输入和回车交接共用一次绘制机会。每次让出主线程再恢复时，只等待当时的输入帧，避免打字让同一步计算无限期延后。

[画布更新](../apps/web-react/src/visibility-plan.ts)比较显示、关系和端点。已校验且无错误的关系前缀可以复用。变化的部分连同它引用的端点走同一套完整投影逻辑。校验失败时回到全图诊断。隐藏节点和折叠分支同样计入排布。

[目录与画面准备](../apps/web-react/src/workbench/project/useCatalogState.ts)共用计算时间片。大图中原有点击目标仍然有效且计算量受限时，[画布状态](../apps/web-react/src/canvas-scene-store.ts)在 React 安装工作区前准备一份候选画面。只有工作区、视图、会话、面板数据和可见范围全部匹配时才能接收它。准备期间不会改变已显示的坐标、相机或点击目标。

[三维画布](../apps/web-react/src/spatial/interaction/CommittedScene.tsx)只在场景、相机或渲染设置变化时接收外层更新。输入框改字时，表单可以独立刷新。画布自己的尺寸变化、上下文恢复和动画仍可触发绘制。建点名称由输入框管理。每次改名同步更新草稿序号，让未完成的文件和样式操作检查到新输入，打开和关闭草稿时再通知工作台。

相机初始化、调整窗口和再次适配时使用画布实际的 CSS 尺寸，保留小数像素。相机控制器同时设置宽高比和视口偏移，渲染器只调整绘图缓冲区，避免同一个点击在不同排布时序下落在两处。自动取景仍按可用的整像素和标题留白计算观察距离，侧栏边缘的小数部分不会改变初始缩放。

新增记录的回执可能早于排布结果。若画布仍沿用同一视图的可交互投影，且选中的新记录尚无显示位置，[画面选择](../apps/web-react/src/spatial/presentation-frame.ts)保留上次完整画面，由待提交标记显示落点。点击和拖动继续使用当前处理函数。排布完成、切换视图或图层、进入阅读、改选已有对象时，画布使用最新状态。

手动图层的坐标齐全且无需标签避让时，增删、移动节点或修改连线只需重排受影响图层的汇聚点。同层较早放置的汇聚点会挤占后续位置，因此必须按完整排布的顺序重算整层。其他层保留原坐标。

首次打开需要后台排布的视图时，主线程准备图数据，排布线程同时加载算法。正式发送任务前再核对请求是否仍然有效。工作量超过预算时，[排布通道](../apps/web-react/src/canvas-layout-channel.ts)只保留一项正在计算的任务和一项最新请求。首帧传完整排布参数，随后按线程已完成的任务编号传变更，按键和顺序还原坐标。线程不可用时在本地排布。只有最新请求能发布画面，已接受的写入仍按原顺序完成。

首轮排布返回至少 4,096 个投影节点时，[坐标传输](../apps/web-react/src/canvas-layout-buffer.ts)先核对显示顺序和汇聚点成员。核对通过后，线程转移独立的双精度坐标数组和渲染顺序数组。接收端从原任务恢复 ID 和成员，保留原有查找表的迭代顺序。无法满足这些条件时直接传完整结果。后续任务只传有变化的坐标和顺序。

文档修订号与可见范围共同决定当前画面是否可用。切换阅读与编辑、显示图层或展开主题时，即使文档未变，相机也只按新范围取景。已完成的排布仍可复用。

同一视图内修改字段或连续追加时，画布直接核对当前画面与最新工作区。原有图层、坐标、对象绑定和可见范围仍有效时，读者可以继续操作原画面，新节点用临时标记衔接到第一帧。删除、重绑或切换视图时禁用过期的点击目标。画面更新完成后才允许导出。完整画面和下一次输入的等待时间分开记录。

## 浏览器中的回执校验

工作区 JSON 长度达到 256 Ki 个 UTF-16 码元时，编辑会话用一个专用 Worker 保存当前工作区的私有副本。首次打开时传入与冻结对象对应的完整文本。后续每次写入，主线程先检查回执、修订号和增量格式，保留未改变的对象，再把同一增量发送给线程。线程只对自己从相同基线还原的内容做 JSON 编码、UTF-8 转换和 SHA-256 计算，返回任务号和摘要。主线程核对摘要和投影，通过后才确认写入。启动失败、超时或者基线不匹配时在本线程校验，摘要不符时沿用完整快照回读流程。会话更换或关闭时终止旧线程。

线程保存当前工作区和[上一轮的编码块](../apps/web-react/src/workspace-byte-blocks.ts)。打开项目时准备编码块，大数组每 128 行一块。仅当每一行的引用和顺序都保持不变时才复用。常驻编码内容最多 32 MiB，行引用和校验时的临时缓冲区另计。每次校验仍对完整字节序列计算摘要。

小项目直接在本线程校验，避免启动线程。命名框先接收输入，首次尺寸和待保存标记的文字位置在浏览器绘制前由 ResizeObserver 调整。

## 本机编辑会话

本机服务打开项目时，先核对资源清单、长度和摘要，再解析并校验工作区。首次建立紧凑历史时，可以直接采用本次读取并深度冻结的 V3 工作区。校验结果按对象身份关联，复制对象、普通可编辑结果和旧格式仍需独立捕获。历史校验会重新检查冻结状态和 JSON 约束，按实际内容计算摘要。生成规范校验和时，文件读取器和历史模块验证过的不可变数据都能复用已有编码。整组复用要求各行身份和顺序都相同，尾部不足一组时按单行判断。

普通编辑在冻结的最终工作区上做完整性检查。若显示只追加节点或连线，旧绑定不变，视图只诊断新增绑定。旧连线或导航已经指向新增节点时，必须重新比较两份完整诊断。连线偏好与图数据一同提交时，偏好先单独检查，再校验最终工作区。

[紧凑历史写入器](../packages/workspace-commands/src/history-wire.ts)记录工作区在本次序列化结果中的起止位置。回执只使用同一不可变对象对应的已完成文本，并据此计算 UTF-8 摘要。没有精确匹配、文本已释放或存在继承的序列化钩子时，服务重新序列化。

本机服务为有序文本和规范编码分别计算校验和。文本超过 33,554,432 个 UTF-16 代码单元，或规范编码超过 32 MiB 时，[分块计算](../packages/workspace-commands/src/history-stream.ts)直接读取不可变字符串或私有字节片段。每批处理约 104 万个代码单元或字节，随后让出事件循环。字符串分块保留完整的 Unicode 代理对。外部传入的可变缓冲区仍在首次等待前捕获。已提交的会话按原有顺序复用文本块，块索引最多 512 项。超出工作线程的字节上限后，服务仍可分块计算，不必为每个修订拼接一份完整字符串。缓存仍按原预算计费。

撤销、重做和取消一组输入时，历史管理保留当前项目的字段删除提醒偏好。偏好未改变目标内容时，直接返回已校验的不可变快照，下一笔编辑可以沿用其校验结果。真正改变偏好时创建新对象。

本机服务进程只保留一代已验证的工作区。普通历史图的预算为 64 MiB，大型紧凑会话按序列化长度估算工作集，上限取 V8 堆上限的四分之一和 512 MiB 中的较小值。实际准入还要扣除磁盘映像、撤销栈和工作区对象的占用。这个预算只约束常驻历史，执行命令、校验和导出时的峰值另计。每次发布仍校验磁盘上的依赖文件。

切换项目或离开页面时，客户端用 `POST /api/sessions/{id}/disconnect` 释放自己的焦点和预览。最后一个客户端退出后，服务在写入队列末尾释放工作区。浏览器保留页面和写入结果待核对时，客户端继续有效。断网和进程强制退出可能使通知无法送达。

## 验证

[编辑器回归](../.github/workflows/mailuo-regression.yml)在拉取请求和主分支推送时运行。内核与浏览器使用独立的构建目录。本地运行时请顺序执行 `npm test` 和 `npm run build:project`，两个命令都会重写 `dist`。浏览器验收失败时保留步骤和截图三天。

| 命令 | 检查范围 |
| --- | --- |
| `npm run build:project` | 编译内核、检查前端类型并构建站点 |
| `npm test` | 重新编译内核，运行编辑器回归测试，跳过和待办项均会导致失败 |
| `node tests/integration/semantic-newton.mjs` | 编译内核后，用六份新旧项目检查关系合并、引用、保存和重开，保留旧文件中已有的诊断 |
| `npm run test:data` | 使用 Python 3 检查数据迁移和领域包工具 |
| `npm run test:performance` | 单独运行性能测试 |

浏览器测试使用临时项目目录。`build:acceptance` 先构建交付站点 `dist`，再构建带三维诊断探针的 `dist-acceptance`。桌面打包只读取前者。`productdiagnostics` 用交付站点检查带调试参数的正常阅读，其余需要画布内部坐标的流程使用验收站点。安装 Edge，或将 `MAILUO_EDGE` 设为 Chromium 可执行文件的绝对路径。下面的命令把操作记录和截图写到新的输出目录。重复运行时请更换目录名。

```sh
npm run build:acceptance
npm run test:browser -- test-results/first
npm run test:browser -- test-results/second recovery editing
node tests/browser/journeys/run.mjs displaycompat test-results/single 1440
```

### 冷启动和大型项目对照

先分别在两个版本中执行 `npm run build:project`，再从同一份[测试程序](../tests/browser/scale/run.mjs)运行下列命令。将最后一个参数换成要测试的仓库目录。每次指定新输出目录。使用系统 Chromium 时将 `MAILUO_EDGE` 设为浏览器可执行文件的绝对路径。

```sh
node tests/browser/scale/run.mjs test-results/cold blank 0 .
node tests/browser/scale/run.mjs test-results/sparse 3000 12 .
node tests/browser/scale/run.mjs test-results/dense 3000 48 .
MAILUO_MEASURE_MEMORY=1 node tests/browser/scale/run.mjs test-results/memory 3000 48 .
```

内存组在打开、第三次改名、重做、第二次建点和连线后单独采样。`results.json` 中的 `before` 和 `live` 分别记录强制回收前后的页面主线程 V8 堆，单位为字节。Linux 上另记录 Chrome 列出的各进程按比例分摊共享页后的常驻内存总和 `pss.bytes`，以及实际采到和列出的进程数。采样最大值只代表这几个时点。强制回收会改变后续操作的时序，耗时对照须另跑一轮，关闭内存采样。

每次运行使用独立的浏览器和临时项目服务。服务在独立的工作线程运行，避免历史写入阻塞发送下一次输入的测试脚本。空项目从首页直接创建第一个节点。后两组固定记录总数，改变当前图层的节点数，依次改名、撤销、重做、建点、连线并核对下载结果。比较时核对输入摘要和浏览器版本，交替运行，避开并行构建与测试。每项用时从浏览器输入事件计到目标状态出现的首个动画帧回调。编辑检查新内容和写入状态，连线检查命名窗口可操作且画布已更新。截图和下载校验在计时之外。`results.json` 还保留请求起止时间和响应体积。

### 连续输入与提交耗时

在同一环境交替测两个生产构建。下面的命令分别测浏览器何时能继续输入，以及本机项目服务完成写入所需的时间。

~~~sh
node tests/browser/scale/continuation.mjs test-results/input . 3000 10 chain
node tests/browser/scale/last-layer.mjs test-results/directory .
node --expose-gc tests/browser/scale/kernel.mjs . 3000 10 chain 0
~~~

[连续输入](../tests/browser/scale/continuation.mjs)从首页打开项目，连续输入六个字，再依次点击三个落点、命名并按回车。每个事件都要等编辑控件可用，再记录浏览器处理下一项任务或真实输入的较早时间。最后一次计时完成后再请求截图，最终下载副本核对新节点的名称、位置和关系，并逐项比对编辑前已有的全部节点显示和连线显示。该指标与画布完成更新、历史落盘分别统计。

出现延迟峰值时，可用同一流程单独采样。将环境变量 `MAILUO_TRACE_CPU` 设为 `1`，输出的 CPU 采样与事件通过 `navigationStart` 对齐。采样时间以微秒计，除以 1,000 后减去 `navigationStart × 1,000`，即可与输入时间比较。`marks` 记录事件生成和分发时间，`frames` 记录长动画帧，`resources` 记录提交路径尾段、请求开始、响应开始和结束、字节数。可另设 `MAILUO_TRACE_SLOWDOWN=4` 观察较慢 CPU 上的调用链。采样和降速的结果不能混入常规性能对比。

设置 `MAILUO_CLICK_ON_RECEIPT=1` 可以单独复现提交和点击相撞的情况。脚本建立第一个节点后移动鼠标，收到该次真实 HTTP 响应头时立刻按下、松开，继续填写第二个节点。脚本不会拦截或改写响应。调试时对照第二次点击与 `responseEnd` 的时间差、相交的长任务以及对应的采样栈。响应头到达不等于主线程已完成处理。

设置 `MAILUO_PROBE_NEXT=1` 时，第三次回车后立即点击第四个位置，实际输入后取消。下载副本只能包含前三个新节点。所有模式都在 `available` 单列控件可用时刻，`trace` 仍等到主线程能处理下一项任务或真实输入，两者分开统计。

设置 `MAILUO_EARLY_CLICK=1` 会同时启用第四次落点。驱动端发出回车后约 12 ms 就点击下一处，不等浏览器确认按键已处理。可与 `MAILUO_CLICK_ON_RECEIPT=1` 合用，此时第二个落点仍由响应头触发。每轮核对四次可信点击、三次可信回车、四次聚焦的先后顺序和下载内容。`timings` 中的 `gap` 为浏览器实际收到的事件间隔，`handled` 和 `focused` 从回车起算到处理下一次点击、命名框获得焦点。`queued` 和 `accept` 分别从点击起算到处理点击和聚焦。时间单位为毫秒。

先运行 `npm run build:core`，再运行 `node tests/browser/scale/rebuild.mjs` 对照增量更新与完整重建。脚本在子线程执行实际摘要模块，对 3,000 条记录分别显示 12、48 和全部记录，对 10,000 条记录显示 48 条，依次修改名称、位置、节点、关系与可见范围，包括追加连线和删除同一连线，再恢复原始数据。每一步从独立 JSON 重新打开，比较工作区、关系投影、布局和两类画面。首轮坐标用可转移缓冲区还原。后续排布输入和结果分别执行增量编码、结构化克隆和还原，逐项核对位置表顺序和最终画面。手动图层另用局部排布直接对照相同的完整重建结果。[场景测试](../tests/runtime/canvas-scene-store.test.mjs)另行覆盖请求被取代、过期错误和撤销。此项只核对正确性。

[图层目录验收](../tests/browser/scale/last-layer.mjs)从首页打开多层项目，用滚轮到达末层，核对菜单位置、Esc 关闭后的焦点、展开内容和滚回首层后的点击目标。

[服务端矩阵](../tests/browser/scale/kernel.mjs)依次接收构建目录、总记录数、当前层节点数、连线形态和预写入的历史长度。每组独立启动进程。固定其余变量后，分别改变以下条件。

| 变量 | 取值 |
| --- | --- |
| 总记录数 | 100、1,000、3,000、10,000、50,000 |
| 当前层节点数 | 10、100、500、2,000 |
| 连线形态 | chain 链状、star 星形、dense 多邻接 |
| 已有提交 | 0、100、1,000、10,000 |

每组最后八次写入依次为三次改名、两次建点、一次连线、一次撤销和一次重做。脚本核对修订号、回执和工作区摘要，输出各次耗时和垃圾回收后的堆占用。长历史使用真实写入，需预留临时磁盘空间。

### 诊断报告

开发者报告包含相机、当前显示和画布截图。该面板只在开发模式下启用。以下命令使用单独的目录验证诊断 JSON、PNG 像素及问题草稿，浏览器会拦截草稿链接。

```sh
NODE_ENV=development npx vite build apps/web-react --mode acceptance --outDir dist-inspect
MAILUO_SERVICE_SITE=apps/web-react/dist-inspect node tests/browser/journeys/run.mjs inspectreport test-results/inspect 1440
```

### 浏览器回归分组

文件与历史组 `continuity` 检查损坏文件重试、跨窗口修改、下载与写回、快照分支及专题恢复。创作组 `authoring` 检查键盘操作、搜索定位、样式、数据导入、部分关系复制、融合与删除。资料组 `sources` 核对引文归属、同文异处、翻页、专题位置和语义往返。各组均从首页操作，使用临时项目服务和下载文件核对结果。新增交互断言应验证用户可见的结果，避免读取浏览器私有缓存。

[浏览器验收清单](../tests/browser/journeys/suite.mjs)与持续集成共用。省略组名时运行全部分组。单条流程失败后继续执行其余流程，最后返回失败状态。每条流程在独立的项目目录中启动，输出目录按流程名和窗口宽度保存截图、步骤与错误。`runs.json` 汇总每条流程的退出状态。

| 分组 | 重点检查 |
| --- | --- |
| `projects` | 创建、退出、重开、大纲复用、Agent 审阅、离线分享 |
| `recovery` | 回执丢失、草稿保留、输入被拒、连续输入与撤销 |
| `editing` | 字段、建点、连线、跨图剪切、合并与图层编辑 |
| `space` | 滚轮逐层阅读、返回、相机复位、拖动、密集连线标号、[大图连续建点和撤销前后的屏幕位置](../tests/browser/journeys/stablescene.mjs) |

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
