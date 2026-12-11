import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

type TranslationPage = {
  pageNumber: number;
  text: string;
};

type TranslationRequest = {
  pages: TranslationPage[];
  targetLanguage: string;
  sourceLanguage?: string;
};

type GeminiTranslation = {
  pageNumber: number;
  translatedText: string;
};

const MAX_PAGES = 200;
const MAX_CHARS_PER_PAGE = 12_000;
const BATCH_SIZE = 8;

const MAX_GEMINI_RETRIES = 4;
const INITIAL_RETRY_DELAY_MS = 1500;

function getErrorStatus(error: unknown): number {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }

  return 500;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "An unexpected error occurred while translating the PDF.";
}

function isRetryableGeminiError(error: unknown): boolean {
  const status = getErrorStatus(error);
  const message = getErrorMessage(error);

  if ([429, 500, 502, 503, 504].includes(status)) {
    return true;
  }

  return /temporarily unavailable|high demand|resource.?exhausted|rate.?limit|unavailable|timeout|overloaded/i.test(
    message,
  );
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function normalizePageText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cleanJsonText(text: string): string {
  const trimmed = text.trim();

  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }

  return trimmed;
}

function parseGeminiTranslations(
  responseText: string,
  expectedPageNumbers: number[],
): GeminiTranslation[] {
  const cleaned = cleanJsonText(responseText);

  let parsed: unknown;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(
      "Gemini returned an invalid translation response. Please try again.",
    );
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Gemini returned an invalid translation response.");
  }

  const expected = new Set(expectedPageNumbers);

  const translations = parsed
    .map((item): GeminiTranslation | null => {
      if (
        typeof item !== "object" ||
        item === null ||
        !("pageNumber" in item) ||
        !("translatedText" in item)
      ) {
        return null;
      }

      const pageNumber = Number(item.pageNumber);
      const translatedText = String(item.translatedText ?? "");

      if (!Number.isInteger(pageNumber) || !expected.has(pageNumber)) {
        return null;
      }

      return {
        pageNumber,
        translatedText,
      };
    })
    .filter((item): item is GeminiTranslation => item !== null);

  return translations;
}

