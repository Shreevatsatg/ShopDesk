import { resolveLlmProvider } from '../config.js';
import { parseWithLlm } from './llmParser.js';
import { parseWithRules } from './ruleParser.js';

export async function parseShopCommand(transcript, language = 'en') {
  const provider = resolveLlmProvider();
  if (provider === 'local') {
    return parseWithRules(transcript, language);
  }
  return parseWithLlm(transcript, language);
}

