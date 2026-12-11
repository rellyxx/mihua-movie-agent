// Each preset is pinned to the API origin that issued the user's key. Domains
// serving the same brand in different regions deliberately have distinct IDs.
globalThis.MihuaChinaCatalog = [
  {
    id: 'qwen-cn', label: 'Alibaba Qwen · Beijing', labelZh: '阿里云百炼 · 北京',
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    defaultModel: 'qwen3-vl-plus',
    keyUrl: 'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key',
    docsUrl: 'https://help.aliyun.com/zh/model-studio/qwen-vl-compatible-with-openai',
  },
  {
    id: 'qwen-intl', label: 'Alibaba Qwen · Singapore', labelZh: '阿里云百炼 · 新加坡',
    endpoint: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
    defaultModel: 'qwen3-vl-plus',
    keyUrl: 'https://modelstudio.console.alibabacloud.com/model/settings/api-key',
    docsUrl: 'https://www.alibabacloud.com/help/en/model-studio/qwen-vl-compatible-with-openai',
  },
  {
    id: 'doubao', label: 'Volcengine Ark · Doubao', labelZh: '火山方舟 · 豆包',
    endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    defaultModel: 'doubao-seed-2-0-lite-260428',
    keyUrl: 'https://ark.volcengine.com/region:cn-beijing/apiKey',
    docsUrl: 'https://www.volcengine.com/docs/82379/1494384',
  },
  {
    id: 'glm-cn', label: 'Zhipu GLM · China', labelZh: '智谱 GLM · 国内',
    endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    defaultModel: 'glm-5.3-flash',
    keyUrl: 'https://bigmodel.cn/usercenter/proj-mgmt/apikeys',
    docsUrl: 'https://docs.bigmodel.cn/cn/guide/models/vlm/glm-5.3-flash',
  },
  {
    id: 'glm-intl', label: 'Z.ai GLM · International', labelZh: '智谱 Z.ai · 国际',
    endpoint: 'https://api.z.ai/api/paas/v4/chat/completions',
    defaultModel: 'glm-5.3-flash',
    keyUrl: 'https://z.ai/manage-apikey/apikey-list',
    docsUrl: 'https://docs.z.ai/guides/vlm/glm-5.3-flash',
  },
  {
    id: 'kimi-cn', label: 'Moonshot Kimi · China', labelZh: '月之暗面 Kimi · 国内',
    endpoint: 'https://api.moonshot.cn/v1/chat/completions',
    defaultModel: 'kimi-k3.1-pro',
    keyUrl: 'https://platform.kimi.com/console/api-keys',
    docsUrl: 'https://platform.kimi.com/docs/guide/use-kimi-vision-model',
  },
  {
    id: 'kimi-intl', label: 'Moonshot Kimi · International', labelZh: '月之暗面 Kimi · 国际',
    endpoint: 'https://api.moonshot.ai/v1/chat/completions',
    defaultModel: 'kimi-k3.1-pro',
    keyUrl: 'https://platform.kimi.ai/console/api-keys',
    docsUrl: 'https://platform.kimi.ai/docs/guide/use-kimi-vision-model',
  },
  {
    id: 'deepseek', label: 'DeepSeek', labelZh: 'DeepSeek 深度求索',
    endpoint: 'https://api.deepseek.com/chat/completions',
    defaultModel: 'deepseek-flash',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    docsUrl: 'https://api-docs.deepseek.com/guides/vision/',
  },
  {
    id: 'minimax-cn', label: 'MiniMax · China', labelZh: 'MiniMax 稀宇 · 国内',
    endpoint: 'https://api.minimax.cn/v1/chat/completions',
    defaultModel: 'MiniMax-M3',
    keyUrl: 'https://platform.minimax.cn/user-center/basic-information/interface-key',
    docsUrl: 'https://platform.minimaxi.com/docs/api-reference/text-openai-api',
    options: {reasoning_split: true},
  },
  {
    id: 'minimax-intl', label: 'MiniMax · International', labelZh: 'MiniMax 稀宇 · 国际',
    endpoint: 'https://api.minimax.io/v1/chat/completions',
    defaultModel: 'MiniMax-M3',
    keyUrl: 'https://platform.minimax.io/user-center/basic-information/interface-key',
    docsUrl: 'https://platform.minimax.io/docs/api-reference/text-openai-api',
    options: {reasoning_split: true},
  },
  {
    id: 'baidu-qianfan', label: 'Baidu Qianfan · InternVL', labelZh: '百度千帆 · InternVL',
    endpoint: 'https://qianfan.baidubce.com/v2/chat/completions',
    defaultModel: 'internvl3-38b',
    keyUrl: 'https://console.bce.baidu.com/iam/#/iam/apikey/list',
    docsUrl: 'https://cloud.baidu.com/doc/qianfan-api/s/ymwbl48ky',
  },
  {
    id: 'tencent-tokenhub', label: 'Tencent TokenHub · Hunyuan', labelZh: '腾讯云 TokenHub · 混元',
    endpoint: 'https://tokenhub.tencentmaas.com/v1/chat/completions',
    defaultModel: 'hy4',
    keyUrl: 'https://console.cloud.tencent.com/tokenhub/apikey',
    docsUrl: 'https://cloud.tencent.com/document/product/1823/136956',
  },
  {
    id: 'siliconflow-cn', label: 'SiliconFlow · China', labelZh: '硅基流动 · 国内',
    endpoint: 'https://api.siliconflow.cn/v1/chat/completions',
    defaultModel: 'Qwen/Qwen3-VL-32B-Instruct',
    keyUrl: 'https://cloud.siliconflow.cn/account/ak',
    docsUrl: 'https://docs.siliconflow.cn/docs/userguide/capabilities/multimodal-vision',
  },
  {
    id:'mimo', label:'Xiaomi MiMo', labelZh:'小米 MiMo', defaultModel:'mimo-v2.6-pro',
    endpoint:'https://api.xiaomimimo.com/v1/chat/completions',
    keyUrl:'https://mimo.mi.com/platform/console/api-keys',
    docsUrl:'https://mimo.mi.com/docs/en-US/quick-start/usage-guide/multimodal-understanding/image-understanding'
  },
  {
    id:'stepfun', label:'StepFun', labelZh:'阶跃星辰 StepFun', defaultModel:'step-3.7-flash',
    endpoint:'https://api.stepfun.com/v1/chat/completions',
    keyUrl:'https://platform.stepfun.com/interface-key',
    docsUrl:'https://platform.stepfun.com/docs/zh/guides/models/step-3.7-flash'
  }
];
