// Key and documentation links open in a tab. Only the fixed inference endpoint receives a request.
globalThis.MihuaGlobalCatalog = [
  {
    id: 'openai', label: 'OpenAI',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    defaultModel: 'gpt-5.4-mini',
    keyUrl: 'https://platform.openai.com/api-keys',
    docsUrl: 'https://developers.openai.com/api/docs/models/gpt-5.4-mini'
  },
  {
    id: 'gemini', label: 'Google Gemini',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    defaultModel: 'gemini-3.5-flash-lite',
    keyUrl: 'https://aistudio.google.com/apikey',
    docsUrl: 'https://ai.google.dev/gemini-api/docs/openai'
  },
  {
    id: 'openrouter', label: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'openai/gpt-5.4-mini',
    keyUrl: 'https://openrouter.ai/settings/keys',
    docsUrl: 'https://openrouter.ai/docs/guides/overview/multimodal/image-understanding'
  },
  {
    id: 'anthropic', label: 'Anthropic (Claude)',
    endpoint: 'https://api.anthropic.com/v1/messages',
    defaultModel: 'claude-haiku-5-5', protocol: 'anthropic',
    keyUrl: 'https://platform.claude.com/keys/api-keys',
    docsUrl: 'https://platform.claude.com/docs/en/build-with-claude/vision'
  },
  {
    id: 'xai', label: 'xAI (Grok)',
    endpoint: 'https://api.x.ai/v1/chat/completions',
    defaultModel: 'grok-4.7',
    keyUrl: 'https://console.x.ai/team/default/api-keys',
    docsUrl: 'https://docs.grok.com/developers/model-capabilities/images/understanding'
  },
  {
    id: 'mistral', label: 'Mistral AI',
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
    defaultModel: 'mistral-small-latest',
    keyUrl: 'https://console.mistral.ai/api-keys/',
    docsUrl: 'https://docs.mistral.ai/inference/conversations/vision'
  },
  {
    id: 'groq', label: 'Groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'qwen/qwen3.8-27b', maxImages: 3,
    keyUrl: 'https://console.groq.com/keys',
    docsUrl: 'https://console.groq.com/docs/vision'
  },
  {
    id: 'together', label: 'Together AI',
    endpoint: 'https://api.together.ai/v1/chat/completions',
    defaultModel: 'moonshotai/Kimi-K3',
    keyUrl: 'https://api.together.ai/settings/projects/~current/api-keys',
    docsUrl: 'https://docs.together.ai/docs/inference/vision/inputs'
  },
  {
    id: 'fireworks', label: 'Fireworks AI',
    endpoint: 'https://api.fireworks.ai/inference/v1/chat/completions',
    defaultModel: 'accounts/fireworks/models/kimi-k3',
    keyUrl: 'https://app.fireworks.ai/settings/users/api-keys',
    docsUrl: 'https://docs.fireworks.ai/guides/querying-vision-language-models'
  },
  {
    id: 'nvidia', label: 'NVIDIA NIM',
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
    defaultModel: 'nvidia/nemotron-3.5-super-vl-120b-a12b', maxImages: 1,
    keyUrl: 'https://build.nvidia.com/settings/api-keys',
    docsUrl: 'https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3_5-super-vl-120b-a12b-infer'
  },
  {
    id: 'huggingface', label: 'Hugging Face Inference Providers',
    endpoint: 'https://router.huggingface.co/v1/chat/completions',
    defaultModel: 'thinkingmachines/Inkling-2-Mini',
    keyUrl: 'https://huggingface.co/settings/tokens',
    docsUrl: 'https://huggingface.co/docs/inference-providers/guides/image-inputs'
  },
  {
    id: 'cohere', label: 'Cohere',
    endpoint: 'https://api.cohere.ai/compatibility/v1/chat/completions',
    defaultModel: 'command-a-vision-07-2025',
    keyUrl: 'https://dashboard.cohere.com/api-keys',
    docsUrl: 'https://docs.cohere.com/docs/command-a-vision'
  },
  {
    id: 'perplexity', label: 'Perplexity Orchestrator',
    endpoint: 'https://api.perplexity.ai/orchestrator/v1/chat/completions',
    defaultModel: 'google/gemini-3.5-flash-lite',
    keyUrl: 'https://console.perplexity.ai/project/keys',
    docsUrl: 'https://docs.perplexity.ai/docs/orchestrator/quickstart'
  },
  {
    id:'azure', label:'Microsoft Azure OpenAI', defaultModel:'',
    keyUrl:'https://portal.azure.com/', docsUrl:'https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/gpt-with-vision'
  },
  {
    id: 'bedrock-us-east-1', label: 'Amazon Bedrock · US East (N. Virginia)', labelZh: 'Amazon Bedrock · 美国东部（弗吉尼亚）',
    endpoint: 'https://bedrock-mantle.us-east-1.api.aws/openai/v1/chat/completions',
    defaultModel: 'google.gemma-4-31b',
    keyUrl: 'https://console.aws.amazon.com/bedrock/home?region=us-east-1',
    docsUrl: 'https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-google-gemma-4-31b.html'
  },
  {
    id: 'cerebras', label: 'Cerebras',
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
    defaultModel: 'qwen-3.8-27b', maxImages: 2,
    keyUrl: 'https://cloud.cerebras.ai/',
    docsUrl: 'https://inference-docs.cerebras.ai/models/qwen-3.8-27b'
  }
];
