import { SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from '../types';

/**
 * Language detection and translation utilities
 */

/**
 * Detect language from user message using simple heuristics
 * @param message - The user's message
 * @returns Detected language code ('en' or 'es')
 */
export function detectLanguage(message: string): string {
  const lowerMessage = message.toLowerCase();

  // Spanish indicators
  const spanishIndicators = [
    'necesito',
    'ayuda',
    'comida',
    'vivienda',
    'trabajo',
    'empleo',
    'salud',
    'mental',
    'médico',
    'doctor',
    'dónde',
    'donde',
    'estoy',
    'busco',
    'quiero',
    'puedo',
    'hola',
    'gracias',
    'por favor',
    'sí',
    'no',
  ];

  // Count Spanish indicators
  let spanishScore = 0;
  for (const indicator of spanishIndicators) {
    if (lowerMessage.includes(indicator)) {
      spanishScore++;
    }
  }

  // If we have 2 or more Spanish indicators, consider it Spanish
  if (spanishScore >= 2) {
    return 'es';
  }

  // Default to English
  return DEFAULT_LANGUAGE;
}

/**
 * System message translations
 */
export const systemMessages = {
  en: {
    needCategoryQuestion:
      "I'd like to help you find resources. What kind of assistance are you looking for? For example: food, housing, mental health services, healthcare, or employment.",
    locationQuestion:
      'To find resources near you, could you please share your location? You can provide an address or ZIP code.',
    bothQuestion:
      "I'd like to help you find resources. What kind of assistance are you looking for, and where are you located?",
    searchingResources: "I'm searching for resources near you.",
    expandedSearch: 'I expanded the search radius to find resources for you.',
    noResourcesFound:
      "I couldn't find any resources in your area. Please try a different location or category.",
    resourcesNearYou: 'Here are some resources near you:',
    errorSearching:
      'I encountered an issue while searching for resources. Please try again.',
    acknowledgeFoodNeed: 'I understand you need help with food assistance.',
    acknowledgeHousingNeed: 'I understand you need help with housing resources.',
    acknowledgeMentalHealthNeed:
      'I understand you need help with mental health services.',
    acknowledgeHealthcareNeed: 'I understand you need help with healthcare services.',
    acknowledgeEmploymentNeed: 'I understand you need help with employment services.',
    acknowledgeGeneralNeed: 'I understand you need help with resources.',
  },
  es: {
    needCategoryQuestion:
      'Me gustaría ayudarte a encontrar recursos. ¿Qué tipo de asistencia estás buscando? Por ejemplo: comida, vivienda, servicios de salud mental, atención médica o empleo.',
    locationQuestion:
      'Para encontrar recursos cerca de ti, ¿podrías compartir tu ubicación? Puedes proporcionar una dirección o código postal.',
    bothQuestion:
      'Me gustaría ayudarte a encontrar recursos. ¿Qué tipo de asistencia estás buscando y dónde te encuentras?',
    searchingResources: 'Estoy buscando recursos cerca de ti.',
    expandedSearch: 'Amplié el radio de búsqueda para encontrar recursos para ti.',
    noResourcesFound:
      'No pude encontrar recursos en tu área. Por favor, intenta con una ubicación o categoría diferente.',
    resourcesNearYou: 'Aquí hay algunos recursos cerca de ti:',
    errorSearching:
      'Encontré un problema al buscar recursos. Por favor, inténtalo de nuevo.',
    acknowledgeFoodNeed: 'Entiendo que necesitas ayuda con asistencia alimentaria.',
    acknowledgeHousingNeed: 'Entiendo que necesitas ayuda con recursos de vivienda.',
    acknowledgeMentalHealthNeed:
      'Entiendo que necesitas ayuda con servicios de salud mental.',
    acknowledgeHealthcareNeed:
      'Entiendo que necesitas ayuda con servicios de atención médica.',
    acknowledgeEmploymentNeed: 'Entiendo que necesitas ayuda con servicios de empleo.',
    acknowledgeGeneralNeed: 'Entiendo que necesitas ayuda con recursos.',
  },
};

/**
 * Get a translated system message
 * @param key - The message key
 * @param language - The language code
 * @returns The translated message
 */
export function getSystemMessage(
  key: keyof typeof systemMessages.en,
  language: string
): string {
  const lang = SUPPORTED_LANGUAGES.includes(language as any) ? language : DEFAULT_LANGUAGE;
  return systemMessages[lang as keyof typeof systemMessages][key];
}

/**
 * Validate language code
 * @param language - The language code to validate
 * @returns True if valid, false otherwise
 */
export function isValidLanguage(language: string): boolean {
  return SUPPORTED_LANGUAGES.includes(language as any);
}
