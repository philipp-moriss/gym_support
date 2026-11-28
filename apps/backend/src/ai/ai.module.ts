import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AI_AGENT, AI_QUOTA, PROMPTS } from '../shared';
import { AiRun } from './entities/ai-run.entity';
import { PromptTemplate } from './entities/prompt-template.entity';
import { AgentClient } from './services/agent-client.service';
import { PromptsService } from './services/prompts.service';
import { QuotaService } from './services/quota.service';

/**
 * Инфраструктура ИИ: вызов внешнего агента и промпты слотов. О тренерах и
 * программах не знает — данные приходят готовым текстом.
 */
@Module({
  imports: [TypeOrmModule.forFeature([PromptTemplate, AiRun])],
  providers: [
    PromptsService,
    AgentClient,
    QuotaService,
    { provide: AI_AGENT, useExisting: AgentClient },
    { provide: AI_QUOTA, useExisting: QuotaService },
    { provide: PROMPTS, useExisting: PromptsService },
  ],
  exports: [AI_AGENT, AI_QUOTA, PROMPTS],
})
export class AiModule {}
