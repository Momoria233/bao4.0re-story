# 勇者日志 · 北京中轴线

独立的 Ren’Py 剧本和静态网页阅读器。初始提交保留了分出项目时的完整 story 目录。后续改稿只需要这个仓库，无需小程序、微信开发者工具或后端。

## 在本机阅读

使用 Node.js 22 或更新版本，在仓库根目录运行以下命令。普通构建和单元测试只用 Node.js 内置模块。

```sh
npm run build
npm test
```

用浏览器打开 [dist/index.html](dist/index.html)。从首页选择章节，阅读器始终按竖屏比例居中显示。菜单右上角可返回首页。点画面或按空格、回车、右箭头继续，Esc 开关菜单。菜单提供章节目录、回看跳转、跳过已读、隐藏、字号和显示速度。第一幕的拼图选择会暂停自动播放，两条回复随后汇合。进度按当前网页路径保存在本机浏览器中，无法使用本地存储时仍可阅读。

## 接入网站

[在线预览](https://shioiro.cloud/bao4-story-preview/) 单独部署。推送到 main 后，[前端同步任务](https://github.com/Momoria233/4.0mp-frontend/actions/workflows/sync-story.yml) 定时检查版本并编译小程序剧情，测试通过后更新前端 main。

只发布生成的 `dist/` 内容，保持目录结构。支持子路径，网页无需联网获取字体、素材或脚本。例如放在 `/story/` 后，可直接访问该路径，也可以全屏嵌入。

```html
<iframe title="勇者日志" src="/story/index.html" style="display:block;border:0;width:100%;height:100dvh"></iframe>
```

可以用 `?chapter=palace` 指定章节，进入该章节时会读本机进度。七个公开章节依次为 `arrival`、`signal`、`palace`、`hill`、`lake`、`beacons` 和 `ending-a`。网页目录默认开放，不依赖现场活动解锁。内部结局 B、原始文档和备选照片只留在源工程。部署时请用新构建的目录整体替换旧发布目录，避免累积废弃文件。

网页使用 `story/assets/preview/` 的轻量 WebP，原图变更后重新运行 `node tools/preview-art.cjs`。构建产物的图片目录带内容哈希，可长期缓存。发布前使用空的 dist 目录，避免带入旧版本。

## 改稿与换图

- [章节配置](story/chapters.json) 决定顺序和内部标记。[公共声明](story/game/script.rpy) 定义人物和背景。[分章剧本](story/game/scene) 是剧情的唯一来源。
- 网页编译器支持当前剧本的角色、场景、立绘、旁白、对白、淡入和单层选择。它只解析静态语句，不在网页执行 Ren’Py 或 Python。项目未加入音频。
- [实拍素材](story/assets/photos) 保留 23 张选片的完整构图，长边 3120 像素，编号对应相机 IMG 编号。17 张进入剧情，余下 6 张备选。RAW 单独保存。网页通过 [framing.js](web/framing.js) 计算各机位裁切，横竖屏共用原构图。照片有变动时，更新相应取景数据后执行 `npm run art`，再执行 `node tools/preview-art.cjs` 和 `npm run build`。
- [桌面背景](story/game/background) 使用 1080 × 720 的 JPG。新立绘从 `story/assets/kei.png` 和 `story/assets/arisu.png` 导出，执行 `npm run figures`。素材导出需要 ImageMagick 7。网页优先使用与母图哈希匹配的 WebP。
- [阅读器样式](web/reader.css) 和 [实拍布局](web/framing.css) 分别沿用原小程序与选片预览的排版。[网页交互](web/player.js) 独立于微信运行时。
- 在本地安装 Playwright 后可运行 `node tests/browser.cjs` 做端到端检查。设置环境变量 `CHROME_PATH` 可指定本机 Chrome。检查截图写入 `build/checks/`。

## 图像使用

| 段落 | 剧情中的 IMG 编号 | 插画及临时机位 |
| --- | --- | --- |
| 序章 | 9489、9432、9444、9477 | 钢铁大陆、时空异常 |
| 第一幕 | 9402、9411 | 永定门、珠市口与前门街区、文创店段落 |
| 第二幕 | 9223、9241、9273 | 交泰殿后空地暂借宫院远景 |
| 第三幕 | 9048、9023、9386 | 时空夹层 |
| 第四幕 | 9386、9389、9385 | 推球摊暂借湖边夕照 |
| 第五幕 | 9369、9175、9178 | 信标同步、返回通道 |
| 结局 A | 9489 | 返回通道、钢铁大陆 |
| 结局 B | 仅内部试演 | 地坛、暮色与入夜 |

日志作为剧情道具保留，画面不再切手账内页。序章写下目标时留在天坛，第四幕签名时留在柳树倒影，结局 A 的最后一句回到雪檐，结局 B 留在地坛夜景。

## Ren’Py 试演

运行 `npm run renpy`，用 SDK 打开 `build/renpy`。包含全部八章和独立的内部结局 B 入口。默认使用 Windows 的 Noto Sans SC。其他系统用 `npm run renpy -- "/path/to/font.ttf"` 指定本机中文字体。桌面使用 Ren’Py 原生对话框，网页保留小程序的阅读布局。两个播放器独立存档。字体、个人存档和构建目录均不纳入版本控制。
