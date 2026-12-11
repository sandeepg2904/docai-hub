"use client";

import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from "react";

type PDFFile = {
  file: File;
  name: string;
};

type ExtractedPage = {
  pageNumber: number;
  text: string;
};

type DiffToken = {
  type: "same" | "added" | "removed";
  text: string;
};

type PageComparison = {
  pageNumber: number;
  originalText: string;
  revisedText: string;
  originalWordCount: number;
  revisedWordCount: number;
  addedCount: number;
  removedCount: number;
  changed: boolean;
  diff: DiffToken[];
};

type PDFJSModule = {
  GlobalWorkerOptions: {
    workerSrc: string;
  };
  getDocument: (source: {
    data: ArrayBuffer;
  }) => {
    promise: Promise<PDFDocument>;
  };
};

type PDFDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PDFPage>;
};

type PDFPage = {
  getTextContent: () => Promise<PDFTextContent>;
};

type PDFTextContent = {
  items: Array<{
    str?: string;
  }>;
};

type DiffMode = "words" | "characters";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

function normalizeText(
  text: string,
  ignoreCase: boolean,
  ignoreWhitespace: boolean,
): string {
  let result = text.replace(/\u00a0/g, " ");

  if (ignoreWhitespace) {
    result = result.replace(/\s+/g, " ").trim();
  } else {
    result = result.replace(/[ \t]+/g, " ").trim();
  }

  if (ignoreCase) {
    result = result.toLowerCase();
  }

  return result;
}

function tokenize(text: string, mode: DiffMode): string[] {
  if (!text) {
    return [];
  }

  if (mode === "characters") {
    return Array.from(text);
  }

  return text.match(/\S+\s*/g) ?? [];
}

function calculateDiff(
  original: string,
  revised: string,
  mode: DiffMode,
): DiffToken[] {
  const a = tokenize(original, mode);
  const b = tokenize(revised, mode);

  const rows = a.length + 1;
  const columns = b.length + 1;

  if (a.length === 0) {
    return b.length
      ? [{ type: "added", text: b.join("") }]
      : [];
  }

  if (b.length === 0) {
    return a.length
      ? [{ type: "removed", text: a.join("") }]
      : [];
  }

  if (rows * columns > 1_000_000) {
    return [
      {
        type: "removed",
        text: original,
      },
      {
        type: "added",
        text: revised,
      },
    ];
  }

  const matrix: number[][] = Array.from(
    { length: rows },
    () => new Array<number>(columns).fill(0),
  );

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < columns; j += 1) {
      if (a[i - 1] === b[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1] + 1;
      } else {
        matrix[i][j] = Math.max(
          matrix[i - 1][j],
          matrix[i][j - 1],
        );
      }
    }
  }

  const reversed: DiffToken[] = [];
  let i = a.length;
  let j = b.length;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      reversed.push({
        type: "same",
        text: a[i - 1],
      });
      i -= 1;
      j -= 1;
    } else if (
      j > 0 &&
      (i === 0 || matrix[i][j - 1] >= matrix[i - 1][j])
    ) {
      reversed.push({
        type: "added",
        text: b[j - 1],
      });
      j -= 1;
    } else {
      reversed.push({
        type: "removed",
        text: a[i - 1],
      });
      i -= 1;
    }
  }

  reversed.reverse();

  const merged: DiffToken[] = [];

  for (const token of reversed) {
    const last = merged[merged.length - 1];

    if (last && last.type === token.type) {
      last.text += token.text;
    } else {
      merged.push({ ...token });
    }
  }

  return merged;
}

function countTokens(text: string, mode: DiffMode): number {
  return tokenize(text, mode).length;
}

async function loadPDFJS(): Promise<PDFJSModule> {
  const pdfjs = (await import(
    "pdfjs-dist/legacy/build/pdf.mjs"
  )) as unknown as PDFJSModule;

  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.mjs",
    import.meta.url,
  ).toString();

  return pdfjs;
}

