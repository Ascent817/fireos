import { describe, it, expect } from 'vitest';
import { detectAndRedactPhi, containsPhi } from './phi-detector';
import { PHI_REDACTION_TOKENS } from '@fireos/config';

describe('PHI Detector — detectAndRedactPhi', () => {
  it('returns no detection on clean text', () => {
    const result = detectAndRedactPhi('Chainsaw 1 needs blade sharpening. Engine 7 fuel level low.');
    expect(result.phiDetected).toBe(false);
    expect(result.detectedTypes).toHaveLength(0);
    expect(result.redactedText).toBe('Chainsaw 1 needs blade sharpening. Engine 7 fuel level low.');
  });

  it('redacts SSN pattern', () => {
    const result = detectAndRedactPhi('Patient SSN is 123-45-6789, transported to general.');
    expect(result.phiDetected).toBe(true);
    expect(result.detectedTypes).toContain('SSN');
    expect(result.redactedText).toContain(PHI_REDACTION_TOKENS.SSN);
    expect(result.redactedText).not.toContain('123-45-6789');
  });

  it('redacts US phone number', () => {
    const result = detectAndRedactPhi('Call back at (714) 555-1234 for follow-up.');
    expect(result.phiDetected).toBe(true);
    expect(result.detectedTypes).toContain('PHONE');
    expect(result.redactedText).toContain(PHI_REDACTION_TOKENS.PHONE);
    expect(result.redactedText).not.toContain('714');
  });

  it('redacts email address', () => {
    const result = detectAndRedactPhi('Contact patient at john.doe@example.com');
    expect(result.phiDetected).toBe(true);
    expect(result.detectedTypes).toContain('EMAIL');
    expect(result.redactedText).not.toContain('john.doe@example.com');
  });

  it('redacts date of birth', () => {
    const result = detectAndRedactPhi('DOB: 03/15/1978, male, diabetic.');
    expect(result.phiDetected).toBe(true);
    expect(result.detectedTypes).toContain('DOB');
    expect(result.redactedText).not.toContain('03/15/1978');
  });

  it('redacts street address', () => {
    const result = detectAndRedactPhi('Transported patient from 456 Oak Avenue to the hospital.');
    expect(result.phiDetected).toBe(true);
    expect(result.detectedTypes).toContain('ADDRESS');
  });

  it('redacts multiple PHI types in one transcript', () => {
    const transcript =
      'Patient John Smith, DOB 01/01/1960, SSN 987-65-4321, called from (800) 555-9999. Transported from 789 Main Street.';
    const result = detectAndRedactPhi(transcript);
    expect(result.phiDetected).toBe(true);
    expect(result.detectedTypes.length).toBeGreaterThan(1);
    expect(result.redactedText).not.toContain('987-65-4321');
    expect(result.redactedText).not.toContain('800');
    expect(result.redactedText).not.toContain('01/01/1960');
  });

  it('is idempotent — redacting twice produces same result', () => {
    const text = 'SSN: 111-22-3333';
    const first = detectAndRedactPhi(text).redactedText;
    const second = detectAndRedactPhi(first).redactedText;
    expect(first).toBe(second);
  });

  it('preserves non-PHI content around redacted sections', () => {
    const result = detectAndRedactPhi('Before 123-45-6789 After');
    expect(result.redactedText).toContain('Before');
    expect(result.redactedText).toContain('After');
    expect(result.redactedText).toContain(PHI_REDACTION_TOKENS.SSN);
  });
});

describe('PHI Detector — containsPhi', () => {
  it('returns false for clean operational text', () => {
    expect(containsPhi('Pump pressure at 150 PSI, all apparatus in service.')).toBe(false);
  });

  it('returns true for text with SSN', () => {
    expect(containsPhi('SSN 000-00-0000 detected')).toBe(true);
  });

  it('returns true for text with phone number', () => {
    expect(containsPhi('Call 555-123-4567')).toBe(true);
  });
});
