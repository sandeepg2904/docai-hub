"use client";

import {
  ChangeEvent,
  DragEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import Tesseract from "tesseract.js";

type PdfJsPage = {
  getTextContent: () => Promise<{
    items: Array<{
      str?: string;
    }>;
  }>;
  getViewport: (options: { scale: number }) => {
    width: number;
    height: number;
  };
  render: (options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: {
      width: number;
      height: number;
    };
  }) => {
    promise: Promise<void>;
  };
};

type PdfJsDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
};

type PdfJsModule = {
  GlobalWorkerOptions: {
    workerSrc: string;
  };
  getDocument: (options: { data: Uint8Array }) => {
    promise: Promise<PdfJsDocument>;
  };
};

type TranslationResult = {
  pageNumber: number;
  originalText: string;
  translatedText: string;
};

type TranslationResponse = {
  success?: boolean;
  sourceLanguage?: string;
  targetLanguage?: string;
  translations?: TranslationResult[];
  error?: string;
  code?: string;
};

type LanguageOption = {
  value: string;
  label: string;
};

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const OCR_TEXT_THRESHOLD = 20;
const OCR_SCALE = 1.8;

const LANGUAGES: LanguageOption[] = [
  { value: "English", label: "English" },
  { value: "Hindi", label: "Hindi" },
  { value: "Marathi", label: "Marathi" },
  { value: "Bengali", label: "Bengali" },
  { value: "Gujarati", label: "Gujarati" },
  { value: "Tamil", label: "Tamil" },
  { value: "Telugu", label: "Telugu" },
  { value: "Kannada", label: "Kannada" },
  { value: "Malayalam", label: "Malayalam" },
  { value: "Punjabi", label: "Punjabi" },
  { value: "Urdu", label: "Urdu" },
  { value: "French", label: "French" },
  { value: "German", label: "German" },
  { value: "Spanish", label: "Spanish" },
  { value: "Portuguese", label: "Portuguese" },
  { value: "Italian", label: "Italian" },
  { value: "Dutch", label: "Dutch" },
  { value: "Russian", label: "Russian" },
  { value: "Ukrainian", label: "Ukrainian" },
  { value: "Polish", label: "Polish" },
  { value: "Turkish", label: "Turkish" },
  { value: "Arabic", label: "Arabic" },
  { value: "Persian", label: "Persian" },
  { value: "Hebrew", label: "Hebrew" },
  { value: "Chinese", label: "Chinese" },
  { value: "Japanese", label: "Japanese" },
  { value: "Korean", label: "Korean" },
];

const SOURCE_LANGUAGES: LanguageOption[] = [
  { value: "auto", label: "Auto-detect" },
  ...LANGUAGES,
];

const OCR_LANGUAGE_MAP: Record<string, string> = {
  English: "eng",
  Hindi: "hin",
  Marathi: "mar",
  Bengali: "ben",
  Gujarati: "guj",
  Tamil: "tam",
  Telugu: "tel",
  Kannada: "kan",
  Malayalam: "mal",
  Punjabi: "pan",
  Urdu: "urd",
  French: "fra",
  German: "deu",
  Spanish: "spa",
  Portuguese: "por",
  Italian: "ita",
  Dutch: "nld",
  Russian: "rus",
  Ukrainian: "ukr",
  Polish: "pol",
  Turkish: "tur",
  Arabic: "ara",
  Persian: "fas",
  Hebrew: "heb",
  Chinese: "chi_sim",
  Japanese: "jpn",
  Korean: "kor",
};

const getFreshPdfBytes = (buffer: ArrayBuffer): Uint8Array => {
  const copy = new Uint8Array(new ArrayBuffer(buffer.byteLength));
  copy.set(new Uint8Array(buffer));
  return copy;
};

const createFreshUint8Array = (bytes: Uint8Array): Uint8Array => {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy;
};