async function extractPDFText(
  file: File,
  onProgress?: (current: number, total: number) => void,
): Promise<ExtractedPage[]> {
  const pdfjs = await loadPDFJS();
  const arrayBuffer = await file.arrayBuffer();

  const pdf = await pdfjs.getDocument({
    data: arrayBuffer,
  }).promise;

  const pages: ExtractedPage[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const text = content.items
      .map((item) => item.str ?? "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    pages.push({
      pageNumber,
      text,
    });

    onProgress?.(pageNumber, pdf.numPages);
  }

  return pages;
}

function mergeDiffText(diff: DiffToken[], type: "added" | "removed"): string {
  return diff
    .filter((token) => token.type === type)
    .map((token) => token.text)
    .join("")
    .trim();
}

function DropZone({
  title,
  subtitle,
  file,
  inputRef,
  onFile,
  onClear,
}: {
  title: string;
  subtitle: string;
  file: PDFFile | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      onFile(droppedFile);
    }
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`relative rounded-[28px] border-2 border-dashed p-6 transition-all ${
        dragging
          ? "border-blue-500 bg-blue-50 shadow-[0_15px_45px_rgba(37,99,235,0.12)]"
          : "border-slate-200 bg-white/80 hover:border-blue-300 hover:bg-blue-50/30"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const selected = event.target.files?.[0];

          if (selected) {
            onFile(selected);
          }

          event.target.value = "";
        }}
      />

      {!file ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-3xl shadow-inner">
            📄
          </div>

          <h3 className="text-lg font-bold text-slate-900">{title}</h3>

          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
            {subtitle}
          </p>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-5 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-slate-800"
          >
            Choose PDF
          </button>
        </div>
      ) : (
        <div className="flex min-h-[220px] flex-col justify-between">
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-2xl">
              📕
            </div>

            <p className="break-all text-base font-bold text-slate-900">
              {file.name}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              {(file.file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Replace
            </button>

            <button
              type="button"
              onClick={onClear}
              className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-bold text-red-600 transition hover:bg-red-100"
            >
              Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ComparePDFPage() {
  const [originalFile, setOriginalFile] = useState<PDFFile | null>(null);
  const [revisedFile, setRevisedFile] = useState<PDFFile | null>(null);

  const [originalPages, setOriginalPages] = useState<ExtractedPage[]>([]);
  const [revisedPages, setRevisedPages] = useState<ExtractedPage[]>([]);

  const [comparisons, setComparisons] = useState<PageComparison[]>([]);

  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(true);
  const [diffMode, setDiffMode] = useState<DiffMode>("words");

  const [isComparing, setIsComparing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [showOnlyChanged, setShowOnlyChanged] = useState(false);

  const originalInputRef = useRef<HTMLInputElement>(null);
  const revisedInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      setOriginalPages([]);
      setRevisedPages([]);
    };
  }, []);

  const changedPages = useMemo(
    () => comparisons.filter((page) => page.changed),
    [comparisons],
  );

  const totalAdded = useMemo(
    () => comparisons.reduce((sum, page) => sum + page.addedCount, 0),
    [comparisons],
  );

  const totalRemoved = useMemo(
    () => comparisons.reduce((sum, page) => sum + page.removedCount, 0),
    [comparisons],
  );

  const totalOriginalWords = useMemo(
    () =>
      comparisons.reduce(
        (sum, page) => sum + page.originalWordCount,
        0,
      ),
    [comparisons],
  );

  const totalRevisedWords = useMemo(
    () =>
      comparisons.reduce(
        (sum, page) => sum + page.revisedWordCount,
        0,
      ),
    [comparisons],
  );

  const visibleComparisons = useMemo(() => {
    if (!showOnlyChanged) {
      return comparisons;
    }

    return comparisons.filter((page) => page.changed);
  }, [comparisons, showOnlyChanged]);

  const validatePDF = (file: File): string | null => {
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return "Please select a PDF file.";
    }

    if (file.size > 50 * 1024 * 1024) {
      return "The PDF must be smaller than 50 MB.";
    }

    return null;
  };

  const handleOriginalFile = (file: File) => {
    const validationError = validatePDF(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setOriginalFile({
      file,
      name: file.name,
    });

    setComparisons([]);
    setSelectedPage(null);
  };

  const handleRevisedFile = (file: File) => {
    const validationError = validatePDF(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setRevisedFile({
      file,
      name: file.name,
    });

    setComparisons([]);
    setSelectedPage(null);
  };

  const compareFiles = async () => {
    if (!originalFile || !revisedFile) {
      setError("Please upload both the original and revised PDF.");
      return;
    }

    setIsComparing(true);
    setError("");
    setComparisons([]);
    setSelectedPage(null);
    setProgress(0);
    setStatus("Reading original PDF…");

    try {
      const original = await extractPDFText(
        originalFile.file,
        (current, total) => {
          const percent = Math.round((current / total) * 35);
          setProgress(percent);
          setStatus(
            `Reading original PDF — page ${current} of ${total}`,
          );
        },
      );

      setOriginalPages(original);

      setStatus("Reading revised PDF…");

      const revised = await extractPDFText(
        revisedFile.file,
        (current, total) => {
          const percent = 35 + Math.round((current / total) * 35);
          setProgress(percent);
          setStatus(
            `Reading revised PDF — page ${current} of ${total}`,
          );
        },
      );

      setRevisedPages(revised);

      setStatus("Comparing text…");
      setProgress(75);

      const pageCount = Math.max(
        original.length,
        revised.length,
      );

      const results: PageComparison[] = [];

      for (let index = 0; index < pageCount; index += 1) {
        const pageNumber = index + 1;

        const originalText =
          original[index]?.text ?? "";

        const revisedText =
          revised[index]?.text ?? "";

        const normalizedOriginal = normalizeText(
          originalText,
          ignoreCase,
          ignoreWhitespace,
        );

        const normalizedRevised = normalizeText(
          revisedText,
          ignoreCase,
          ignoreWhitespace,
        );

        const diff = calculateDiff(
          normalizedOriginal,
          normalizedRevised,
          diffMode,
        );

        const addedText = mergeDiffText(diff, "added");
        const removedText = mergeDiffText(diff, "removed");

        const changed =
          normalizedOriginal !== normalizedRevised;

        results.push({
          pageNumber,
          originalText,
          revisedText,
          originalWordCount: countTokens(
            normalizedOriginal,
            "words",
          ),
          revisedWordCount: countTokens(
            normalizedRevised,
            "words",
          ),
          addedCount: countTokens(
            addedText,
            diffMode,
          ),
          removedCount: countTokens(
            removedText,
            diffMode,
          ),
          changed,
          diff,
        });

        const percent =
          75 + Math.round(((index + 1) / pageCount) * 25);

        setProgress(percent);
        setStatus(
          `Comparing page ${pageNumber} of ${pageCount}…`,
        );

        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 0);
        });
      }

      setComparisons(results);
      setSelectedPage(
        results.find((page) => page.changed)?.pageNumber ??
          results[0]?.pageNumber ??
          null,
      );
      setProgress(100);
      setStatus("Comparison complete.");
    } catch (comparisonError) {
      console.error(comparisonError);

      setError(
        "Unable to compare these PDFs. The file may be corrupted, password-protected, or contain unsupported content.",
      );
      setStatus("");
    } finally {
      setIsComparing(false);
    }
  };

  const clearAll = () => {
    setOriginalFile(null);
    setRevisedFile(null);
    setOriginalPages([]);
    setRevisedPages([]);
    setComparisons([]);
    setSelectedPage(null);
    setProgress(0);
    setStatus("");
    setError("");
  };

  const selectedComparison =
    comparisons.find(
      (page) => page.pageNumber === selectedPage,
    ) ?? null;

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-blue-50/40 px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="mb-10 text-center">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700">
            <span>🔎</span>
            PDF Comparison
          </div>

          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
            Compare PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-500 sm:text-lg">
            Compare two PDF documents, identify changed pages, and
            see added and removed text side by side.
          </p>
        </section>

        <section className="rounded-[32px] border border-white/80 bg-white/90 p-5 shadow-[0_25px_80px_rgba(15,23,42,0.08)] backdrop-blur sm:p-7">
          <div className="grid gap-6 lg:grid-cols-2">
            <DropZone
              title="Original PDF"
              subtitle="Upload the earlier or original version of your document."
              file={originalFile}
              inputRef={originalInputRef}
              onFile={handleOriginalFile}
              onClear={() => {
                setOriginalFile(null);
                setComparisons([]);
                setSelectedPage(null);
              }}
            />

            <DropZone
              title="Revised PDF"
              subtitle="Upload the newer version you want to compare against."
              file={revisedFile}
              inputRef={revisedInputRef}
              onFile={handleRevisedFile}
              onClear={() => {
                setRevisedFile(null);
                setComparisons([]);
                setSelectedPage(null);
              }}
            />
          </div>

          <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-slate-900">
                  Comparison settings
                </h2>
                <p className="text-sm text-slate-500">
                  Adjust how the text comparison is performed.
                </p>
              </div>

              <div className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-500 shadow-sm">
                Files stay in your browser
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <input
                  type="checkbox"
                  checked={ignoreCase}
                  onChange={(event) =>
                    setIgnoreCase(event.target.checked)
                  }
                  className="h-4 w-4 accent-blue-600"
                />
                <span className="text-sm font-semibold">
                  Ignore case
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <input
                  type="checkbox"
                  checked={ignoreWhitespace}
                  onChange={(event) =>
                    setIgnoreWhitespace(
                      event.target.checked,
                    )
                  }
                  className="h-4 w-4 accent-blue-600"
                />
                <span className="text-sm font-semibold">
                  Ignore whitespace
                </span>
              </label>

              <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <span className="text-sm font-semibold">
                  Diff mode
                </span>

                <select
                  value={diffMode}
                  onChange={(event) =>
                    setDiffMode(
                      event.target.value as DiffMode,
                    )
                  }
                  className="ml-auto rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-sm font-semibold outline-none focus:border-blue-400"
                >
                  <option value="words">Words</option>
                  <option value="characters">
                    Characters
                  </option>
                </select>
              </label>
            </div>
          </div>

          {error && (
            <div className="mt-5 rounded-2xl border border-red-100 bg-red-50 px-5 py-4 text-sm font-semibold leading-6 text-red-700">
              {error}
            </div>
          )}

          {isComparing && (
            <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-5">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-bold text-blue-900">
                  {status}
                </p>

                <span className="text-sm font-black text-blue-700">
                  {progress}%
                </span>
              </div>

              <div className="mt-3 h-3 overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={compareFiles}
              disabled={
                isComparing ||
                !originalFile ||
                !revisedFile
              }
              className="flex-1 rounded-2xl bg-blue-600 px-6 py-4 text-base font-black text-white shadow-[0_12px_30px_rgba(37,99,235,0.25)] transition hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isComparing
                ? "Comparing PDFs…"
                : "Compare PDFs"}
            </button>

            <button
              type="button"
              onClick={clearAll}
              disabled={isComparing}
              className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-base font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Clear All
            </button>
          </div>
        </section>

        {comparisons.length > 0 && (
          <section className="mt-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-500">
                  Pages compared
                </p>
                <p className="mt-2 text-3xl font-black text-slate-900">
                  {formatNumber(comparisons.length)}
                </p>
              </div>

              <div className="rounded-2xl border border-white bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-500">
                  Changed pages
                </p>
                <p className="mt-2 text-3xl font-black text-amber-600">
                  {formatNumber(changedPages.length)}
                </p>
              </div>

              <div className="rounded-2xl border border-white bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-500">
                  Added
                </p>
                <p className="mt-2 text-3xl font-black text-emerald-600">
                  {formatNumber(totalAdded)}
                </p>
              </div>

              <div className="rounded-2xl border border-white bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-500">
                  Removed
                </p>
                <p className="mt-2 text-3xl font-black text-red-600">
                  {formatNumber(totalRemoved)}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-[28px] border border-white bg-white p-5 shadow-[0_20px_60px_rgba(15,23,42,0.07)] sm:p-7">
              <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-xl font-black">
                    Comparison results
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {formatNumber(totalOriginalWords)} words in
                    original ·{" "}
                    {formatNumber(totalRevisedWords)} words in
                    revised
                  </p>
                </div>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={showOnlyChanged}
                    onChange={(event) =>
                      setShowOnlyChanged(
                        event.target.checked,
                      )
                    }
                    className="h-4 w-4 accent-blue-600"
                  />

                  <span className="text-sm font-bold">
                    Show changed pages only
                  </span>
                </label>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
                <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-3 px-2">
                    <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                      Pages
                    </p>
                  </div>

                  <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1">
                    {visibleComparisons.map((page) => (
                      <button
                        key={page.pageNumber}
                        type="button"
                        onClick={() =>
                          setSelectedPage(
                            page.pageNumber,
                          )
                        }
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          selectedPage ===
                          page.pageNumber
                            ? "border-blue-300 bg-blue-50 shadow-sm"
                            : "border-transparent bg-white hover:border-slate-200 hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-bold">
                            Page {page.pageNumber}
                          </span>

                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              page.changed
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                            }`}
                          />
                        </div>

                        <div className="mt-2 flex gap-2 text-xs font-semibold">
                          {page.changed ? (
                            <>
                              <span className="text-emerald-600">
                                +{page.addedCount}
                              </span>

                              <span className="text-red-600">
                                -{page.removedCount}
                              </span>
                            </>
                          ) : (
                            <span className="text-emerald-600">
                              No changes
                            </span>
                          )}
                        </div>
                      </button>
                    ))}

                    {visibleComparisons.length === 0 && (
                      <div className="rounded-xl bg-white p-4 text-center text-sm text-slate-500">
                        No changed pages.
                      </div>
                    )}
                  </div>
                </aside>

                <div className="min-w-0">
                  {selectedComparison ? (
                    <div>
                      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="text-lg font-black">
                            Page{" "}
                            {
                              selectedComparison.pageNumber
                            }
                          </h3>

                          <p className="mt-1 text-sm text-slate-500">
                            {selectedComparison.changed
                              ? "Changes detected on this page."
                              : "No text changes detected on this page."}
                          </p>
                        </div>

                        <div className="flex gap-2 text-xs font-black">
                          <span className="rounded-full bg-emerald-50 px-3 py-2 text-emerald-700">
                            +{selectedComparison.addedCount}
                          </span>

                          <span className="rounded-full bg-red-50 px-3 py-2 text-red-700">
                            -{selectedComparison.removedCount}
                          </span>
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-2xl border border-slate-200">
                        <div className="grid border-b border-slate-200 bg-slate-50 lg:grid-cols-2">
                          <div className="border-b border-slate-200 px-5 py-4 font-black text-slate-700 lg:border-b-0 lg:border-r">
                            Original
                          </div>

                          <div className="px-5 py-4 font-black text-slate-700">
                            Revised
                          </div>
                        </div>

                        <div className="grid lg:grid-cols-2">
                          <div className="min-h-[350px] border-b border-slate-200 bg-red-50/30 p-5 lg:border-b-0 lg:border-r">
                            {selectedComparison.removedCount >
                            0 ? (
                              <div className="whitespace-pre-wrap break-words text-sm leading-7">
                                {selectedComparison.diff.map(
                                  (token, index) => {
                                    if (
                                      token.type ===
                                      "removed"
                                    ) {
                                      return (
                                        <span
                                          key={`${token.type}-${index}`}
                                          className="rounded bg-red-200 px-1 text-red-900 line-through decoration-red-500"
                                        >
                                          {token.text}
                                        </span>
                                      );
                                    }

                                    if (
                                      token.type ===
                                      "same"
                                    ) {
                                      return (
                                        <span
                                          key={`${token.type}-${index}`}
                                        >
                                          {token.text}
                                        </span>
                                      );
                                    }

                                    return null;
                                  },
                                )}
                              </div>
                            ) : (
                              <p className="text-sm leading-7 text-slate-600">
                                {selectedComparison.originalText ||
                                  "No text extracted from this page."}
                              </p>
                            )}
                          </div>

                          <div className="min-h-[350px] bg-emerald-50/30 p-5">
                            {selectedComparison.addedCount >
                            0 ? (
                              <div className="whitespace-pre-wrap break-words text-sm leading-7">
                                {selectedComparison.diff.map(
                                  (token, index) => {
                                    if (
                                      token.type ===
                                      "added"
                                    ) {
                                      return (
                                        <span
                                          key={`${token.type}-${index}`}
                                          className="rounded bg-emerald-200 px-1 text-emerald-900"
                                        >
                                          {token.text}
                                        </span>
                                      );
                                    }

                                    if (
                                      token.type ===
                                      "same"
                                    ) {
                                      return (
                                        <span
                                          key={`${token.type}-${index}`}
                                        >
                                          {token.text}
                                        </span>
                                      );
                                    }

                                    return null;
                                  },
                                )}
                              </div>
                            ) : (
                              <p className="text-sm leading-7 text-slate-600">
                                {selectedComparison.revisedText ||
                                  "No text extracted from this page."}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <div className="rounded-2xl border border-red-100 bg-red-50 p-4">
                          <p className="text-xs font-black uppercase tracking-wider text-red-500">
                            Removed text
                          </p>

                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-red-900">
                            {mergeDiffText(
                              selectedComparison.diff,
                              "removed",
                            ) || "None"}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                          <p className="text-xs font-black uppercase tracking-wider text-emerald-600">
                            Added text
                          </p>

                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-emerald-900">
                            {mergeDiffText(
                              selectedComparison.diff,
                              "added",
                            ) || "None"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-center">
                      <div>
                        <div className="text-5xl">📄</div>

                        <h3 className="mt-4 font-black text-slate-900">
                          Select a page
                        </h3>

                        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                          Select a page from the list to inspect
                          its differences.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-amber-100 bg-amber-50 p-5">
              <div className="flex gap-3">
                <span className="text-xl">💡</span>

                <div>
                  <h3 className="font-black text-amber-900">
                    Important
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-amber-800">
                    This comparison checks selectable PDF text.
                    Scanned or image-only PDFs may show little or
                    no text difference. Run OCR on scanned documents
                    first. Visual-only changes such as font, color,
                    image, spacing, or layout changes may not be
                    detected by this text comparison.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="mt-10 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <div className="text-2xl">🔒</div>
            <h3 className="mt-3 font-black">Private</h3>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              PDF text is extracted locally in your browser.
            </p>
          </div>

          <div className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <div className="text-2xl">⚡</div>
            <h3 className="mt-3 font-black">Fast</h3>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              No upload to a comparison server is required.
            </p>
          </div>

          <div className="rounded-2xl border border-white bg-white p-5 shadow-sm">
            <div className="text-2xl">📊</div>
            <h3 className="mt-3 font-black">Detailed</h3>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              See changed pages plus added and removed text.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}