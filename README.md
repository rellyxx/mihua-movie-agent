# Mihua Pause · Video character identifier and scene recap for Chrome

[简体中文](README.zh-CN.md) · [Download the extension](https://github.com/rellyxx/mihua-pause/releases/latest/download/mihua-pause.zip) · [Dianying Dazi · 电影搭子](https://dianyingdazi.com/)

Pause a web video to ask **“Who is this?”** or **“What happened?”** without leaving the player. Mihua uses recent frames and captions up to the pause to explain a character or reconnect a missed line of dialogue with the action. Bring your own API key from 27 providers, including OpenAI, Anthropic, Google Gemini, DeepSeek and Alibaba Qwen.

![The two Mihua Pause questions over a paused, illustrated train scene](docs/paused-player.png)

## Install and ask your first question

1. Download and extract the [latest release ZIP](https://github.com/rellyxx/mihua-pause/releases/latest/download/mihua-pause.zip).
2. In desktop Chrome 116 or later, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the extracted folder containing `manifest.json`. For a Git checkout, choose `extension/`.
3. Open **Mihua Pause → Model settings**, select your provider, enter your API key and save. You can change the suggested model ID to another image-capable chat model available to your account.
4. Refresh any video tab that was already open. Play, then pause. Choose **Who is this?** for a character or **What happened?** for a recap. The card disappears when playback resumes. The toolbar switch turns the assistant off across sites.

## AI providers

| | Available in Model settings |
| --- | --- |
| Model providers | OpenAI, Anthropic (Claude), Google Gemini, xAI (Grok), Mistral AI, Cohere |
| Chinese providers | DeepSeek, Alibaba Qwen, ByteDance Doubao, Zhipu GLM / Z.ai, Moonshot Kimi, MiniMax, Baidu ERNIE, Tencent Hunyuan, Xiaomi MiMo, StepFun |
| Cloud and inference platforms | Microsoft Azure OpenAI, Amazon Bedrock, OpenRouter, Groq, Together AI, Fireworks AI, NVIDIA NIM, Hugging Face, Perplexity Orchestrator, Cerebras, SiliconFlow |

The 31 presets include separate regional endpoints for Qwen, GLM, Kimi and MiniMax. Select the region where you created your key. Each option links to the provider’s key console and model documentation. Model availability depends on your account.

Azure OpenAI takes your resource name and a vision deployment name. Amazon Bedrock uses a Bedrock API key for US East (N. Virginia). Chrome asks for access to the selected API host when you save. Your existing configuration carries over when updating from 1.0.

## Which players work?

The extension detects standard HTML video elements on HTTP and HTTPS pages, including dynamically inserted players, open shadow roots and permitted embedded frames. Chrome’s site-access settings apply to both the page and the embedded player.

| What the player exposes | What Mihua can use |
| --- | --- |
| Readable video frames | Up to three recent images for character questions or four for scene recaps. The current frame can be used immediately. |
| Native captions or supported on-screen captions | Up to 45 seconds of preceding dialogue, including captions-only analysis if images are unavailable. |
| DRM-protected or cross-origin video with no readable captions | A message explaining that the player has too little accessible evidence. |
| Canvas-only or inaccessible custom player | The pause card may not appear. |

Pause controls were verified on individual [YouTube](https://www.youtube.com/watch?v=jNQXAC9IVRw), [Bilibili](https://www.bilibili.com/video/BV1xx411c7mD/), [W3Schools](https://www.w3schools.com/html/html5_video.asp) and [MDN](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm) videos. Browser integration tests exercise the complete question-and-answer flow against a local mock provider.

Character names depend on clues in the scene. The model is asked to describe clothing, position or role when a name is unclear and to avoid later plot details. The interface and answers support Chinese and English.

## Privacy and provider billing

The all-sites content script detects pause events in video players. While enabled, it keeps a short rolling sample in memory. Only clicking a question sends the video title, playback time, available recent frames and captions to the chosen provider. The extension does not send audio, your browsing history, the video URL or the full page. Provider usage is charged to your own account.

Your API key stays in your Chrome profile’s extension database and is sent to the configured provider for authentication. It is stored locally without encryption. **Delete saved key** in Model settings removes it. Visiting the website is optional. [Dianying Dazi film companion](https://dianyingdazi.com/?utm_source=github&utm_medium=referral&utm_campaign=mihua_pause)

## Development

The `extension/` directory is the complete Manifest V3 extension. Loading it requires no build or dependencies. With Node.js 22.12+ run `npm test` for the unit suite. For the browser smoke test, install the test dependency with `npm ci`, then set `CHROME_PATH` to a recent Chrome for Testing executable and run `npm run test:chrome`. The smoke test requires OpenSSL, uses a disposable browser profile and pre-grants access to the loopback mock provider in a temporary extension copy.

Released under the [MIT License](LICENSE).
