import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import {
  UserIntent,
  ConversationResponse,
  SessionContext,
  NeedCategory,
  Message,
  MAX_CONVERSATION_HISTORY,
} from '../types';
import { config } from '../config';

/**
 * ConversationEngine handles natural language understanding and response generation
 * using Amazon Bedrock for LLM capabilities
 */
export class ConversationEngine {
  private readonly bedrockClient: BedrockRuntimeClient;
  private readonly modelId: string;

  constructor(bedrockClient?: BedrockRuntimeClient, modelId?: string) {
    this.bedrockClient =
      bedrockClient ||
      new BedrockRuntimeClient({ region: config.bedrock.region });
    this.modelId = modelId || config.bedrock.modelId;
  }

  /**
   * Process a user message and generate an appropriate response
   * @param sessionId - The session ID
   * @param message - The user's message
   * @param context - The current session context
   * @returns A conversation response with message and metadata
   */
  async processMessage(
    sessionId: string,
    message: string,
    context: SessionContext
  ): Promise<ConversationResponse> {
    // Extract intent from the message
    const intent = await this.extractIntent(message, context);

    // Check if we need more information
    const missingInfo = this.identifyMissingInformation(intent, context);

    if (missingInfo.length > 0) {
      const clarifyingQuestion = this.askClarifyingQuestion(
        missingInfo,
        context.language
      );
      return {
        message: clarifyingQuestion,
        needsMoreInfo: true,
      };
    }

    // Generate response based on intent and context
    const responseMessage = await this.generateResponse(intent, context);

    return {
      message: responseMessage,
      needsMoreInfo: false,
    };
  }

  /**
   * Extract structured intent from user message using Bedrock
   * @param message - The user's message
   * @param context - The current session context
   * @returns Structured user intent
   */
  async extractIntent(
    message: string,
    context: SessionContext
  ): Promise<UserIntent> {
    const prompt = this.buildIntentExtractionPrompt(message, context);

    try {
      const response = await this.invokeBedrock(prompt);
      const intent = this.parseIntentFromResponse(response);
      return intent;
    } catch (error) {
      // Fallback to keyword-based extraction if Bedrock fails
      return this.fallbackIntentExtraction(message, context);
    }
  }

  /**
   * Generate a conversational response based on intent and context
   * @param intent - The extracted user intent
   * @param context - The current session context
   * @returns Generated response message
   */
  async generateResponse(
    intent: UserIntent,
    context: SessionContext
  ): Promise<string> {
    const prompt = this.buildResponseGenerationPrompt(intent, context);

    try {
      const response = await this.invokeBedrock(prompt);
      return response;
    } catch (error) {
      return this.fallbackResponse(intent, context);
    }
  }

  /**
   * Generate a clarifying question for missing information
   * @param missingInfo - Array of missing information fields
   * @param language - User's preferred language
   * @returns A clarifying question
   */
  askClarifyingQuestion(missingInfo: string[], language: string): string {
    // Import translation utility
    const { getSystemMessage } = require('../utils/language-detector');

    if (missingInfo.includes('needCategory') && missingInfo.includes('location')) {
      return getSystemMessage('bothQuestion', language);
    } else if (missingInfo.includes('needCategory')) {
      return getSystemMessage('needCategoryQuestion', language);
    } else if (missingInfo.includes('location')) {
      return getSystemMessage('locationQuestion', language);
    }

    return getSystemMessage('bothQuestion', language);
  }

