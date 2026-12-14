import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiAgent, AiSlot } from '../../shared';
import { buildEnvelope, parseAgentResponse } from './envelope';
import { PromptsService } from './prompts.service';

/** Переменная с URL агента для слота; без неё — общий AI_AGENT_INVOKE_URL. */
const SLOT_URL_ENV: Partial<Record<AiSlot, string>> = {
  journal_analysis: 'AI_AGENT_INVOKE_JOURNAL_URL',
  program_review: 'AI_AGENT_INVOKE_PROGRAM_URL',
  program_import: 'AI_AGENT_INVOKE_IMPORT_URL',
  journal_import: 'AI_AGENT_INVOKE_IMPORT_URL',
  nutrition_week: 'AI_AGENT_INVOKE_NUTRITION_URL',
};

/**
 * ID своего агента для слота: тот же хост и ключ, что у общего URL, другой
 * агент. Удобнее полного URL — хост знать не нужно.
 */
const SLOT_AGENT_ENV: Partial<Record<AiSlot, string>> = {
  program_import: 'AI_AGENT_IMPORT_AGENT_ID',
  journal_import: 'AI_AGENT_IMPORT_AGENT_ID',
  nutrition_week: 'AI_AGENT_NUTRITION_AGENT_ID',
};

/** `…/ai-chat/agent/<id>/invoke` с другим агентом; не тот формат — `null`. */
export function withAgentId(url: string, agentId: string) {
  const re = /\/agent\/[^/]+\/invoke/;
  return re.test(url)
    ? url.replace(re, `/agent/${encodeURIComponent(agentId)}/invoke`)
    : null;
}

/** Ответ модели на большой дневник бывает долгим, но не дольше этого. */
const TIMEOUT_MS = 90_000;

export class AgentError extends Error {}

/**
 * HTTP-клиент внешнего агента (платформа ultra-ai): `POST <url>`, ключ в
 * `x-api-key`, тело `{ message }` с конвертом SYSTEM_PROMPT + DATA.
 */
@Injectable()
export class AgentClient implements AiAgent {
  private readonly logger = new Logger(AgentClient.name);

  constructor(
    private config: ConfigService,
    private prompts: PromptsService,
  ) {}

  async run(slot: AiSlot, data: string) {
    const url = this.urlFor(slot);
    const key = this.config
      .get<string>('AI_AGENT_API_KEY')
      ?.replace(/^["']|["']$/g, '');
    if (!url || !key) throw new AgentError('AI agent is not configured');

    const message = buildEnvelope(await this.prompts.resolve(slot), data);
    const started = Date.now();
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': key },
        body: JSON.stringify({ message }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      throw new AgentError(
        `AI agent unreachable: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
    const text = await res.text();
    this.logger.log(`${slot}: ${res.status} in ${Date.now() - started} ms`);
    if (!res.ok)
      throw new AgentError(
        `AI agent responded ${res.status}: ${text.slice(0, 300)}`,
      );

    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = { reply: text };
    }
    const parsed = parseAgentResponse(body);
    if (!parsed)
      throw new AgentError(`AI agent reply is not JSON: ${text.slice(0, 300)}`);
    return parsed;
  }

  /** Свой URL слота → общий URL со своим ID агента → общий URL. */
  private urlFor(slot: AiSlot) {
    const ownEnv = SLOT_URL_ENV[slot];
    const own = ownEnv && this.config.get<string>(ownEnv);
    if (own) return own;
    const base = this.config.get<string>('AI_AGENT_INVOKE_URL');
    const agentEnv = SLOT_AGENT_ENV[slot];
    const agentId = agentEnv && this.config.get<string>(agentEnv);
    if (base && agentId) {
      const url = withAgentId(base, agentId);
      if (!url)
        throw new AgentError(
          `${agentEnv} is set, but AI_AGENT_INVOKE_URL is not …/agent/<id>/invoke`,
        );
      return url;
    }
    return base;
  }
}
