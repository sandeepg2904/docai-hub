
"use client";

import {
  ChangeEvent,
  DragEvent,
  useRef,
  useState,
} from "react";

type CompressionMode = "recommended" | "smaller" | "maximum" | "custom";

type CompressionResult = {
  originalSize: number;
  compressedSize: number;
  targetReduction: number;
  actualReduction: number;
  targetDifference: number;
  targetReached: boolean;
  compressionApplied: boolean;
  targetSize: number;
  dpi: number;
  jpegQuality: number;
};

const MAX_FILE_SIZE = 100 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  const value = bytes / Math.pow(1024, index);

  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${
    units[index]
  }`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export default function CompressPDFPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<CompressionMode>("recommended");
  const [customReduction, setCustomReduction] = useState(50);

  const [isCompressing, setIsCompressing] = useState(false);
  const [result, setResult] = useState<CompressionResult | null>(null);

  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const openFilePicker = () => {
    inputRef.current?.click();
  };

  const resetResult = () => {
    setResult(null);
    setError("");
  };

  const validateFile = (selectedFile: File): boolean => {
    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please choose a valid PDF file.");
      return false;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError(
        "This PDF is larger than the 100 MB limit. Please choose a smaller file."
      );
      return false;
    }

    return true;
  };

  const selectFile = (selectedFile: File) => {
    resetResult();

    if (!validateFile(selectedFile)) {
      setFile(null);
      return;
    }

    setFile(selectedFile);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) {
      return;
    }

    selectFile(selectedFile);

    // Allow selecting the same file again later.
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (!droppedFile) {
      return;
    }

    selectFile(droppedFile);
  };

  const getTargetReduction = (): number => {
    switch (mode) {
      case "recommended":
        return 50;

      case "smaller":
        return 65;

      case "maximum":
        return 80;

      case "custom":
        return clamp(customReduction, 1, 90);

      default:
        return 50;
    }
  };

  const getModeLabel = (): string => {
    switch (mode) {
      case "recommended":
        return "Recommended";

      case "smaller":
        return "Smaller file";

      case "maximum":
        return "Maximum compression";

      case "custom":
        return "Custom";

      default:
        return "Recommended";
    }
  };

  const compressPDF = async () => {
    if (!file) {
      setError("Please choose a PDF file first.");
      return;
    }

    resetResult();
    setIsCompressing(true);

    try {
      const targetReduction = clamp(getTargetReduction(), 1, 90);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("targetReduction", String(targetReduction));

      const response = await fetch("/api/compress-pdf", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let message = "We couldn't compress this PDF. Please try again.";

        try {
          const data = await response.json();

          if (typeof data?.error === "string") {
            message = data.error;
          }
        } catch {
          // Keep the default message.
        }

        if (response.status === 413) {
          message =
            "This PDF is larger than the 100 MB limit. Please choose a smaller file.";
        }

        setError(message);
        return;
      }

      const blob = await response.blob();

      if (!blob || blob.size === 0) {
        setError("We couldn't create a compressed PDF. Please try again.");
        return;
      }

      const headerNumber = (name: string, fallback: number): number => {
        const value = response.headers.get(name);

        if (!value) {
          return fallback;
        }

        const parsed = Number(value);

        return Number.isFinite(parsed) ? parsed : fallback;
      };

      const originalSize = headerNumber(
        "X-Original-Size",
        file.size
      );

      const compressedSize = headerNumber(
        "X-Compressed-Size",
        blob.size
      );

      const actualReduction = headerNumber(
        "X-Actual-Reduction",
        originalSize > 0
          ? ((originalSize - compressedSize) / originalSize) * 100
          : 0
      );

      const targetDifference = headerNumber(
        "X-Target-Difference",
        Math.abs(targetReduction - actualReduction)
      );

      const targetReachedHeader =
        response.headers.get("X-Target-Reached");

      const compressionAppliedHeader =
        response.headers.get("X-Compression-Applied");

      const targetReached =
        targetReachedHeader === "true"
          ? true
          : targetDifference <= 5;

      const compressionApplied =
        compressionAppliedHeader === "true"
          ? true
          : compressedSize < originalSize;

      const targetSize = headerNumber(
        "X-Target-Size",
        originalSize * (1 - targetReduction / 100)
      );

      const dpi = headerNumber("X-Compression-DPI", 0);
      const jpegQuality = headerNumber("X-JPEG-Quality", 0);

      setResult({
        originalSize,
        compressedSize,
        targetReduction,
        actualReduction,
        targetDifference,
        targetReached,
        compressionApplied,
        targetSize,
        dpi,
        jpegQuality,
      });

      // Store the generated PDF temporarily in the browser.
      // It is downloaded only when the user clicks the button.
      const downloadUrl = URL.createObjectURL(blob);

      (
        window as Window & {
          __compressedPdfUrl?: string;
        }
      ).__compressedPdfUrl = downloadUrl;
    } catch (err) {
      console.error("Compression error:", err);

      setError(
        "We couldn't compress this PDF. Please check your connection and try again."
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const downloadCompressedPDF = () => {
    const downloadUrl = (
      window as Window & {
        __compressedPdfUrl?: string;
      }
    ).__compressedPdfUrl;

    if (!downloadUrl) {
      setError("The compressed PDF is no longer available. Please compress it again.");
      return;
    }

    const originalName = file?.name ?? "document.pdf";

    const baseName = originalName
      .replace(/\.pdf$/i, "")
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
      .trim();

    const safeBaseName = baseName || "document";

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = `${safeBaseName}-compressed.pdf`;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const removeFile = () => {
    const existingUrl = (
      window as Window & {
        __compressedPdfUrl?: string;
      }
    ).__compressedPdfUrl;

    if (existingUrl) {
      URL.revokeObjectURL(existingUrl);
    }

    (
      window as Window & {
        __compressedPdfUrl?: string;
      }
    ).__compressedPdfUrl = undefined;

    setFile(null);
    setResult(null);
    setError("");
  };

  const compressAnother = () => {
    removeFile();
    setMode("recommended");
    setCustomReduction(50);

    setTimeout(() => {
      inputRef.current?.click();
    }, 0);
  };

  const reductionSaved =
    result && result.originalSize > result.compressedSize
      ? result.originalSize - result.compressedSize
      : 0;

  const selectedModeDescription = (() => {
    switch (mode) {
      case "recommended":
        return "Best balance of file size and quality.";

      case "smaller":
        return "Reduce the size more for easier sharing.";

      case "maximum":
        return "Smallest possible file size; image quality may be reduced.";

      case "custom":
        return `Try to reduce the file size by about ${customReduction}%.`;

      default:
        return "";
    }
  })();

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm">
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 21h14" />
            </svg>

            PDF Compression
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Compress PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Make your PDF smaller and easier to share, while keeping it clear
            and readable.
          </p>
        </div>

        {/* Main Card */}
        <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-8">
          {!file ? (
            <>
              {/* Upload Area */}
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => {
                  setIsDragging(false);
                }}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-8 text-center transition sm:p-12 ${
                  isDragging
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100"
                }`}
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                  <svg
                    className="h-8 w-8"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M12 18v-6" />
                    <path d="m9 15 3-3 3 3" />
                  </svg>
                </div>

                <h2 className="mt-6 text-xl font-semibold text-slate-900">
                  Drop your PDF here
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  or choose a PDF from your device
                </p>

                <button
                  type="button"
                  onClick={openFilePicker}
                  className="mt-6 inline-flex items-center justify-center rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                >
                  Choose a PDF
                </button>

                <p className="mt-4 text-xs text-slate-400">
                  PDF only · Maximum file size: 100 MB
                </p>
              </div>

              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </>
          ) : (
            <>
              {/* Selected File */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                      <svg
                        className="h-6 w-6"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <path d="M14 2v6h6" />
                        <path d="M8 15h8" />
                        <path d="M8 11h3" />
                      </svg>
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-emerald-600">
                        Ready to compress
                      </p>

                      <p className="mt-1 truncate font-semibold text-slate-900">
                        {file.name}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {formatBytes(file.size)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={removeFile}
                    disabled={isCompressing}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Change PDF
                  </button>
                </div>
              </div>

              {/* Compression Options */}
              {!result && (
                <div className="mt-8">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        Choose compression level
                      </h2>

                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        Pick how much you want to reduce the file size. We&apos;ll
                        automatically balance file size and quality.
                      </p>
                    </div>

                    <div className="text-sm font-medium text-slate-500">
                      Target:{" "}
                      <span className="text-slate-900">
                        {getTargetReduction()}% smaller
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3">
                    {/* Recommended */}
                    <button
                      type="button"
                      onClick={() => setMode("recommended")}
                      disabled={isCompressing}
                      className={`relative w-full rounded-2xl border p-4 text-left transition ${
                        mode === "recommended"
                          ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-100"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            mode === "recommended"
                              ? "border-blue-600 bg-blue-600"
                              : "border-slate-300"
                          }`}
                        >
                          {mode === "recommended" && (
                            <span className="h-2 w-2 rounded-full bg-white" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              Recommended
                            </span>

                            <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
                              Best balance
                            </span>
                          </div>

                          <p className="mt-1 text-sm leading-6 text-slate-500">
                            Best balance of file size and quality.
                          </p>
                        </div>

                        <span className="shrink-0 text-sm font-semibold text-slate-700">
                          ~50%
                        </span>
                      </div>
                    </button>

                    {/* Smaller File */}
                    <button
                      type="button"
                      onClick={() => setMode("smaller")}
                      disabled={isCompressing}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        mode === "smaller"
                          ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-100"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            mode === "smaller"
                              ? "border-blue-600 bg-blue-600"
                              : "border-slate-300"
                          }`}
                        >
                          {mode === "smaller" && (
                            <span className="h-2 w-2 rounded-full bg-white" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-slate-900">
                            Smaller file
                          </span>

                          <p className="mt-1 text-sm leading-6 text-slate-500">
                            Reduce the size more for easier sharing.
                          </p>
                        </div>

                        <span className="shrink-0 text-sm font-semibold text-slate-700">
                          ~65%
                        </span>
                      </div>
                    </button>

                    {/* Maximum */}
                    <button
                      type="button"
                      onClick={() => setMode("maximum")}
                      disabled={isCompressing}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        mode === "maximum"
                          ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-100"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            mode === "maximum"
                              ? "border-blue-600 bg-blue-600"
                              : "border-slate-300"
                          }`}
                        >
                          {mode === "maximum" && (
                            <span className="h-2 w-2 rounded-full bg-white" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-slate-900">
                            Maximum compression
                          </span>

                          <p className="mt-1 text-sm leading-6 text-slate-500">
                            Smallest possible file size; image quality may be
                            reduced.
                          </p>
                        </div>

                        <span className="shrink-0 text-sm font-semibold text-slate-700">
                          ~80%
                        </span>
                      </div>
                    </button>

                    {/* Custom */}
                    <button
                      type="button"
                      onClick={() => setMode("custom")}
                      disabled={isCompressing}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        mode === "custom"
                          ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-100"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            mode === "custom"
                              ? "border-blue-600 bg-blue-600"
                              : "border-slate-300"
                          }`}
                        >
                          {mode === "custom" && (
                            <span className="h-2 w-2 rounded-full bg-white" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-slate-900">
                            Custom
                          </span>

                          <p className="mt-1 text-sm leading-6 text-slate-500">
                            Choose your preferred size reduction.
                          </p>
                        </div>

                        <span className="shrink-0 text-sm font-semibold text-slate-700">
                          {customReduction}%
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Custom Slider */}
                  {mode === "custom" && (
                    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="custom-reduction"
                          className="text-sm font-semibold text-slate-900"
                        >
                          Size reduction
                        </label>

                        <span className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-slate-900 shadow-sm">
                          {customReduction}%
                        </span>
                      </div>

                      <input
                        id="custom-reduction"
                        type="range"
                        min="1"
                        max="90"
                        step="1"
                        value={customReduction}
                        onChange={(event) =>
                          setCustomReduction(Number(event.target.value))
                        }
                        disabled={isCompressing}
                        className="mt-5 h-2 w-full cursor-pointer accent-blue-600"
                      />

                      <div className="mt-2 flex justify-between text-xs text-slate-400">
                        <span>1%</span>
                        <span>90%</span>
                      </div>
                    </div>
                  )}

                  {/* Quality Notice */}
                  <div className="mt-5 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <svg
                      className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M12 9v4" />
                      <path d="M12 17h.01" />
                      <path d="M10.3 3.5 2.9 17a2 2 0 0 0 1.8 3h14.6a2 2 0 0 0 1.8-3L13.7 3.5a2 2 0 0 0-3.4 0Z" />
                    </svg>

                    <div>
                      <p className="text-sm font-semibold text-amber-900">
                        A quick note about quality
                      </p>

                      <p className="mt-1 text-sm leading-6 text-amber-800">
                        Higher compression may reduce the clarity of images,
                        especially in scanned documents and PDFs containing
                        photos. We&apos;ll try to keep your document clear and
                        readable while reducing its size.
                      </p>
                    </div>
                  </div>

                  {/* Selected Mode */}
                  <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {getModeLabel()}:
                    </span>{" "}
                    {selectedModeDescription}
                  </div>

                  {/* Compress Button */}
                  <button
                    type="button"
                    onClick={compressPDF}
                    disabled={isCompressing}
                    className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-blue-600 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isCompressing ? (
                      <>
                        <svg
                          className="h-5 w-5 animate-spin"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <circle
                            cx="12"
                            cy="12"
                            r="9"
                            stroke="currentColor"
                            strokeOpacity="0.3"
                            strokeWidth="3"
                          />

                          <path
                            d="M21 12a9 9 0 0 0-9-9"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                        </svg>

                        Compressing your PDF...
                      </>
                    ) : (
                      <>
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M12 3v12" />
                          <path d="m7 10 5 5 5-5" />
                          <path d="M5 21h14" />
                        </svg>

                        Compress PDF
                      </>
                    )}
                  </button>

                  {isCompressing && (
                    <div className="mt-4 rounded-xl bg-blue-50 px-4 py-3 text-center text-sm text-blue-700">
                      Finding the best balance between size and quality.
                    </div>
                  )}
                </div>
              )}

              {/* Result */}
              {result && (
                <div className="mt-2">
                  <div
                    className={`rounded-2xl border p-6 ${
                      result.compressionApplied
                        ? "border-emerald-200 bg-emerald-50"
                        : "border-amber-200 bg-amber-50"
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-4">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                            result.compressionApplied
                              ? "bg-emerald-100 text-emerald-600"
                              : "bg-amber-100 text-amber-600"
                          }`}
                        >
                          {result.compressionApplied ? (
                            <svg
                              className="h-6 w-6"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                            >
                              <path d="m5 12 4 4L19 6" />
                            </svg>
                          ) : (
                            <svg
                              className="h-6 w-6"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M12 9v4" />
                              <path d="M12 17h.01" />
                              <path d="M10.3 3.5 2.9 17a2 2 0 0 0 1.8 3h14.6a2 2 0 0 0 1.8-3L13.7 3.5a2 2 0 0 0-3.4 0Z" />
                            </svg>
                          )}
                        </div>

                        <div>
                          <h2 className="text-xl font-bold text-slate-950">
                            {result.compressionApplied
                              ? "Your PDF is ready"
                              : "Your PDF is already highly optimized"}
                          </h2>

                          <p className="mt-1 text-sm leading-6 text-slate-600">
                            {result.compressionApplied
                              ? result.targetReached
                                ? "Great! We reached your target."
                                : "We reduced your file as much as possible while keeping the document usable."
                              : "We couldn't make this file significantly smaller without affecting its quality."}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Result Stats */}
                  <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-sm text-slate-500">Original size</p>
                      <p className="mt-2 text-2xl font-bold text-slate-950">
                        {formatBytes(result.originalSize)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-sm text-slate-500">New size</p>
                      <p className="mt-2 text-2xl font-bold text-slate-950">
                        {formatBytes(result.compressedSize)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-sm text-slate-500">Your target</p>
                      <p className="mt-2 text-2xl font-bold text-slate-950">
                        {result.targetReduction.toFixed(0)}%
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-sm text-slate-500">Size reduced by</p>
                      <p
                        className={`mt-2 text-2xl font-bold ${
                          result.actualReduction > 0
                            ? "text-emerald-600"
                            : "text-slate-950"
                        }`}
                      >
                        {Math.max(0, result.actualReduction).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {/* Saved */}
                  {result.compressionApplied && reductionSaved > 0 && (
                    <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-sm font-medium text-emerald-800">
                          You saved
                        </span>

                        <span className="text-lg font-bold text-emerald-700">
                          {formatBytes(reductionSaved)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Target Difference */}
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Compression result
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          Target: {result.targetReduction.toFixed(0)}% smaller
                          {" · "}
                          Actual: {Math.max(
                            0,
                            result.actualReduction
                          ).toFixed(1)}% smaller
                        </p>
                      </div>

                      <div
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                          result.targetReached
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {result.targetReached
                          ? "Target reached"
                          : `${result.targetDifference.toFixed(1)}% difference`}
                      </div>
                    </div>
                  </div>

                  {/* No Significant Reduction */}
                  {!result.compressionApplied && (
                    <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
                      <p className="text-sm leading-6 text-amber-900">
                        Your original PDF is available unchanged. This usually
                        happens when a PDF is already well optimized or when
                        further compression would significantly affect quality.
                      </p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    {result.compressionApplied ? (
                      <button
                        type="button"
                        onClick={downloadCompressedPDF}
                        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-4 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                      >
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M12 3v12" />
                          <path d="m7 10 5 5 5-5" />
                          <path d="M5 21h14" />
                        </svg>

                        Download compressed PDF
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const link = document.createElement("a");
                          link.href = URL.createObjectURL(file);
                          link.download = file.name;
                          document.body.appendChild(link);
                          link.click();
                          link.remove();
                        }}
                        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-sm font-semibold text-white transition hover:bg-slate-800"
                      >
                        Download original PDF
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={compressAnother}
                      className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-6 py-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Compress another PDF
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Error */}
          {error && (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
              <svg
                className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5" />
                <path d="M12 16h.01" />
              </svg>

              <div>
                <p className="text-sm font-semibold text-red-900">
                  Something went wrong
                </p>

                <p className="mt-1 text-sm leading-6 text-red-700">
                  {error}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Product Explanation */}
        <div className="mx-auto mt-8 max-w-3xl text-center">
          <p className="text-sm leading-6 text-slate-500">
            You choose the goal. We handle the technical work.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs font-medium text-slate-400">
            <span>Upload PDF</span>
            <span>→</span>
            <span>Choose goal</span>
            <span>→</span>
            <span>Compress</span>
            <span>→</span>
            <span>See honest results</span>
            <span>→</span>
            <span>Download</span>
          </div>
        </div>
      </div>
    </main>
  );
}