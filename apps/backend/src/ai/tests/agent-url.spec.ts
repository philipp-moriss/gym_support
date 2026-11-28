import { withAgentId } from '../services/agent-client.service';

describe('withAgentId', () => {
  it('swaps the agent in an invoke URL', () => {
    expect(
      withAgentId(
        'https://ai.example.com/api/ai-chat/agent/old-id/invoke',
        '575f1953-7a82-41fc-855a-737691afccaf',
      ),
    ).toBe(
      'https://ai.example.com/api/ai-chat/agent/575f1953-7a82-41fc-855a-737691afccaf/invoke',
    );
  });

  it('refuses a URL of another shape', () => {
    expect(withAgentId('https://ai.example.com/run', 'x')).toBeNull();
  });
});
