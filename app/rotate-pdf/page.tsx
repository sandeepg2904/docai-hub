"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type Rotation = 0 | 90 | 180 | 270;

type PageRotation = {
  original: Rotation;
  current: Rotation;
};

export default function RotatePdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageRotations, setPageRotations] = useState<PageRotation[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const validateFile = (selectedFile: File) => {
    setError("");
    setSuccess("");

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please select a valid PDF file.");
      return false;
    }

    if (selectedFile.size === 0) {
      setError("The selected PDF file is empty.");
      return false;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("PDF file size must be 50 MB or smaller.");
      return false;
    }

    return true;
  };

  const loadPdf = async (selectedFile: File) => {
    if (!validateFile(selectedFile)) {
      return;
    }

    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);

      const count = pdfDoc.getPageCount();

      if (count === 0) {
        setError("The PDF does not contain any pages.");
        return;
      }

      setFile(selectedFile);
      setPageCount(count);

      setPageRotations(
        Array.from({ length: count }, () => ({
          original: 0 as Rotation,
          current: 0 as Rotation,
        }))
      );

      setError("");
      setSuccess("");
    } catch (err) {
      console.error("PDF loading error:", err);

      setFile(null);
      setPageCount(0);
      setPageRotations([]);

      setError(
        "Unable to read this PDF. It may be damaged, encrypted, or unsupported."
      );
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      void loadPdf(selectedFile);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      void loadPdf(droppedFile);
    }
  };

  const normalizeRotation = (value: number): Rotation => {
    const normalized = ((value % 360) + 360) % 360;

    if (normalized === 90) return 90;
    if (normalized === 180) return 180;
    if (normalized === 270) return 270;

    return 0;
  };

  const rotatePage = (pageIndex: number, amount: 90 | -90) => {
    setPageRotations((current) =>
      current.map((page, index) => {
        if (index !== pageIndex) {
          return page;
        }

        return {
          ...page,
          current: normalizeRotation(page.current + amount),
        };
      })
    );

    setSuccess("");
  };

  const setPageRotation = (
    pageIndex: number,
    rotation: Rotation
  ) => {
    setPageRotations((current) =>
      current.map((page, index) =>
        index === pageIndex
          ? {
              ...page,
              current: rotation,
            }
          : page
      )
    );

    setSuccess("");
  };

  const rotateAll = (amount: 90 | -90) => {
    setPageRotations((current) =>
      current.map((page) => ({
        ...page,
        current: normalizeRotation(page.current + amount),
      }))
    );

    setSuccess("");
  };

  const resetAll = () => {
    setPageRotations((current) =>
      current.map((page) => ({
        ...page,
        current: page.original,
      }))
    );

    setSuccess("");
  };

  const resetPage = (pageIndex: number) => {
    setPageRotations((current) =>
      current.map((page, index) =>
        index === pageIndex
          ? {
              ...page,
              current: page.original,
            }
          : page
      )
    );

    setSuccess("");
  };

  const hasChanges = pageRotations.some(
    (page) => page.current !== page.original
  );

  const changedPages = pageRotations.filter(
    (page) => page.current !== page.original
  ).length;

  const rotatePdf = async () => {
    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    if (!hasChanges) {
      setError("Please rotate at least one page before downloading.");
      return;
    }

    setIsProcessing(true);
    setError("");
    setSuccess("");

    try {
      const arrayBuffer = await file.arrayBuffer();

      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();

      pages.forEach((page, index) => {
        const rotation = pageRotations[index]?.current ?? 0;

        if (rotation !== 0) {
          page.setRotation(degrees(rotation));
        }
      });

      const pdfBytes = await pdfDoc.save();
      const pdfData = new Uint8Array(pdfBytes);

      const blob = new Blob([pdfData], {
        type: "application/pdf",
      });

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${file.name.replace(/\.pdf$/i, "")}-rotated.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        `${changedPages} ${
          changedPages === 1 ? "page" : "pages"
        } rotated successfully. Your PDF has been downloaded.`
      );
    } catch (err) {
      console.error("PDF rotation error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while rotating the PDF."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const removeFile = () => {
    setFile(null);
    setPageCount(0);
    setPageRotations([]);
    setError("");
    setSuccess("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getRotationLabel = (rotation: Rotation) => {
    switch (rotation) {
      case 90:
        return "90°";
      case 180:
        return "180°";
      case 270:
        return "270°";
      default:
        return "0°";
    }
  };

  useEffect(() => {
    return () => {
      // Nothing to clean up here currently.
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-10 text-slate-800 md:py-14">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <section className="mb-10 text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[28px] bg-white text-4xl shadow-[10px_10px_24px_rgba(163,177,198,0.45),-10px_-10px_24px_rgba(255,255,255,0.95)]">
            🔄
          </div>

          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            Rotate PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-7 text-slate-500">
            Rotate individual PDF pages or rotate your entire document.
            Everything is processed directly in your browser.
          </p>
        </section>

        {/* Main Card */}
        <section className="rounded-[32px] bg-white p-5 shadow-[14px_14px_35px_rgba(163,177,198,0.35),-14px_-14px_35px_rgba(255,255,255,0.95)] md:p-8">
          {!file ? (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => {
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer rounded-[28px] border-2 border-dashed p-10 text-center transition-all md:p-20 ${
                isDragging
                  ? "border-blue-500 bg-blue-50"
                  : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50"
              }`}
            >
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-white text-4xl shadow-[8px_8px_20px_rgba(163,177,198,0.35),-8px_-8px_20px_rgba(255,255,255,0.95)]">
                📄
              </div>

              <h2 className="text-2xl font-semibold">
                Drop your PDF here
              </h2>

              <p className="mt-3 text-slate-500">
                or click to browse from your computer
              </p>

              <div className="mt-6 inline-flex rounded-full bg-white px-5 py-2 text-sm font-medium text-slate-500 shadow-sm">
                PDF • Maximum 50 MB
              </div>

              <input
                ref={inputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          ) : (
            <div className="space-y-6">
              {/* File information */}
              <div className="flex flex-col gap-4 rounded-[24px] bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    📄
                  </div>

                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">
                      {file.name}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {formatSize(file.size)} • {pageCount}{" "}
                      {pageCount === 1 ? "page" : "pages"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeFile}
                  disabled={isProcessing}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Remove
                </button>
              </div>

              {/* Toolbar */}
              <div className="rounded-[24px] bg-slate-50 p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">
                      Rotation controls
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Rotate all pages or control each page individually.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => rotateAll(-90)}
                      disabled={isProcessing}
                      className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-[4px_4px_10px_rgba(163,177,198,0.3),-4px_-4px_10px_rgba(255,255,255,0.9)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      ↺ Rotate All
                    </button>

                    <button
                      type="button"
                      onClick={() => rotateAll(90)}
                      disabled={isProcessing}
                      className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-[4px_4px_10px_rgba(163,177,198,0.3),-4px_-4px_10px_rgba(255,255,255,0.9)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      ↻ Rotate All
                    </button>

                    <button
                      type="button"
                      onClick={resetAll}
                      disabled={isProcessing || !hasChanges}
                      className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-500 shadow-[4px_4px_10px_rgba(163,177,198,0.3),-4px_-4px_10px_rgba(255,255,255,0.9)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              {/* Page list */}
              <div>
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-bold">
                      PDF Pages
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      {changedPages > 0
                        ? `${changedPages} ${
                            changedPages === 1 ? "page" : "pages"
                          } modified`
                        : "No pages modified yet"}
                    </p>
                  </div>

                  <div className="rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-500">
                    {pageCount} {pageCount === 1 ? "page" : "pages"}
                  </div>
                </div>

                <div className="space-y-4">
                  {pageRotations.map((page, index) => (
                    <PageRotationCard
                      key={index}
                      pageNumber={index + 1}
                      rotation={page.current}
                      isChanged={page.current !== page.original}
                      disabled={isProcessing}
                      onRotateLeft={() => rotatePage(index, -90)}
                      onRotateRight={() => rotatePage(index, 90)}
                      onSetRotation={(rotation) =>
                        setPageRotation(index, rotation)
                      }
                      onReset={() => resetPage(index)}
                      getRotationLabel={getRotationLabel}
                    />
                  ))}
                </div>
              </div>

              {/* Download button */}
              <div className="border-t border-slate-200 pt-6">
                <button
                  type="button"
                  onClick={rotatePdf}
                  disabled={isProcessing || !hasChanges}
                  className="w-full rounded-2xl bg-slate-800 px-6 py-4 text-lg font-semibold text-white shadow-[8px_8px_18px_rgba(15,23,42,0.2),-5px_-5px_14px_rgba(255,255,255,0.8)] transition hover:-translate-y-0.5 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isProcessing ? (
                    <span className="flex items-center justify-center gap-3">
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Creating Rotated PDF...
                    </span>
                  ) : (
                    `Download Rotated PDF${
                      changedPages > 0
                        ? ` (${changedPages} ${
                            changedPages === 1 ? "page" : "pages"
                          })`
                        : ""
                    }`
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-600">
              {error}
            </div>
          )}

          {/* Success */}
          {success && (
            <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700">
              {success}
            </div>
          )}
        </section>

        {/* Feature cards */}
        <section className="mt-10 grid gap-5 md:grid-cols-3">
          <FeatureCard
            icon="↻"
            title="Rotate Any Page"
            description="Rotate individual pages independently without changing the rest of the document."
          />

          <FeatureCard
            icon="📑"
            title="Rotate Entire PDF"
            description="Apply a 90-degree clockwise or counter-clockwise rotation to every page."
          />

          <FeatureCard
            icon="🔒"
            title="Private Processing"
            description="PDF processing happens locally in your browser using pdf-lib."
          />
        </section>

        <p className="mt-8 text-center text-sm text-slate-400">
          Maximum PDF size: 50 MB
        </p>
      </div>
    </main>
  );
}

function PageRotationCard({
  pageNumber,
  rotation,
  isChanged,
  disabled,
  onRotateLeft,
  onRotateRight,
  onSetRotation,
  onReset,
  getRotationLabel,
}: {
  pageNumber: number;
  rotation: Rotation;
  isChanged: boolean;
  disabled: boolean;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onSetRotation: (rotation: Rotation) => void;
  onReset: () => void;
  getRotationLabel: (rotation: Rotation) => string;
}) {
  return (
    <div
      className={`rounded-[24px] p-4 transition md:p-5 ${
        isChanged
          ? "bg-blue-50 shadow-[inset_0_0_0_1px_rgba(59,130,246,0.15)]"
          : "bg-slate-50"
      }`}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        {/* Page info */}
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white font-bold text-slate-700 shadow-sm">
            {pageNumber}
          </div>

          <div>
            <p className="font-semibold text-slate-800">
              Page {pageNumber}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Rotation:{" "}
              <span className="font-semibold text-slate-700">
                {getRotationLabel(rotation)}
              </span>
            </p>
          </div>

          {isChanged && (
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-600">
              Modified
            </span>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRotateLeft}
            disabled={disabled}
            title="Rotate counter-clockwise"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ↺
          </button>

          <button
            type="button"
            onClick={onRotateRight}
            disabled={disabled}
            title="Rotate clockwise"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ↻
          </button>

          <select
            value={rotation}
            onChange={(event) =>
              onSetRotation(
                Number(event.target.value) as Rotation
              )
            }
            disabled={disabled}
            className="h-10 rounded-xl border-0 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm outline-none ring-0 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Rotation for page ${pageNumber}`}
          >
            <option value={0}>0°</option>
            <option value={90}>90°</option>
            <option value={180}>180°</option>
            <option value={270}>270°</option>
          </select>

          <button
            type="button"
            onClick={onReset}
            disabled={disabled || !isChanged}
            className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-500 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-[24px] bg-white p-6 shadow-[9px_9px_22px_rgba(163,177,198,0.28),-9px_-9px_22px_rgba(255,255,255,0.95)]">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-2xl shadow-inner">
        {icon}
      </div>

      <h3 className="text-lg font-semibold text-slate-800">
        {title}
      </h3>

      <p className="mt-2 text-sm leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}