async function loadPdfJs(): Promise<PdfJsModule> {
  const pdfjs =
    (await import(
      "pdfjs-dist/legacy/build/pdf.mjs"
    )) as unknown as PdfJsModule;

  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.mjs";

  return pdfjs;
}

function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getOcrLanguage(sourceLanguage: string): string {
  if (sourceLanguage === "auto") {
    return "eng";
  }

  return OCR_LANGUAGE_MAP[sourceLanguage] || "eng";
}

async function extractPageText(
  page: PdfJsPage,
): Promise<string> {
  const textContent = await page.getTextContent();

  return normalizeText(
    textContent.items
      .map((item) => item.str || "")
      .join(" "),
  );
}

async function renderPageToCanvas(
  page: PdfJsPage,
): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({
    scale: OCR_SCALE,
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not create a canvas for OCR.");
  }

  await page.render({
    canvasContext: context,
    viewport,
  }).promise;

  return canvas;
}

async function runOcr(
  page: PdfJsPage,
  sourceLanguage: string,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const canvas = await renderPageToCanvas(page);
  const language = getOcrLanguage(sourceLanguage);

  const result = await Tesseract.recognize(
    canvas,
    language,
    {
      logger: (message) => {
        if (
          message.status === "recognizing text" &&
          typeof message.progress === "number"
        ) {
          onProgress?.(message.progress);
        }
      },
    },
  );

  return normalizeText(result.data.text);
}

