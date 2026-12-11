# 米花影视助手

[English](README.md) · [下载插件](https://github.com/rellyxx/mihua-movie-agent/releases/latest/download/mihua-movie-agent.zip) · [电影搭子官网](https://dianyingdazi.com/)

在 Chrome 里追剧时，认不出刚进门的角色，或者错过了一句关键对白，可以直接按暂停。在播放器里点**「这是谁？」**看角色和画面的对应关系，点**「这一段讲了什么？」**回顾刚刚发生的事。米花影视助手会把暂停前的画面和字幕交给你选择的模型解读，支持自填 27 家服务商的 API Key，包括 OpenAI、Claude、Gemini、DeepSeek 和通义千问。

![米花影视助手在列车进站的测试画面上显示两项暂停提问](docs/paused-player.png)

## 安装和使用

1. 下载并解压 [GitHub Release 安装包](https://github.com/rellyxx/mihua-movie-agent/releases/latest/download/mihua-movie-agent.zip)。
2. 用桌面版 Chrome 116 或更新版本打开 `chrome://extensions`，开启「开发者模式」，点击「加载已解压的扩展程序」，选择含有 `manifest.json` 的文件夹。从源码安装时选择 `extension/`。
3. 在 Chrome 工具栏打开「米花影视助手」→「模型设置」，选择服务商，填写自己的 API Key 并保存。模型名称可以改成自己有权限使用的视觉模型。
4. 刷新已打开的视频页面，播放后按暂停即可提问。继续播放时卡片会收起。可以随时通过工具栏开关在所有网站上停用插件。

## AI 服务商

| 类别 | 模型设置中可选 |
| --- | --- |
| 国际模型厂商 | OpenAI、Anthropic（Claude）、Google Gemini、xAI（Grok）、Mistral AI、Cohere |
| 国内模型厂商 | DeepSeek、阿里通义千问、字节豆包、智谱 GLM / Z.ai、月之暗面 Kimi、MiniMax、百度千帆（InternVL3-38B）、腾讯混元、小米 MiMo、阶跃星辰 |
| 云平台与推理服务 | 微软 Azure OpenAI、Amazon Bedrock、OpenRouter、Groq、Together AI、Fireworks AI、NVIDIA NIM、Hugging Face、Perplexity Orchestrator、Cerebras、硅基流动 |

共 31 个配置选项。通义千问、智谱、Kimi 和 MiniMax 分别提供两个区域入口，请选择签发密钥的区域。每个选项都附有官方密钥入口和模型文档，实际可用模型取决于账号权限。

使用 Azure OpenAI 时填写资源名称与视觉模型的部署名称。Amazon Bedrock 使用美国东部（弗吉尼亚）区域的 Bedrock API Key。保存时，Chrome 会请求访问所选接口。从 1.0 版更新会沿用原有配置。

## 播放器兼容范围

插件通过标准 HTML 视频元素工作，可以识别网页中动态创建的播放器、开放的 Shadow DOM 和已获 Chrome 站点访问权限的嵌入播放器。

| 播放器提供的内容 | 插件能做什么 |
| --- | --- |
| 可读取的视频画面 | 人物问题最多参考三帧，片段解读最多四帧。刚开始播放也可以用当前帧提问。 |
| 原生字幕或可读取的播放器字幕 | 参考暂停前最多 45 秒的对白。即使截不到图，也可以只用字幕解读。 |
| DRM 或跨域限制取帧，同时没有可读字幕 | 提示线索不足，建议打开字幕后重试。 |
| 纯 Canvas、自绘或浏览器无法访问的播放器 | 可能无法显示暂停卡片。 |

已在 [YouTube](https://www.youtube.com/watch?v=jNQXAC9IVRw)、[Bilibili](https://www.bilibili.com/video/BV1xx411c7mD/)、[W3Schools](https://www.w3schools.com/html/html5_video.asp) 和 [MDN](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm) 的具体公开视频上实测暂停和浮层显示。完整问答流程通过真实 Chrome 与本地模拟模型接口验证。

角色姓名取决于画面和对白提供的线索。证据不足时，模型会被要求用位置、衣着或身份来描述。回答会尽量限定在当前进度，中英文界面分别请求中文和英文回答。

## 数据与费用

启用时，插件在内存中短暂保留最近的画面和字幕。只有点击问题，才会把片名、播放进度及可取得的画面和字幕直接发给你配置的服务商。音频、视频网址、浏览历史和整个网页不在请求内。模型用量由服务商计入你自己的账号。

API Key 保存在当前 Chrome 配置的扩展数据库内，以未加密形式本地存储，只用于所选服务商的请求认证。在「模型设置」里可删除已保存的密钥。电影搭子官网提供 AI 陪看和主题片单。[去电影搭子逛逛](https://dianyingdazi.com/?utm_source=github&utm_medium=referral&utm_campaign=mihua_pause)

## 本地开发

`extension/` 是完整的 Manifest V3 扩展，加载前无需构建。使用 Node.js 22.12+ 运行 `npm test` 可执行单元测试。运行真实浏览器冒烟测试时，先执行 `npm ci`，将 `CHROME_PATH` 设为近期 Chrome for Testing 的可执行文件路径，再执行 `npm run test:chrome`。该测试依赖 OpenSSL，使用临时浏览器配置，并在测试专用的扩展副本中预先授予本地模拟模型的访问权限。

采用 [MIT 开源协议](LICENSE)。
