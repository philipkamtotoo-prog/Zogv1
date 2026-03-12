/**
 * JSON Parser - Unified JSON parsing for LLM responses
 * @module core/llm
 */

export interface ParseResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Safe JSON parse - robust parsing with markdown removal and newline fixing
 * This is the primary parsing function that should be used everywhere
 *
 * @param text - Raw LLM response
 * @returns Parsed object or throws error
 */
export function safeJsonParse<T>(text: string): T {
  let cleaned = text;

  // Step 1: Remove markdown code blocks (```json ... ``` or ``` ... ```)
  cleaned = cleaned.replace(/```(?:json)?\s*/gi, '');
  cleaned = cleaned.replace(/```/g, '');

  // Step 2: Replace newlines inside string values with spaces
  // This regex matches: colon followed by quote, any content, then newline, then more content and closing quote
  // e.g., {"key": "value\nmore"} -> {"key": "value more"}
  cleaned = cleaned.replace(/(["'])(?:(?!\1)[^\\]|\\.)*?\n(?!(?:\1|$))(?:\1|(?:[^\\]|\\.)*?\1)/g, (match) => {
    return match.replace(/\n/g, ' ');
  });

  // Also handle the simpler case: any newlines between quotes
  cleaned = cleaned.replace(/"[^"]*"\s*:/g, (keyPart) => {
    return keyPart.replace(/\n/g, ' ');
  });

  // Step 3: Extract JSON object (find first { and last })
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  // Step 4: Final cleanup - remove any remaining problematic characters
  cleaned = cleaned
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  // Step 5: Parse
  return JSON.parse(cleaned) as T;
}

/**
 * Safe parse with error handling - returns ParseResult instead of throwing
 */
export function safeParseJSON<T>(text: string): ParseResult<T> {
  try {
    const data = safeJsonParse<T>(text);
    return { success: true, data };
  } catch (e) {
    return { success: false, error: String(e) };
  }
}

/**
 * Clean JSON string - remove markdown, fix quotes, trim whitespace
 */
function cleanJson(content: string): string {
  return content
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .replace(/`/g, '')
    .replace(/[""]/g, '"')
    .replace(/['']/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\n/g, ' ')
    .replace(/\r/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract JSON object from content - find first { and last }
 */
function extractJson(cleaned: string): string | null {
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');

  if (first === -1 || last === -1 || last <= first) {
    return null;
  }

  return cleaned.slice(first, last + 1);
}

/**
 * Fix common JSON issues
 */
function fixJson(jsonStr: string): string {
  return jsonStr
    .replace(/'/g, '"')
    .replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":')
    .replace(/,(\s*[}\]])/g, '$1');
}

/**
 * Parse JSON with unified strategy:
 * 1. Clean -> 2. Extract -> 3. Parse
 *
 * @param content - Raw LLM response
 * @returns ParseResult with data or error
 */
export function parseJSON<T>(
  content: string,
  _requiredFields: string[] // Reserved for future validation
): ParseResult<T> {
  // Step 1: Clean
  const cleaned = cleanJson(content);

  // Step 2: Extract
  const jsonStr = extractJson(cleaned);
  if (!jsonStr) {
    return { success: false, error: 'No JSON object found' };
  }

  // Step 3: Parse
  try {
    const parsed = JSON.parse(jsonStr) as T;
    return { success: true, data: parsed };
  } catch (e) {
    // Try to fix and parse again
    try {
      const fixed = fixJson(jsonStr);
      const parsed = JSON.parse(fixed) as T;
      return { success: true, data: parsed };
    } catch (e2) {
      return { success: false, error: `Parse failed: ${e2}` };
    }
  }
}

/**
 * Parse JSON and validate required fields exist
 */
export function parseJSONWithValidation<T extends Record<string, unknown>>(
  content: string,
  requiredFields: string[]
): ParseResult<T> {
  const result = parseJSON<T>(content, requiredFields);

  if (!result.success || !result.data) {
    return result;
  }

  // Validate required fields
  const missing = requiredFields.filter(f => !(f in result.data!));
  if (missing.length > 0) {
    return { success: false, error: `Missing fields: ${missing.join(', ')}` };
  }

  return result;
}