async function generateTranslationWithRetry(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
) {
  let lastError: unknown = null;

  for (
    let attempt = 1;
    attempt <= MAX_GEMINI_RETRIES;
    attempt++
  ) {
    try {
      return await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "array",
            items: {
              type: "object",
              properties: {
                pageNumber: {
                  type: "integer",
                },
                translatedText: {
                  type: "string",
                },
              },
              required: [
                "pageNumber",
                "translatedText",
              ],
            },
          },
        },
      });
    } catch (error) {
      lastError = error;

      const retryable = isRetryableGeminiError(error);

      console.error(
        `Gemini request failed (attempt ${attempt}/${MAX_GEMINI_RETRIES}):`,
        error,
      );

      if (!retryable || attempt === MAX_GEMINI_RETRIES) {
        throw error;
      }

      const delay =
        INITIAL_RETRY_DELAY_MS *
        Math.pow(2, attempt - 1);

      console.log(
        `Gemini temporarily unavailable. Retrying in ${delay}ms...`,
      );

      await sleep(delay);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini translation failed.");
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Gemini API is not configured. Add GEMINI_API_KEY to .env.local and restart the development server.",
          code: "missing_gemini_api_key",
        },
        { status: 500 },
      );
    }

    let body: TranslationRequest;

    try {
      body = (await request.json()) as TranslationRequest;
    } catch {
      return NextResponse.json(
        {
          error: "Invalid request body.",
          code: "invalid_request",
        },
        { status: 400 },
      );
    }

    const {
      pages,
      targetLanguage,
      sourceLanguage,
    } = body;

    if (!Array.isArray(pages) || pages.length === 0) {
      return NextResponse.json(
        {
          error: "No PDF page text was provided.",
          code: "no_pages",
        },
        { status: 400 },
      );
    }

    if (pages.length > MAX_PAGES) {
      return NextResponse.json(
        {
          error: `This translation tool supports up to ${MAX_PAGES} pages at a time.`,
          code: "too_many_pages",
        },
        { status: 400 },
      );
    }

    if (
      typeof targetLanguage !== "string" ||
      targetLanguage.trim().length === 0
    ) {
      return NextResponse.json(
        {
          error: "Please select a target language.",
          code: "missing_target_language",
        },
        { status: 400 },
      );
    }

    const normalizedPages: TranslationPage[] =
      pages
        .map((page) => ({
          pageNumber: Number(page.pageNumber),
          text: normalizePageText(
            String(page.text ?? ""),
          ).slice(0, MAX_CHARS_PER_PAGE),
        }))
        .filter(
          (page) =>
            Number.isInteger(page.pageNumber) &&
            page.pageNumber >= 1 &&
            page.text.length > 0,
        );

    if (normalizedPages.length === 0) {
      return NextResponse.json(
        {
          error:
            "No readable text was found in the PDF. Scanned/image-only PDFs need OCR before translation.",
          code: "no_extractable_text",
        },
        { status: 400 },
      );
    }

    const ai = new GoogleGenAI({
      apiKey,
    });

    const model =
      process.env.GEMINI_TRANSLATION_MODEL ||
      "gemini-3.8-flash";

    const allTranslations: GeminiTranslation[] = [];

    for (
      let batchStart = 0;
      batchStart < normalizedPages.length;
      batchStart += BATCH_SIZE
    ) {
      const batch = normalizedPages.slice(
        batchStart,
        batchStart + BATCH_SIZE,
      );

      const pagePayload = batch.map((page) => ({
        pageNumber: page.pageNumber,
        text: page.text,
      }));

      const sourceLanguageInstruction =
        sourceLanguage &&
        sourceLanguage.trim() &&
        sourceLanguage.toLowerCase() !== "auto"
          ? `The source language is ${sourceLanguage.trim()}.`
          : "Detect the source language automatically when necessary.";

      const prompt = `
You are a professional document translator.

Translate the supplied PDF page text into ${targetLanguage.trim()}.

${sourceLanguageInstruction}

Important rules:

1. Translate faithfully.
2. Preserve the original meaning and tone.
3. Do not summarize.
4. Do not add explanations, comments, or notes.
5. Preserve paragraph breaks where reasonably possible.
6. Preserve headings, labels, lists, numbers, dates, names, and terminology.
7. Do not translate proper names unless they are normally translated in the target language.
8. Return exactly one result for every supplied page.
9. Keep the original pageNumber values exactly.
10. Return ONLY valid JSON matching the requested schema.

Pages to translate:

${JSON.stringify(pagePayload)}
`;

      try {
        const response =
          await generateTranslationWithRetry(
            ai,
            model,
            prompt,
          );

        const responseText = response.text?.trim();

        if (!responseText) {
          throw new Error(
            "Gemini returned an empty translation response.",
          );
        }

        const translations =
          parseGeminiTranslations(
            responseText,
            batch.map(
              (page) => page.pageNumber,
            ),
          );

        if (
          translations.length !== batch.length
        ) {
          throw new Error(
            "Gemini did not return a translation for every requested page.",
          );
        }

        allTranslations.push(...translations);
      } catch (error) {
        const status = getErrorStatus(error);
        const message = getErrorMessage(error);

        console.error(
          "Gemini translation batch failed:",
          error,
        );

        if (
          status === 401 ||
          status === 403 ||
          /api.?key|authentication|permission|unauthorized|forbidden/i.test(
            message,
          )
        ) {
          return NextResponse.json(
            {
              error:
                "Gemini authentication failed. Check GEMINI_API_KEY in .env.local and make sure the API key has Gemini API access.",
              code: "gemini_auth_error",
            },
            { status: 401 },
          );
        }

        if (
          status === 429 ||
          /quota|rate.?limit|resource.?exhausted/i.test(
            message,
          )
        ) {
          return NextResponse.json(
            {
              error:
                "Gemini API quota or rate limit was reached. Please wait and try again.",
              code: "gemini_quota_error",
            },
            { status: 429 },
          );
        }

        if (
          status === 503 ||
          /high demand|temporarily unavailable|unavailable|overloaded/i.test(
            message,
          )
        ) {
          return NextResponse.json(
            {
              error:
                "Gemini is temporarily experiencing high demand. The request was retried automatically, but the service is still unavailable. Please wait a little and try again.",
              code: "gemini_temporarily_unavailable",
            },
            { status: 503 },
          );
        }

        if (
          status === 400 &&
          /context|token|too large|maximum|size/i.test(
            message,
          )
        ) {
          return NextResponse.json(
            {
              error:
                "This PDF contains too much text for one translation request. Try a smaller PDF or split the document into smaller parts.",
              code: "gemini_context_error",
            },
            { status: 400 },
          );
        }

        return NextResponse.json(
          {
            error:
              message ||
              "Gemini could not translate the PDF. Please try again.",
            code: "gemini_translation_error",
          },
          { status: 502 },
        );
      }
    }

    const translationMap = new Map<
      number,
      GeminiTranslation
    >();

    for (const translation of allTranslations) {
      translationMap.set(
        translation.pageNumber,
        translation,
      );
    }

    const translations = normalizedPages.map(
      (page) => ({
        pageNumber: page.pageNumber,
        originalText: page.text,
        translatedText:
          translationMap.get(
            page.pageNumber,
          )?.translatedText ?? "",
      }),
    );

    return NextResponse.json({
      success: true,
      sourceLanguage:
        sourceLanguage &&
        sourceLanguage.trim()
          ? sourceLanguage.trim()
          : "auto",
      targetLanguage: targetLanguage.trim(),
      translations,
    });
  } catch (error) {
    console.error(
      "Translate PDF route error:",
      error,
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while translating the PDF.",
        code: "translate_pdf_error",
      },
      { status: 500 },
    );
  }
}