function splitTextForPdf(
  text: string,
  maxChars = 82,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];

  let current = "";

  for (const word of words) {
    if (!word) {
      continue;
    }

    if (!current) {
      current = word;
      continue;
    }

    if ((current + " " + word).length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

async function buildTranslatedPdf(
  translations: TranslationResult[],
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  for (const pageTranslation of translations) {
    const page = pdfDoc.addPage();

    const pageWidth = page.getWidth();
    const pageHeight = page.getHeight();

    const margin = 45;
    const maxWidth = pageWidth - margin * 2;

    let y = pageHeight - margin;

    const titleSize = 15;
    const bodySize = 10.5;
    const lineHeight = 15;

    page.drawText(
      `Page ${pageTranslation.pageNumber}`,
      {
        x: margin,
        y,
        size: titleSize,
        font,
        color: rgb(0.12, 0.25, 0.55),
      },
    );

    y -= 28;

    const lines = splitTextForPdf(
      pageTranslation.translatedText,
      Math.max(40, Math.floor(maxWidth / 6)),
    );

    for (const line of lines) {
      if (y < margin + lineHeight) {
        const nextPage = pdfDoc.addPage();
        y = nextPage.getHeight() - margin;

        nextPage.drawText(
          `Page ${pageTranslation.pageNumber} — continued`,
          {
            x: margin,
            y,
            size: titleSize,
            font,
            color: rgb(0.12, 0.25, 0.55),
          },
        );

        y -= 28;
      }

      const currentPage = pdfDoc.getPages()[
        pdfDoc.getPageCount() - 1
      ];

      currentPage.drawText(line, {
        x: margin,
        y,
        size: bodySize,
        font,
        color: rgb(0.12, 0.15, 0.2),
      });

      y -= lineHeight;
    }
  }

  return pdfDoc.save();
}

export default function TranslatePdfPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PdfJsDocument | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);

  const [sourceLanguage, setSourceLanguage] = useState("auto");
  const [targetLanguage, setTargetLanguage] = useState("Hindi");

  const [pageTexts, setPageTexts] = useState<TranslationResult[]>([]);
  const [selectedPage, setSelectedPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);

  const [translationProgress, setTranslationProgress] =
    useState(0);

  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const [dragActive, setDragActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    return () => {
      setPdfDocument(null);
    };
  }, []);

  useEffect(() => {
    const renderPreview = async () => {
      if (!pdfDocument || !canvasRef.current) {
        return;
      }

      try {
        const page = await pdfDocument.getPage(currentPage);

        const viewport = page.getViewport({
          scale: 1.2,
        });

        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");

        if (!context) {
          return;
        }

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        await page.render({
          canvasContext: context,
          viewport,
        }).promise;
      } catch (previewError) {
        console.error("PDF preview error:", previewError);
      }
    };

    void renderPreview();
  }, [pdfDocument, currentPage]);

  const resetState = () => {
    setFile(null);
    setPdfBytes(null);
    setPdfDocument(null);
    setCurrentPage(1);
    setPageCount(0);
    setPageTexts([]);
    setSelectedPage(1);
    setLoading(false);
    setExtracting(false);
    setOcrRunning(false);
    setOcrProgress(0);
    setTranslationProgress(0);
    setStatus("");
    setError("");
  };

  const processFile = async (selectedFile: File) => {
    setError("");
    setStatus("");
    setPageTexts([]);
    setSelectedPage(1);

    if (selectedFile.type !== "application/pdf") {
      setError("Please select a PDF file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("The PDF must be 50 MB or smaller.");
      return;
    }

    setFile(selectedFile);
    setExtracting(true);

    try {
      const buffer = await selectedFile.arrayBuffer();

      const originalBytes = getFreshPdfBytes(buffer);

      const pdfjs = await loadPdfJs();

      const loadingBytes = createFreshUint8Array(originalBytes);

      const document = await pdfjs.getDocument({
        data: loadingBytes,
      }).promise;

      setPdfBytes(originalBytes);
      setPdfDocument(document);
      setPageCount(document.numPages);
      setCurrentPage(1);

      const extractedPages: TranslationResult[] = [];

      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
        setStatus(
          `Reading page ${pageNumber} of ${document.numPages}...`,
        );

        const page = await document.getPage(pageNumber);

        let text = await extractPageText(page);

        if (text.length < OCR_TEXT_THRESHOLD) {
          setOcrRunning(true);
          setOcrProgress(0);

          setStatus(
            `Running OCR on page ${pageNumber} of ${document.numPages}...`,
          );

          text = await runOcr(
            page,
            sourceLanguage,
            (progress) => {
              setOcrProgress(Math.round(progress * 100));
            },
          );

          setOcrRunning(false);
          setOcrProgress(0);
        }

        extractedPages.push({
          pageNumber,
          originalText:
            text ||
            "[No readable text was detected on this page.]",
          translatedText: "",
        });
      }

      const readablePages = extractedPages.filter(
        (page) =>
          page.originalText &&
          !page.originalText.startsWith(
            "[No readable text",
          ),
        );

      if (readablePages.length === 0) {
        throw new Error(
          "No readable text could be extracted from this PDF. Try a clearer scanned PDF or use a supported OCR source language.",
        );
      }

      setPageTexts(extractedPages);
      setStatus(
        `Ready. Extracted text from ${readablePages.length} of ${extractedPages.length} pages.`,
      );
    } catch (processingError) {
      console.error("PDF processing error:", processingError);

      setError(
        processingError instanceof Error
          ? processingError.message
          : "Could not read the PDF.",
      );

      setFile(null);
      setPdfBytes(null);
      setPdfDocument(null);
      setPageCount(0);
      setPageTexts([]);
    } finally {
      setExtracting(false);
      setOcrRunning(false);
      setOcrProgress(0);
    }
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      void processFile(selectedFile);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      void processFile(droppedFile);
    }
  };

  const translatePdf = async () => {
    if (!file || pageTexts.length === 0) {
      setError("Please upload a PDF first.");
      return;
    }

    setLoading(true);
    setError("");
    setStatus("Sending extracted text to Gemini...");
    setTranslationProgress(10);

    try {
      const readablePages = pageTexts.filter(
        (page) =>
          page.originalText &&
          !page.originalText.startsWith(
            "[No readable text",
          ),
      );

      if (readablePages.length === 0) {
        throw new Error(
          "There is no readable text available to translate.",
        );
      }

      setTranslationProgress(25);

      const response = await fetch("/api/translate-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pages: readablePages.map((page) => ({
            pageNumber: page.pageNumber,
            text: page.originalText,
          })),
          targetLanguage,
          sourceLanguage,
        }),
      });

      const data =
        (await response.json()) as TranslationResponse;

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Translation failed. Please try again.",
        );
      }

      if (
        !data.translations ||
        data.translations.length === 0
      ) {
        throw new Error(
          "Gemini returned no translated pages.",
        );
      }

      setTranslationProgress(90);

      const translatedMap = new Map(
        data.translations.map((translation) => [
          translation.pageNumber,
          translation.translatedText,
        ]),
      );

      const updatedPages = pageTexts.map((page) => ({
        ...page,
        translatedText:
          translatedMap.get(page.pageNumber) || "",
      }));

      setPageTexts(updatedPages);
      setTranslationProgress(100);
      setStatus(
        `Translation complete: ${data.translations.length} page(s) translated to ${targetLanguage}.`,
      );
    } catch (translationError) {
      console.error(
        "Translation error:",
        translationError,
      );

      setError(
        translationError instanceof Error
          ? translationError.message
          : "Translation failed.",
      );

      setStatus("");
      setTranslationProgress(0);
    } finally {
      setLoading(false);
    }
  };

  const downloadTranslatedPdf = async () => {
    const translatedPages = pageTexts.filter(
      (page) => page.translatedText.trim().length > 0,
    );

    if (translatedPages.length === 0) {
      setError(
        "Translate the PDF before downloading the translated version.",
      );
      return;
    }

    try {
      setError("");
      setStatus("Creating translated PDF...");

      const output = await buildTranslatedPdf(
        translatedPages,
      );

      const outputBuffer = new ArrayBuffer(output.byteLength);
      new Uint8Array(outputBuffer).set(output);

      const blob = new Blob([outputBuffer], {
        type: "application/pdf",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const baseName =
        file?.name.replace(/\.pdf$/i, "") ||
        "translated-document";

      link.href = url;
      link.download = `${baseName}-${targetLanguage.toLowerCase()}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setStatus("Translated PDF downloaded successfully.");
    } catch (downloadError) {
      console.error(
        "Translated PDF generation error:",
        downloadError,
      );

      setError(
        downloadError instanceof Error
          ? downloadError.message
          : "Could not create the translated PDF.",
      );
    }
  };

  const selectedTranslation =
    pageTexts.find(
      (page) => page.pageNumber === selectedPage,
    ) || null;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-800">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <div className="inline-flex items-center rounded-full bg-sky-100 px-4 py-2 text-sm font-semibold text-sky-700 shadow-[inset_2px_2px_5px_rgba(255,255,255,0.9),inset_-2px_-2px_5px_rgba(148,163,184,0.25)]">
            AI PDF Tool
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Translate PDF
          </h1>

          <p className="mt-3 max-w-3xl text-slate-600">
            Translate text-based and scanned PDFs using Gemini.
            Scanned pages are automatically processed with OCR
            when selectable PDF text is unavailable.
          </p>
        </div>

        <section className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <div className="rounded-3xl bg-white p-6 shadow-[8px_8px_20px_rgba(148,163,184,0.22),-6px_-6px_18px_rgba(255,255,255,0.95)]">
            <h2 className="text-lg font-bold text-slate-900">
              Translation settings
            </h2>

            <div className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="source-language"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Source language
                </label>

                <select
                  id="source-language"
                  value={sourceLanguage}
                  onChange={(event) =>
                    setSourceLanguage(event.target.value)
                  }
                  disabled={loading || extracting}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                >
                  {SOURCE_LANGUAGES.map((language) => (
                    <option
                      key={language.value}
                      value={language.value}
                    >
                      {language.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="target-language"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Translate to
                </label>

                <select
                  id="target-language"
                  value={targetLanguage}
                  onChange={(event) =>
                    setTargetLanguage(event.target.value)
                  }
                  disabled={loading || extracting}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                >
                  {LANGUAGES.map((language) => (
                    <option
                      key={language.value}
                      value={language.value}
                    >
                      {language.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`mt-6 rounded-3xl border-2 border-dashed p-6 text-center transition ${
                dragActive
                  ? "border-sky-400 bg-sky-50"
                  : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl shadow-[4px_4px_12px_rgba(148,163,184,0.2),-3px_-3px_10px_rgba(255,255,255,0.95)]">
                📄
              </div>

              <p className="mt-4 font-semibold text-slate-800">
                Drop your PDF here
              </p>

              <p className="mt-1 text-sm text-slate-500">
                or choose a file from your device
              </p>

              <label className="mt-4 inline-flex cursor-pointer rounded-2xl bg-sky-600 px-5 py-3 text-sm font-bold text-white shadow-[4px_4px_10px_rgba(56,189,248,0.25)] transition hover:bg-sky-700">
                Choose PDF
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <p className="mt-3 text-xs text-slate-400">
                Maximum file size: 50 MB
              </p>
            </div>

            {file && (
              <div className="mt-5 rounded-2xl bg-sky-50 p-4">
                <p className="truncate text-sm font-semibold text-sky-900">
                  {file.name}
                </p>

                <p className="mt-1 text-xs text-sky-700">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                  {pageCount > 0
                    ? ` • ${pageCount} page${pageCount === 1 ? "" : "s"}`
                    : ""}
                </p>
              </div>
            )}

            {extracting && (
              <div className="mt-5 rounded-2xl bg-amber-50 p-4">
                <p className="text-sm font-semibold text-amber-900">
                  {status || "Reading PDF..."}
                </p>

                {ocrRunning && (
                  <div className="mt-3">
                    <div className="h-2 overflow-hidden rounded-full bg-amber-100">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all"
                        style={{
                          width: `${ocrProgress}%`,
                        }}
                      />
                    </div>

                    <p className="mt-2 text-xs text-amber-700">
                      OCR progress: {ocrProgress}%
                    </p>
                  </div>
                )}
              </div>
            )}

            {!extracting &&
              pageTexts.length > 0 && (
                <div className="mt-5 rounded-2xl bg-emerald-50 p-4">
                  <p className="text-sm font-semibold text-emerald-900">
                    PDF text is ready for translation.
                  </p>

                  <p className="mt-1 text-xs text-emerald-700">
                    Text extraction automatically falls back to
                    OCR for scanned pages.
                  </p>
                </div>
              )}

            <button
              type="button"
              onClick={translatePdf}
              disabled={
                loading ||
                extracting ||
                pageTexts.length === 0
              }
              className="mt-6 w-full rounded-2xl bg-indigo-600 px-5 py-3.5 font-bold text-white shadow-[5px_5px_12px_rgba(99,102,241,0.25)] transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Translating with Gemini..."
                : "Translate PDF"}
            </button>

            {loading && (
              <div className="mt-4">
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all"
                    style={{
                      width: `${translationProgress}%`,
                    }}
                  />
                </div>

                <p className="mt-2 text-center text-xs text-slate-500">
                  {translationProgress}%
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={downloadTranslatedPdf}
              disabled={
                loading ||
                !pageTexts.some(
                  (page) =>
                    page.translatedText.trim().length > 0,
                )
              }
              className="mt-3 w-full rounded-2xl bg-white px-5 py-3.5 font-bold text-indigo-700 ring-1 ring-indigo-100 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Download Translated PDF
            </button>

            {file && (
              <button
                type="button"
                onClick={resetState}
                disabled={loading || extracting}
                className="mt-3 w-full rounded-2xl bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-200 disabled:opacity-50"
              >
                Remove PDF
              </button>
            )}

            {error && (
              <div className="mt-5 rounded-2xl border border-red-100 bg-red-50 p-4">
                <p className="text-sm font-semibold text-red-800">
                  {error}
                </p>
              </div>
            )}

            {status && !error && !extracting && (
              <p className="mt-4 text-center text-xs text-slate-500">
                {status}
              </p>
            )}
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="rounded-3xl bg-white p-5 shadow-[8px_8px_20px_rgba(148,163,184,0.22),-6px_-6px_18px_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-bold text-slate-900">
                    PDF preview
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Page {currentPage} of {pageCount || 0}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.max(1, page - 1),
                      )
                    }
                    disabled={currentPage <= 1}
                    className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-600 disabled:opacity-40"
                  >
                    ←
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.min(
                          pageCount || 1,
                          page + 1,
                        ),
                      )
                    }
                    disabled={
                      currentPage >= pageCount ||
                      pageCount === 0
                    }
                    className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-600 disabled:opacity-40"
                  >
                    →
                  </button>
                </div>
              </div>

              <div className="mt-5 flex min-h-[620px] items-center justify-center overflow-auto rounded-2xl bg-slate-100 p-4">
                {pdfDocument ? (
                  <canvas
                    ref={canvasRef}
                    className="max-h-[580px] max-w-full rounded-lg bg-white shadow-lg"
                  />
                ) : (
                  <div className="text-center text-sm text-slate-400">
                    <div className="text-4xl">📄</div>
                    <p className="mt-3">
                      Upload a PDF to preview it.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-[8px_8px_20px_rgba(148,163,184,0.22),-6px_-6px_18px_rgba(255,255,255,0.95)]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Translation
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Original and translated text
                  </p>
                </div>

                {selectedTranslation && (
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                    Page {selectedTranslation.pageNumber}
                  </span>
                )}
              </div>

              {pageTexts.length > 0 ? (
                <>
                  <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
                    {pageTexts.map((page) => (
                      <button
                        key={page.pageNumber}
                        type="button"
                        onClick={() =>
                          setSelectedPage(page.pageNumber)
                        }
                        className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
                          selectedPage === page.pageNumber
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {page.pageNumber}
                      </button>
                    ))}
                  </div>

                  {selectedTranslation && (
                    <div className="mt-3 grid gap-4">
                      <div>
                        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                          Original
                        </p>

                        <div className="min-h-[260px] max-h-[360px] overflow-auto rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                          {selectedTranslation.originalText}
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-indigo-500">
                          {targetLanguage}
                        </p>

                        <div className="min-h-[260px] max-h-[360px] overflow-auto rounded-2xl bg-indigo-50 p-4 text-sm leading-6 text-slate-700">
                          {selectedTranslation.translatedText ||
                            "Translation will appear here after you run Translate PDF."}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-5 flex min-h-[620px] items-center justify-center rounded-2xl bg-slate-50 text-center text-sm text-slate-400">
                  <div>
                    <div className="text-4xl">🌐</div>
                    <p className="mt-3">
                      Upload a PDF to extract and translate
                      its text.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-3xl bg-white p-6 shadow-[8px_8px_20px_rgba(148,163,184,0.18),-6px_-6px_18px_rgba(255,255,255,0.95)]">
          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl bg-sky-50 p-5">
              <div className="text-2xl">📖</div>
              <h3 className="mt-3 font-bold text-slate-900">
                Text PDFs
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Selectable PDF text is extracted directly for
                fast translation.
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 p-5">
              <div className="text-2xl">🔎</div>
              <h3 className="mt-3 font-bold text-slate-900">
                Scanned PDFs
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Pages without readable PDF text automatically
                use OCR before translation.
              </p>
            </div>

            <div className="rounded-2xl bg-indigo-50 p-5">
              <div className="text-2xl">✨</div>
              <h3 className="mt-3 font-bold text-slate-900">
                Gemini translation
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Gemini translates the extracted content while
                preserving page-by-page organization.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}