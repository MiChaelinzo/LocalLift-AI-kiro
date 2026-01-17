import { ConversationEngine } from './conversation-engine';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { mockClient } from 'aws-sdk-client-mock';
import {
  SessionContext,
  NeedCategory,
  DEFAULT_LANGUAGE,
} from '../types';

const bedrockMock = mockClient(BedrockRuntimeClient);

describe('ConversationEngine', () => {
  let engine: ConversationEngine;
  let mockContext: SessionContext;

  beforeEach(() => {
    bedrockMock.reset();
    engine = new ConversationEngine(
      bedrockMock as unknown as BedrockRuntimeClient
    );

    mockContext = {
      sessionId: 'test-session',
      conversationHistory: [],
      lastActivity: new Date(),
      language: DEFAULT_LANGUAGE,
    };
  });

  describe('askClarifyingQuestion', () => {
    it('should ask for need category in English', () => {
      const question = engine.askClarifyingQuestion(['needCategory'], 'en');
      expect(question).toContain('What kind of assistance');
      expect(question).toContain('food');
      expect(question).toContain('housing');
    });

    it('should ask for location in English', () => {
      const question = engine.askClarifyingQuestion(['location'], 'en');
      expect(question).toContain('location');
      expect(question).toContain('address');
    });

    it('should ask for both need and location in English', () => {
      const question = engine.askClarifyingQuestion(
        ['needCategory', 'location'],
        'en'
      );
      expect(question).toContain('assistance');
      expect(question).toContain('located');
    });

    it('should ask for need category in Spanish', () => {
      const question = engine.askClarifyingQuestion(['needCategory'], 'es');
      expect(question).toContain('asistencia');
      expect(question).toContain('comida');
    });

    it('should ask for location in Spanish', () => {
      const question = engine.askClarifyingQuestion(['location'], 'es');
      expect(question).toContain('ubicación');
      expect(question).toContain('dirección');
    });

    it('should default to English for unsupported languages', () => {
      const question = engine.askClarifyingQuestion(['needCategory'], 'fr');
      expect(question).toContain('What kind of assistance');
    });
  });

  describe('processMessage', () => {
    it('should request clarification when need category is missing', async () => {
      bedrockMock.on(InvokeModelCommand).resolves({
        body: Uint8Array.from(
          Buffer.from(
            JSON.stringify({
              content: [
                {
                  text: JSON.stringify({
                    needCategory: null,
                    location: null,
                    additionalInfo: {},
                    confidence: 0.3,
                  }),
                },
              ],
            })
          )
        ),
      } as any);

      const response = await engine.processMessage(
        'test-session',
        'I need help',
        mockContext
      );

      expect(response.needsMoreInfo).toBe(true);
      expect(response.message).toContain('assistance');
    });

    it('should request clarification when location is missing', async () => {
      bedrockMock.on(InvokeModelCommand).resolves({
        body: Uint8Array.from(
          Buffer.from(
            JSON.stringify({
              content: [
                {
                  text: JSON.stringify({
                    needCategory: 'FOOD',
                    location: null,
                    additionalInfo: {},
                    confidence: 0.9,
                  }),
                },
              ],
            })
          )
        ),
      } as any);

      const response = await engine.processMessage(
        'test-session',
        'I need food',
        mockContext
      );

      expect(response.needsMoreInfo).toBe(true);
      expect(response.message).toContain('location');
    });

    it('should generate response when all information is present', async () => {
      // Mock intent extraction
      bedrockMock
        .on(InvokeModelCommand)
        .resolvesOnce({
          body: Uint8Array.from(
            Buffer.from(
              JSON.stringify({
                content: [
                  {
                    text: JSON.stringify({
                      needCategory: 'FOOD',
                      location: { address: '12345' },
                      additionalInfo: {},
                      confidence: 0.9,
                    }),
                  },
                ],
              })
            )
          ),
        } as any)
        .resolvesOnce({
          body: Uint8Array.from(
            Buffer.from(
              JSON.stringify({
                content: [
                  {
                    text: "I understand you're looking for food assistance. Let me search for resources near you.",
                  },
                ],
              })
            )
          ),
        } as any);

      const response = await engine.processMessage(
        'test-session',
        'I need food in 12345',
        mockContext
      );

      expect(response.needsMoreInfo).toBe(false);
      expect(response.message).toBeTruthy();
    });

    it('should use context location if not in message', async () => {
      const contextWithLocation: SessionContext = {
        ...mockContext,
        userLocation: {
          address: {
            street: '123 Main St',
            city: 'Boston',
            state: 'MA',
            zipCode: '02101',
            country: 'US',
          },
        },
      };

      bedrockMock
        .on(InvokeModelCommand)
        .resolvesOnce({
          body: Uint8Array.from(
            Buffer.from(
              JSON.stringify({
                content: [
                  {
                    text: JSON.stringify({
                      needCategory: 'FOOD',
                      location: null,
                      additionalInfo: {},
                      confidence: 0.9,
                    }),
                  },
                ],
              })
            )
          ),
        } as any)
        .resolvesOnce({
          body: Uint8Array.from(
            Buffer.from(
              JSON.stringify({
                content: [
                  {
                    text: "I'll search for food resources near you.",
                  },
                ],
              })
            )
          ),
        } as any);

      const response = await engine.processMessage(
        'test-session',
        'I need food',
        contextWithLocation
      );

      expect(response.needsMoreInfo).toBe(false);
    });
  });

  describe('extractIntent - fallback', () => {
    it('should extract food category from keywords', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const intent = await engine.extractIntent(
        'I need food',
        mockContext
      );

      expect(intent.needCategory).toBe(NeedCategory.FOOD);
      expect(intent.confidence).toBeGreaterThan(0.5);
    });

    it('should extract housing category from keywords', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const intent = await engine.extractIntent(
        'I need a shelter',
        mockContext
      );

      expect(intent.needCategory).toBe(NeedCategory.HOUSING);
    });

    it('should extract mental health category from keywords', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const intent = await engine.extractIntent(
        'I need counseling',
        mockContext
      );

      expect(intent.needCategory).toBe(NeedCategory.MENTAL_HEALTH);
    });

    it('should extract healthcare category from keywords', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const intent = await engine.extractIntent(
        'I need a doctor',
        mockContext
      );

      expect(intent.needCategory).toBe(NeedCategory.HEALTHCARE);
    });

    it('should extract employment category from keywords', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const intent = await engine.extractIntent(
        'I need a job',
        mockContext
      );

      expect(intent.needCategory).toBe(NeedCategory.EMPLOYMENT);
    });

    it('should extract ZIP code from message', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const intent = await engine.extractIntent(
        'I need food in 12345',
        mockContext
      );

      expect(intent.location?.address?.zipCode).toBe('12345');
    });
  });

  describe('generateResponse - fallback', () => {
    it('should generate fallback response in English', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const intent = {
        needCategory: NeedCategory.FOOD,
        additionalInfo: {},
        confidence: 0.9,
      };

      const response = await engine.generateResponse(intent, mockContext);

      expect(response).toContain('food assistance');
      expect(response).toContain('searching');
    });

    it('should generate fallback response in Spanish', async () => {
      bedrockMock.rejects(new Error('Bedrock unavailable'));

      const spanishContext: SessionContext = {
        ...mockContext,
        language: 'es',
      };

      const intent = {
        needCategory: NeedCategory.HOUSING,
        additionalInfo: {},
        confidence: 0.9,
      };

      const response = await engine.generateResponse(intent, spanishContext);

      expect(response).toContain('Entiendo');
      expect(response).toContain('buscando');
    });
  });
});
