# 豆序 Douxu

免费、开源、本地优先的拼豆图纸工作台。图片在浏览器中转换为图纸，作品和库存保存在运行程序的电脑上。无需注册，无应用内购买、会员、卡密、次数或作品数量限制。

## 快速运行

**Windows 普通用户推荐免安装版**：从 [Releases](https://github.com/simoppu15-arch/douxu/releases/latest) 下载带 `windows-x64.zip` 的文件，完整解压后双击“启动豆序.exe”。无需安装 Node.js，见 [免安装版说明](PORTABLE.md)。GitHub 的 Source code 压缩包是下面的源码运行方式。

需要 **Node.js 24 或以上**。从 GitHub 下载并解压源码后，Windows 可双击 `启动豆序.cmd`；终端方式适用于 Windows、macOS 和 Linux：

```sh
node scripts/install-dependencies.mjs
npm start
```

打开终端显示的 `http://127.0.0.1:4380`。首次安装依赖需要网络；安装完成后，核心制图、编辑、保存和所有格式的导出可离线使用。`DOUXU_PORT` 可以修改端口。

已有 Node.js 的本机 AI Agent 也可直接按 `AGENTS.md` 安装和运行，无需申请本项目的服务账号或密钥。源码包不捆绑系统运行时，Windows免安装发行包另含运行时；不能只打开 HTML 文件代替本地服务。

## 保留的完整工作流

- 上传 JPG / PNG / WEBP；默认52×52，也可选择其他尺寸或自定义长宽。
- 裁剪、外围底色移除、手动擦除/恢复、镜像、透明留白紧凑排版。
- 品牌参考色卡、自定义色卡、颜色上限、减少杂色、人物结构和描边。
- 画笔、橡皮、吸色、整色替换、撤销重做、缩放与拖动。
- 本地保存、重新编辑、库存与材料清单、原创建模示例。
- 高清 PNG、SVG、材料 CSV、可编辑 JSON、实际尺寸 A4 分页 PDF、打印校准。

打印必须以实物底板核对柱中心间距。豆子直径不等于柱距，屏幕预览也不等于实际大小。软件不向你收费，但打印机、材料或你自己选择的外部服务可能有各自成本。

## 外部转风格

点击“复制转风格提示词”，编辑并复制 Chibi / 宠物 / 黑白灰提示词，交给你选择的外部工具，再上传处理后的图片继续制图。本软件没有内置生成模型调用、充值入口、转绘队列或预置 API 密钥。复制提示词不会上传照片。

## 抠图：三种方式

手动抠图和只去外围底色直接可用，不需要 AI。自动抠图可任选一种：

1. **本机 BiRefNet General Lite**：另需 Python 3.11 / 3.12，运行 `npm run setup:background`。脚本建立项目内虚拟环境、安装 rembg CPU 依赖、下载约224MB模型并校验MD5；之后本机处理，不上传照片。
2. **自己的 HTTP 抠图 API**：复制 `config.example.json` 为 `config.json`，设置 `removal.backend` 为 `http` 和 `endpoint`。协议为 multipart `file` 上传 PNG，直接返回 PNG 图片。
3. **本机 AI Agent HTTP 服务**：设置 backend 为 `agent` 和本机 endpoint。请求 JSON 为 `{ "task": "remove-background", "image": { "mimeType": "image/png", "dataBase64": "..." }, "output": "image/png" }`，返回 `{ "imageBase64": "..." }`。不接受任意本机文件路径，也不会执行 Agent 返回的命令。

接口须返回与原图相同尺寸的图片；程序保留原图已经擦掉的透明区域。接口需要密钥时，在本机环境变量 `DOUXU_REMOVE_API_KEY` 中设置，或使用 `apiKeyEnv` 指定变量名。不要将密钥写入仓库。外部服务是否收费由其提供者决定，软件不要求购买任何服务。

## 本地 AI Agent / API

服务默认仅监听127.0.0.1，所有本地 Agent 接口无需账号：

```sh
curl http://127.0.0.1:4380/api/agent/capabilities
curl -X POST -H "Content-Type: image/png" --data-binary @photo.png http://127.0.0.1:4380/api/assets
# 使用返回的图片id：
curl -X POST -H "Content-Type: application/json" -d '{"assetId":"图片id","w":52,"h":52,"maxColors":16}' http://127.0.0.1:4380/api/agent/generate
```

Agent 可读取色卡、管理作品和库存、提交抠图任务、轮询结果及导出图纸。Windows PowerShell 请使用 `curl.exe`。完整接口行为以 `server.mjs` 和自动化测试为准。

## 数据与安全

数据默认在项目 `data/` 内；可用 `DOUXU_DATA_DIR` 改到其他目录。请自行备份该目录。JSON作品备份包含图纸，但不包含原照片文件；完整照片和作品备份应复制整个数据目录。停止服务后再复制 SQLite 数据文件最稳妥。

不默认开公网隧道、不加载远程字体、不嵌入运营者的二维码、宣传视频或真实客户资料。不绑定0.0.0.0，不接受跨站修改请求；不要未经访问控制就反向代理到公网，服务是供本机可信用户使用的。

Windows 启动器读取当前启用且正在监听的系统代理；macOS / Linux 遵循 `HTTP_PROXY` / `HTTPS_PROXY`。localhost始终直连。缓存和临时文件放在项目内 `.cache/`，不依赖作者电脑的C盘路径。

## 开发

```sh
npm run check
npm test
```

实际验收范围见 `VERIFICATION.md`。代码采用 MIT，色卡数据的原许可证保留在 `palettes/LICENSE`。品牌名属于其各自权利人，参考RGB不等同于实物测色，不代表品牌官方背书。第三方库和可选模型遵循各自许可证，见 `THIRD_PARTY_NOTICES.md`。
