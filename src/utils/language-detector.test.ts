import {
  detectLanguage,
  getSystemMessage,
  isValidLanguage,
  systemMessages,
} from './language-detector';

describe('Language Detector', () => {
  describe('detectLanguage', () => {
    it('should detect English for English messages', () => {
      expect(detectLanguage('I need help with food')).toBe('en');
      expect(detectLanguage('Looking for a job')).toBe('en');
      expect(detectLanguage('Where can I find a shelter?')).toBe('en');
    });

    it('should detect Spanish for Spanish messages', () => {
      expect(detectLanguage('Necesito ayuda con comida')).toBe('es');
      expect(detectLanguage('Busco trabajo')).toBe('es');
      expect(detectLanguage('Dónde puedo encontrar vivienda?')).toBe('es');
    });

    it('should detect Spanish with multiple indicators', () => {
      expect(detectLanguage('Hola, necesito ayuda por favor')).toBe('es');
      expect(detectLanguage('Quiero buscar trabajo')).toBe('es');
    });

    it('should default to English for ambiguous messages', () => {
      expect(detectLanguage('Hello')).toBe('en');
      expect(detectLanguage('12345')).toBe('en');
      expect(detectLanguage('')).toBe('en');
    });

    it('should handle mixed case', () => {
      expect(detectLanguage('NECESITO AYUDA')).toBe('es');
      expect(detectLanguage('I NEED HELP')).toBe('en');
    });
  });

  describe('getSystemMessage', () => {
    it('should return English messages for "en" language', () => {
      const message = getSystemMessage('needCategoryQuestion', 'en');
      expect(message).toContain('help you find resources');
      expect(message).not.toContain('ayudarte');
    });

    it('should return Spanish messages for "es" language', () => {
      const message = getSystemMessage('needCategoryQuestion', 'es');
      expect(message).toContain('ayudarte a encontrar recursos');
      expect(message).not.toContain('help you');
    });

    it('should default to English for invalid language codes', () => {
      const message = getSystemMessage('needCategoryQuestion', 'fr');
      expect(message).toContain('help you find resources');
    });

    it('should return correct messages for all keys', () => {
      const keys = Object.keys(systemMessages.en) as Array<keyof typeof systemMessages.en>;
      
      keys.forEach(key => {
        const enMessage = getSystemMessage(key, 'en');
        const esMessage = getSystemMessage(key, 'es');
        
        expect(enMessage).toBeTruthy();
        expect(esMessage).toBeTruthy();
        expect(enMessage).not.toBe(esMessage);
      });
    });
  });

  describe('isValidLanguage', () => {
    it('should return true for supported languages', () => {
      expect(isValidLanguage('en')).toBe(true);
      expect(isValidLanguage('es')).toBe(true);
    });

    it('should return false for unsupported languages', () => {
      expect(isValidLanguage('fr')).toBe(false);
      expect(isValidLanguage('de')).toBe(false);
      expect(isValidLanguage('zh')).toBe(false);
      expect(isValidLanguage('')).toBe(false);
    });
  });

  describe('systemMessages', () => {
    it('should have matching keys in English and Spanish', () => {
      const enKeys = Object.keys(systemMessages.en);
      const esKeys = Object.keys(systemMessages.es);
      
      expect(enKeys.sort()).toEqual(esKeys.sort());
    });

    it('should have non-empty messages for all keys', () => {
      Object.values(systemMessages.en).forEach(message => {
        expect(message.length).toBeGreaterThan(0);
      });
      
      Object.values(systemMessages.es).forEach(message => {
        expect(message.length).toBeGreaterThan(0);
      });
    });
  });
});
