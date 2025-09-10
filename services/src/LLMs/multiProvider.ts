import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';

interface ModelConfig {
  provider: 'openai' | 'anthropic' | 'google';
  apiModel: string;
  name: string;
  temperature?: number;
  maxTokens?: number;
}

export class MultiProviderLLM {
  private openai: OpenAI;
  private anthropic: Anthropic;
  private google: GoogleGenerativeAI;

  constructor(openaiKey: string, anthropicKey?: string, googleKey?: string) {
    this.openai = new OpenAI({ apiKey: openaiKey });
    if (anthropicKey) {
      this.anthropic = new Anthropic({ apiKey: anthropicKey });
    }
    if (googleKey) {
      this.google = new GoogleGenerativeAI(googleKey);
    }
  }

  async streamCompletion(
    modelConfig: ModelConfig,
    messages: Array<{ role: string; content: string }>,
    options?: { temperature?: number; maxTokens?: number }
  ) {
    const { provider, apiModel } = modelConfig;
    
    switch (provider) {
      case 'openai':
        return this.streamOpenAI(apiModel, messages, options);
      case 'anthropic':
        return this.streamAnthropic(apiModel, messages, options);
      case 'google':
        return this.streamGoogle(apiModel, messages, options);
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  private async streamOpenAI(
    model: string,
    messages: Array<{ role: string; content: string }>,
    options?: { temperature?: number; maxTokens?: number }
  ) {
    const systemMerged = messages
      .filter(m => m.role === 'system')
      .map(m => m.content.trim())
      .filter(Boolean)
      .join('\n\n');
  
    const rest = messages.filter(m => m.role !== 'system');
  
    const finalMessages = systemMerged
      ? [{ role: 'system', content: systemMerged } as any, ...rest]
      : rest;
  
    return await this.openai.chat.completions.create({
      model,
      messages: finalMessages as any,
      stream: true,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 4096,
    });
  }
  

  private async streamAnthropic(
    model: string,
    messages: Array<{ role: string; content: string }>,
    options?: { temperature?: number; maxTokens?: number }
  ) {
    if (!this.anthropic) throw new Error('Anthropic API key not provided');
  
    const system = messages
      .filter(m => m.role === 'system')
      .map(m => m.content.trim())
      .filter(Boolean)
      .join('\n\n');
  
    const conversationMessages = messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));
  
    return await this.anthropic.messages.stream({
      model,
      system: system || undefined,
      messages: conversationMessages,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 4096,
    });
  }
  
  
  private async streamGoogle(
    model: string,
    messages: Array<{ role: string; content: string }>,
    options?: { temperature?: number; maxTokens?: number }
  ) {
    if (!this.google) throw new Error('Google API key not provided');
  
    const system = messages
      .filter(m => m.role === 'system')
      .map(m => m.content.trim())
      .filter(Boolean)
      .join('\n\n');
  
    let contents = messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));
  
    if (contents.length && contents[0].role === 'model') {
      contents = contents.slice(1); // must start with user
    }
    if (!contents.length) {
      contents = [{ role: 'user', parts: [{ text: 'Hello' }] }];
    }
  
    const genModel = this.google.getGenerativeModel({
      model,
      generationConfig: {
        temperature: options?.temperature ?? 0.7,
        maxOutputTokens: options?.maxTokens ?? 4096,
      },
      ...(system ? { systemInstruction: { role: 'user', parts: [{ text: system }] } } : {})
    });
  
    const res = await genModel.generateContentStream({ contents });
    return res.stream;
  }
}