  /**
   * Invoke Bedrock model with a prompt
   * @param prompt - The prompt to send
   * @returns The model's response text
   */
  private async invokeBedrock(prompt: string): Promise<string> {
    const payload = {
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    };

    const command = new InvokeModelCommand({
      modelId: this.modelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(payload),
    });

    const response = await this.bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));

    return responseBody.content[0].text;
  }

  /**
   * Build prompt for intent extraction
   */
  private buildIntentExtractionPrompt(
    message: string,
    context: SessionContext
  ): string {
    const conversationHistory = this.formatConversationHistory(
      context.conversationHistory
    );

    const languageInstruction = context.language === 'es' 
      ? 'The user is communicating in Spanish. Consider Spanish language patterns and vocabulary.'
      : 'The user is communicating in English.';

    return `You are an AI assistant helping people find community resources. Extract structured information from the user's message.

${languageInstruction}

Conversation history:
${conversationHistory}

Current message: "${message}"

Extract the following information and respond ONLY with a JSON object:
{
  "needCategory": "FOOD" | "HOUSING" | "MENTAL_HEALTH" | "HEALTHCARE" | "EMPLOYMENT" | null,
  "location": {
    "address": "extracted address if mentioned" | null,
    "coordinates": null
  } | null,
  "additionalInfo": {
    // Any other relevant information mentioned
  },
  "confidence": 0.0 to 1.0
}

Categories:
- FOOD: food banks, meals, groceries, food assistance (comida, alimentos, despensa)
- HOUSING: shelters, housing assistance, rent help, homeless services (vivienda, refugio, alojamiento)
- MENTAL_HEALTH: counseling, therapy, crisis support, mental health services (salud mental, consejería, terapia)
- HEALTHCARE: medical care, clinics, health services, doctors (atención médica, clínica, doctor, médico)
- EMPLOYMENT: job centers, job training, employment services, career help (empleo, trabajo, carrera)

If the user's need is unclear or could fit multiple categories, set confidence below 0.7.
If location is not mentioned, set it to null.`;
  }

  /**
   * Build prompt for response generation
   */
  private buildResponseGenerationPrompt(
    intent: UserIntent,
    context: SessionContext
  ): string {
    const conversationHistory = this.formatConversationHistory(
      context.conversationHistory
    );

    const language = context.language === 'es' ? 'Spanish' : 'English';

    return `You are a compassionate AI assistant helping people find community resources. Generate a helpful response in ${language}.

Conversation history:
${conversationHistory}

User's need: ${intent.needCategory}
User's location: ${intent.location ? JSON.stringify(intent.location) : 'Not provided'}
Additional context: ${JSON.stringify(intent.additionalInfo)}

Generate a brief, empathetic response that:
1. Acknowledges their need
2. Confirms you understand what they're looking for
3. Indicates you're searching for nearby resources
4. Is warm and supportive

Keep the response under 100 words. Respond ONLY with the message text, no JSON or formatting.`;
  }

  /**
   * Format conversation history for prompts
   */
  private formatConversationHistory(history: Message[]): string {
    if (history.length === 0) {
      return '(No previous conversation)';
    }

    // Limit history to prevent token overflow
    const recentHistory = history.slice(-MAX_CONVERSATION_HISTORY);

    return recentHistory
      .map((msg) => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
      .join('\n');
  }

  /**
   * Parse intent from Bedrock response
   */
  private parseIntentFromResponse(response: string): UserIntent {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      return {
        needCategory: parsed.needCategory || null,
        location: parsed.location || undefined,
        additionalInfo: parsed.additionalInfo || {},
        confidence: parsed.confidence || 0.5,
      };
    } catch (error) {
      // Return low-confidence intent if parsing fails
      return {
        needCategory: NeedCategory.FOOD,
        additionalInfo: {},
        confidence: 0.3,
      };
    }
  }

  /**
   * Fallback intent extraction using keyword matching
   */
  private fallbackIntentExtraction(
    message: string,
    context: SessionContext
  ): UserIntent {
    const lowerMessage = message.toLowerCase();

    // Check for category keywords (English and Spanish)
    let needCategory: NeedCategory | null = null;
    let confidence = 0.5;

    const categoryKeywords: Record<NeedCategory, string[]> = {
      [NeedCategory.FOOD]: [
        'food',
        'hungry',
        'meal',
        'eat',
        'grocery',
        'groceries',
        'food bank',
        'pantry',
        'comida',
        'alimentos',
        'hambre',
        'comer',
        'despensa',
      ],
      [NeedCategory.HOUSING]: [
        'housing',
        'shelter',
        'homeless',
        'rent',
        'apartment',
        'place to stay',
        'sleep',
        'vivienda',
        'refugio',
        'alojamiento',
        'casa',
        'dormir',
      ],
      [NeedCategory.MENTAL_HEALTH]: [
        'mental health',
        'counseling',
        'therapy',
        'depression',
        'anxiety',
        'crisis',
        'suicide',
        'salud mental',
        'consejería',
        'terapia',
        'depresión',
        'ansiedad',
      ],
      [NeedCategory.HEALTHCARE]: [
        'doctor',
        'medical',
        'health',
        'clinic',
        'hospital',
        'medicine',
        'sick',
        'médico',
        'doctor',
        'salud',
        'clínica',
        'hospital',
        'medicina',
        'enfermo',
      ],
      [NeedCategory.EMPLOYMENT]: [
        'job',
        'work',
        'employment',
        'career',
        'hire',
        'hiring',
        'resume',
        'trabajo',
        'empleo',
        'carrera',
        'contratar',
        'currículum',
      ],
    };

    for (const [category, keywords] of Object.entries(categoryKeywords)) {
      if (keywords.some((keyword) => lowerMessage.includes(keyword))) {
        needCategory = category as NeedCategory;
        confidence = 0.7;
        break;
      }
    }

    // Check for location information
    let location = context.userLocation;

    // Simple ZIP code detection
    const zipMatch = lowerMessage.match(/\b\d{5}\b/);
    if (zipMatch) {
      location = {
        address: {
          street: '',
          city: '',
          state: '',
          zipCode: zipMatch[0],
          country: 'US',
        },
      };
    }

    return {
      needCategory: needCategory || NeedCategory.FOOD,
      location,
      additionalInfo: {},
      confidence,
    };
  }

  /**
   * Fallback response generation
   */
  private fallbackResponse(
    intent: UserIntent,
    context: SessionContext
  ): string {
    const { getSystemMessage } = require('../utils/language-detector');

    // Get the appropriate acknowledgment message based on category
    let messageKey: keyof typeof import('../utils/language-detector').systemMessages.en;

    switch (intent.needCategory) {
      case NeedCategory.FOOD:
        messageKey = 'acknowledgeFoodNeed';
        break;
      case NeedCategory.HOUSING:
        messageKey = 'acknowledgeHousingNeed';
        break;
      case NeedCategory.MENTAL_HEALTH:
        messageKey = 'acknowledgeMentalHealthNeed';
        break;
      case NeedCategory.HEALTHCARE:
        messageKey = 'acknowledgeHealthcareNeed';
        break;
      case NeedCategory.EMPLOYMENT:
        messageKey = 'acknowledgeEmploymentNeed';
        break;
      default:
        messageKey = 'acknowledgeGeneralNeed';
    }

    const acknowledgment = getSystemMessage(messageKey, context.language);
    const searching = getSystemMessage('searchingResources', context.language);

    return `${acknowledgment} ${searching}`;
  }

  /**
   * Identify what information is missing from the intent
   */
  private identifyMissingInformation(
    intent: UserIntent,
    context: SessionContext
  ): string[] {
    const missing: string[] = [];

    // Check if we have a clear need category
    if (!intent.needCategory || intent.confidence < 0.7) {
      missing.push('needCategory');
    }

    // Check if we have location information
    if (!intent.location && !context.userLocation) {
      missing.push('location');
    }

    return missing;
  }
}
