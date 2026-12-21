<div align="center">

<img src="desktop/icon.svg" width="84" alt="脉络图标">

# 脉络 Mailuo

**一张图看全貌，点开事件看细节。**

脉络是一款在本机运行的多层关系图编辑器，适合梳理历史事件、构思小说和整理读书笔记。

[Windows 安装包](https://github.com/FansenXi/mailuo/releases/download/v1.0.0-beta.1/Mailuo-1.0.0-beta.1-Windows-x64.msi) · [免安装版](https://github.com/FansenXi/mailuo/releases/download/v1.0.0-beta.1/Mailuo-1.0.0-beta.1-Windows-x64-Portable.zip) · [发行说明](https://github.com/FansenXi/mailuo/releases/tag/v1.0.0-beta.1)

<img src="docs/images/reading.png" width="840" alt="牛顿的白光研究。图中三条线分别通向棱镜实验、论文和学术争论，右侧列出论文和书信的出处。">

</div>

## 从棱镜实验到牛顿的回信

阳光穿过棱镜，为什么会在纸上投出一道长长的彩带？帕尔迪斯认为，单凭光线入射角的差异就能解释彩带的长度。

1. 在首页点「打开示例副本」，选择「牛顿时代的三项科学发现 · 事件分层」。
2. 点「白光由不同色光组成」，切到「俯视」，再点右侧的「白光与颜色」。你会看到上图中的三条线。
3. 沿「讨论与答复」找到「光学主张如何经受质疑」。点开它，从右侧进入「光学讨论」，选「牛顿答帕尔迪斯」。

右侧的「来源」里有[牛顿在 1672 年 4 月 13 日写给奥尔登堡的信（拉丁文）](https://www.newtonproject.ox.ac.uk/view/texts/diplomatic/NATP00013)。牛顿在信中说，他让不同颜色的光以相同的角度射入棱镜，测得的折射角却不同。

## 用自己的材料画图

- **梳理历史**　先在总图上标出几件大事，再为其中一件事单独画一张图，展开它的起因、经过和影响。
- **构思小说**　同一对人物，第一章的连线只显示「搭档」，到第七章才显示「对手」。人物改名后，所有引用这个人物的章节都会同步更新。
- **做读书笔记**　在书页上选中一段话，点「从原文提炼主题」，写下自己的理解。脉络会把引文和它在书页上的位置一起保存。

也可以打开[内置示例](examples/)，点「写笔记」添加批注，或点「进入编辑」改图。改动只保存在你的副本里。

## 安装与保存

**Windows x64 · 1.0.0 Beta 1**　双击安装包完成安装。使用免安装版时，请完整解压后运行 `Mailuo.exe`。此测试版尚未取得 Windows 信任的代码签名证书，系统可能提示发布者未知。可按发行说明核对文件的 SHA-256 校验值和 GitHub 签名。

下次打开脉络，从「最近项目」继续。备份、换电脑或分享作品时，点「下载副本」导出 `.mlproj` 文件。意外退出时，尚未提交的输入可能丢失。

## 从源码运行

安装 [Node.js](https://nodejs.org/) 24 和 npm，在终端执行以下命令。

```sh
git clone https://github.com/FansenXi/mailuo.git
cd mailuo
npm ci
npm start
```

构建完成后，在浏览器打开终端显示的地址，默认为 [127.0.0.1:5180](http://127.0.0.1:5180/)。保持终端运行，结束时按 `Ctrl+C`。

本机项目默认保存在用户主目录下的 `.mailuo/projects`。该目录包含访问凭据，分享作品时请只发送导出的项目文件。

[开发与测试](docs/development.md) · [命令行与 MCP](tools/project-client/README.md) · [反馈问题](https://github.com/FansenXi/mailuo/issues)

## 许可

脉络采用自定义 [MITNC（MIT + No Claude）许可](LICENSE)，禁止 Anthropic 员工及 Anthropic 旗下 AI 模型使用。第三方组件和资料沿用各自许可。用户自己的项目内容由用户自行决定如何授权。
