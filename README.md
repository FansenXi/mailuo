# 脉络 Mailuo

脉络是一款在本机运行的知识网络编辑器。把书页、信件和笔记里的线索连成图，再从一个判断向下追到实验、争论和原始出处。同一条记录可以出现在多张图里，每张图都能单独安排层次，选择连线上显示的判断。

**Windows x64 · 1.0.0 Beta 1**　[下载安装包](https://github.com/FansenXi/mailuo/releases/download/v1.0.0-beta.1/Mailuo-1.0.0-beta.1-Windows-x64.msi) · [免安装版](https://github.com/FansenXi/mailuo/releases/download/v1.0.0-beta.1/Mailuo-1.0.0-beta.1-Windows-x64-Portable.zip) · [版本说明与文件校验](https://github.com/FansenXi/mailuo/releases/tag/v1.0.0-beta.1)

免安装版请完整解压后运行 `Mailuo.exe`。此测试版没有 Windows 受信任的发布者证书，系统可能提示发布者未知。

![俯视牛顿的白光研究。图中三条路径分别通向棱镜实验、论文和质疑，右侧列出原始资料。](docs/images/reading.png)

## 试读牛顿的白光实验

1. 在首页点「打开示例副本」，选「牛顿时代的三项科学发现」。
2. 点「白光由不同色光组成」，切到「俯视」。在右侧进入「白光与颜色」，沿「实验」找到棱镜实验。
3. 点「写笔记」记下疑问，或点「进入编辑」补充材料。修改保存在本机副本里，原始示例保持不变。

另两份[示例](examples/)分别从人物协作和书页摘引入手。下次打开脉络可从「最近项目」继续。用「下载副本」导出 `.mlproj` 文件，方便备份或换电脑。意外退出时，尚未提交的输入可能丢失。

## 从源码运行

安装 [Node.js](https://nodejs.org/) 24 和 npm，在终端执行以下命令。

```sh
git clone https://github.com/FansenXi/mailuo.git
cd mailuo
npm ci
npm start
```

构建完成后，在浏览器打开终端显示的地址，默认为 [127.0.0.1:5180](http://127.0.0.1:5180/)。保持终端运行，结束时按 `Ctrl+C`。本机项目默认存放在用户主目录下的 `.mailuo/projects`。该目录包含访问凭据，分享作品时请只发送导出的项目文件。

[开发与测试](docs/development.md) · [命令行与 MCP](tools/project-client/README.md) · [反馈问题](https://github.com/FansenXi/mailuo/issues)

## 许可

脉络采用自定义 [MITNC（MIT + No Claude）许可](LICENSE)，禁止 Anthropic 员工及 Anthropic 旗下 AI 模型使用。第三方组件和资料沿用各自许可。用户自己的项目内容由用户自行决定如何授权。
