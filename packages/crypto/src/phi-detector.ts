/**
 * PHI (Protected Health Information) detection and redaction.
 *
 * HIPAA requires that PHI be protected. In a voice-native system where
 * firefighters narrate patient-related information, transcripts must be
 * scanned for PHI patterns before storage and before sharing.
 *
 * This module implements a rules-based (regex) approach for MVP.
 * Phase 2 will augment this with an NER model for higher recall.
 *
 * Strategy:
 *   1. Raw transcript stored encrypted (ADMIN-only access)
 *   2. PHI-redacted transcript stored for general access
 *   3. Users see only the redacted version to confirm accuracy
 */
import { PHI_REDACTION_TOKENS } from '@fireos/config';

export interface PhiDetectionResult {
  /** The redacted transcript safe for general storage */
  redactedText: string;
  /** Whether any PHI was detected */
  phiDetected: boolean;
  /** List of PHI types found */
  detectedTypes: Array<keyof typeof PHI_REDACTION_TOKENS>;
}

/**
 * PHI pattern definitions.
 * Each pattern includes the regex and the redaction token type.
 * Ordered from most-specific to least-specific to avoid double-replacement.
 */
const PHI_PATTERNS: Array<{
  type: keyof typeof PHI_REDACTION_TOKENS;
  pattern: RegExp;
}> = [
  // Social Security Numbers: 123-45-6789 or 123 45 6789
  {
    type: 'SSN',
    pattern: /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/g,
  },
  // Phone numbers: (123) 456-7890, 123-456-7890, 1234567890, +1 123 456 7890
  {
    type: 'PHONE',
    pattern: /(?:\+1[-\s]?)?\(?\d{3}\)?[-\s]\d{3}[-\s]\d{4}\b/g,
  },
  // Email addresses
  {
    type: 'EMAIL',
    pattern: /\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b/g,
  },
  // Dates of birth: common formats (Jan 1 1970, 01/01/1970, 1970-01-01)
  {
    type: 'DOB',
    pattern:
      /\b(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{2}[\/\-]\d{2})\b/gi,
  },
  // Medical record numbers: MRN followed by digits
  {
    type: 'MEDICAL',
    pattern: /\b(?:MRN|medical record|patient[# ]+(?:number|no\.?|id)?)[:\s#]*\d{4,10}\b/gi,
  },
  // Street addresses: number + street name + type abbreviation
  {
    type: 'ADDRESS',
    pattern:
      /\b\d{1,5}\s+[A-Za-z0-9\s]{1,40}(?:Street|St|Avenue|Ave|Boulevard|Blvd|Road|Rd|Drive|Dr|Court|Ct|Lane|Ln|Way|Circle|Cir|Place|Pl|Highway|Hwy|Route|Rte)\b\.?/gi,
  },
  // Patient names following "patient" keyword (heuristic)
  {
    type: 'NAME',
    pattern: /\b(?:patient(?:'s)?\s+name(?:\s+is)?|patient\s+is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/g,
  },
];

/**
 * Scans the provided transcript for PHI patterns and redacts all matches.
 *
 * @param transcript - Raw ASR transcript
 * @returns          - Detection result with redacted text and metadata
 */
export function detectAndRedactPhi(transcript: string): PhiDetectionResult {
  let redactedText = transcript;
  const detectedTypes = new Set<keyof typeof PHI_REDACTION_TOKENS>();

  for (const { type, pattern } of PHI_PATTERNS) {
    // Reset lastIndex for global regexes (important when reusing between calls)
    pattern.lastIndex = 0;
    const token = PHI_REDACTION_TOKENS[type];
    const replaced = redactedText.replace(pattern, token);
    if (replaced !== redactedText) {
      detectedTypes.add(type);
      redactedText = replaced;
    }
    // Reset again after use
    pattern.lastIndex = 0;
  }

  return {
    redactedText,
    phiDetected: detectedTypes.size > 0,
    detectedTypes: [...detectedTypes],
  };
}

/**
 * Quick check: returns true if any PHI pattern matches the text.
 * Cheaper than full redaction when you only need a boolean.
 */
export function containsPhi(text: string): boolean {
  for (const { pattern } of PHI_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      pattern.lastIndex = 0;
      return true;
    }
    pattern.lastIndex = 0;
  }
  return false;
}
