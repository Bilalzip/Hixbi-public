export interface ModelConfig {
    id: string;
    name: string;
    provider: 'openai' | 'anthropic' | 'google';
    apiModel: string;
    contextWindow: number;
    maxTokens: number;
    temperature: number;
    description: string;
    pricing?: {
      input: number;  // per 1M tokens
      output: number; // per 1M tokens
    };
  }

  export const AVAILABLE_MODELS: ModelConfig[] = [
    {
      id: 'gpt-3.5-turbo',
      name: 'GPT-3.5 Turbo',
      provider: 'openai',
      apiModel: 'gpt-3.5-turbo',
      contextWindow: 16385,
      maxTokens: 4096,
      temperature: 0.7,
      description: 'Fast and efficient for most tasks',
      pricing: { input: 0.5, output: 1.5 }
    },
    {
      id: 'gpt-4o',
      name: 'GPT-4',
      provider: 'openai',
      apiModel: 'gpt-4',
      contextWindow: 8192,
      maxTokens: 4096,
      temperature: 0.7,
      description: 'Most capable model for complex tasks',
      pricing: { input: 30, output: 60 }
    },
    {
      id: 'gpt-4-turbo',
      name: 'GPT-4 Turbo',
      provider: 'openai',
      apiModel: 'gpt-4-turbo-preview',
      contextWindow: 128000,
      maxTokens: 4096,
      temperature: 0.7,
      description: 'Latest GPT-4 with larger context window',
      pricing: { input: 10, output: 30 }
    },
    {
      id: 'claude-3-sonnet',
      name: 'Claude 3 Sonnet',
      provider: 'anthropic',
      apiModel: 'claude-sonnet-4-20250514',
      contextWindow: 200000,
      maxTokens: 4096,
      temperature: 0.7,
      description: 'Balanced performance and capability',
      pricing: { input: 3, output: 15 }
    },
    {
      id: 'gemini-flash',
      name: 'Gemini 1.5 Flash',
      provider: 'google',
      apiModel: 'gemini-1.5-flash',  // Change from gemini-1.5-pro-latest
      contextWindow: 1000000,
      maxTokens: 8192,
      temperature: 0.7,
      description: "Fast and efficient Google model with lower quota usage",
      pricing: { input: 0.075, output: 0.3 }
    },
    {
      id: 'gemini-flash-8b',
      name: 'Gemini 1.5 Flash-8B',
      provider: 'google',
      apiModel: 'gemini-1.5-flash-8b',  // Even lighter model
      contextWindow: 1000000,
      maxTokens: 8192,
      temperature: 0.7,
      description: "Lightweight Google model with minimal quota usage",
      pricing: { input: 0.0375, output: 0.15 }
    }
  ];
  
  export function getModelConfig(modelId: string): ModelConfig {
    const model = AVAILABLE_MODELS.find(m => m.id === modelId);
    console.log("model", model)
    if (!model) {
      throw new Error(`Unknown model: ${modelId}`);
    }
    return model;
  }
  