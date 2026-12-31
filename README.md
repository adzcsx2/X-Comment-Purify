# 净化X评论环境

在电脑上用 Chrome 打开 X 帖子时，默认只看作者自己的回复。想看其他人的讨论，点一下右下角的「净化评论」即可，**无需刷新**。

**[下载最新版插件 ZIP](https://github.com/adzcsx2/X-Comment-Purify/releases/latest/download/X-Comment-Purify.zip)** · [查看版本记录](https://github.com/adzcsx2/X-Comment-Purify/releases)

## 第一次安装

1. **下载并解压**上面的 `X-Comment-Purify.zip`，把解压后的文件夹放到固定位置。使用期间请保留这个文件夹。
2. 把 `chrome://extensions/` 复制到 Chrome 地址栏，按回车，打开右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择解压后**直接包含 `manifest.json` 的文件夹**。看到「净化X评论环境」就装好了。
4. 打开 [X](https://x.com/)，点进任意一条帖子。如果 X 已经打开，首次安装后先刷新一次。

## 怎么切换

点击帖子详情页右下角、聊天按钮左边的圆形开关。蓝色时只看作者，点一下变灰，立即显示 X 已加载的全部回复。再点一次就能重新过滤。

| 蓝色 · 只看作者（默认） | 灰色 · 显示全部回复 |
| --- | --- |
| ![蓝色开关开启，保留原帖和作者的补充](docs/images/ui-on.png) | ![灰色开关关闭，恢复其他账号的回复](docs/images/ui-off.png) |

扩展会记住上次的选择，并同步到同一 Chrome 配置下的其他 X 标签页。点进某条回复时，以这条回复的作者为准。非中文界面的 Chrome 会显示「Clean Replies」。

## 常见问题

**找不到按钮？** 首页和个人主页不显示按钮。点进帖子详情页后，如果仍然看不到，请在 `chrome://extensions/` 确认扩展已开启，再刷新 X 页面。

**提示找不到清单文件？** 打开所选文件夹，确认能直接看到 `manifest.json`。如果下载的是 GitHub 自动生成的源码包，解压后请选择里面的 `extension` 文件夹。

**怎样更新？** 下载最新版 ZIP，解压并覆盖原文件夹中的文件。在 `chrome://extensions/` 找到本扩展，点击重新加载按钮，再刷新已打开的 X 页面。

## 隐私与权限

扩展只在 X 和 Twitter 网页上运行，通过帖子编号和账号链接识别作者。过滤仅改变本机显示，不删除回复，不屏蔽账号，也不会展开 X 自己折叠的内容。扩展只在本地保存开关状态，不上传帖子、账号或浏览记录。

<details>
<summary>开发与测试</summary>

可以直接在 Chrome 中加载仓库的 `extension` 文件夹，无需编译。运行自动化测试需要 Node.js 22 和 Chromium。

```sh
npm ci
npx playwright install chromium
node --test tests/extension.test.mjs
```

测试在独立 Chromium 配置中加载完整扩展，使用本地模拟页面，无需登录 X。

</details>

[MIT 许可证](LICENSE)
