
"use client";

import { ChangeEvent, useState } from "react";
import { PDFDocument } from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function ExtractPagesPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(
    new Set(),
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function resetMessages() {
    setError("");
    setSuccess("");
  }

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const selectedFile = event.target.files?.[0];

    resetMessages();
    setSelectedPages(new Set());
    setPageCount(0);
    setFile(null);

    if (!selectedFile) return;

    if (selectedFile.type !== "application/pdf") {
      setError("Please select a valid PDF file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be less than 50 MB.");
      return;
    }

    try {
      const buffer = await selectedFile.arrayBuffer();
      const pdf = await PDFDocument.load(buffer);

      setFile(selectedFile);
      setPageCount(pdf.getPageCount());
    } catch {
      setError("Unable to read this PDF file.");
    }
  }

  function togglePage(pageNumber: number) {
    resetMessages();

    setSelectedPages((previous) => {
      const updated = new Set(previous);

      if (updated.has(pageNumber)) {
        updated.delete(pageNumber);
      } else {
        updated.add(pageNumber);
      }

      return updated;
    });
  }

  function selectAll() {
    resetMessages();

    setSelectedPages(
      new Set(
        Array.from({ length: pageCount }, (_, index) => index + 1),
      ),
    );
  }

  function clearSelection() {
    resetMessages();
    setSelectedPages(new Set());
  }

  async function extractPages() {
    resetMessages();

    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    if (selectedPages.size === 0) {
      setError("Please select at least one page.");
      return;
    }

    setIsProcessing(true);

    try {
      const buffer = await file.arrayBuffer();
      const sourcePdf = await PDFDocument.load(buffer);
      const outputPdf = await PDFDocument.create();

      const pageNumbers = Array.from(selectedPages)
        .sort((a, b) => a - b)
        .map((page) => page - 1);

      const copiedPages = await outputPdf.copyPages(
        sourcePdf,
        pageNumbers,
      );

      copiedPages.forEach((page) => {
        outputPdf.addPage(page);
      });

      const outputBytes = await outputPdf.save();

      const blob = new Blob([outputBytes as BlobPart], {
        type: "application/pdf",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const originalName = file.name.replace(/\.pdf$/i, "");

      link.href = url;
      link.download = `${originalName}-extracted.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        `${selectedPages.size} page(s) extracted successfully. Download started.`,
      );
    } catch {
      setError("Unable to extract pages. Please try another PDF.");
    } finally {
      setIsProcessing(false);
    }
  }

  function resetTool() {
    setFile(null);
    setPageCount(0);
    setSelectedPages(new Set());
    resetMessages();
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-12 dark:from-gray-950 dark:via-gray-900 dark:to-blue-950">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10 text-center">
          <span className="inline-flex rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            ORGANIZE PDF
          </span>

          <h1 className="mt-5 text-4xl font-extrabold text-gray-900 dark:text-white sm:text-5xl">
            Extract Pages from PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-gray-600 dark:text-gray-300">
            Select the pages you need and create a separate PDF file.
            Processing happens directly in your browser.
          </p>
        </div>

        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900 sm:p-8">
          {!file ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 px-6 py-16 text-center hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-3xl text-white">
                ↑
              </div>

              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Upload your PDF
              </h2>

              <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                Choose a PDF file from your device
              </p>

              <span className="mt-5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white">
                Choose PDF
              </span>

              <p className="mt-4 text-xs text-gray-500">
                PDF only • Maximum size: 50 MB
              </p>

              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div>
              <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl bg-gray-50 p-4 dark:bg-gray-800 sm:flex-row sm:items-center">
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {file.name}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    {pageCount} page(s) available
                  </p>
                </div>

                <button
                  type="button"
                  onClick={resetTool}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-white dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                >
                  Change File
                </button>
              </div>

              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                    Select pages to extract
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    {selectedPages.size} page(s) selected
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                  >
                    Select All
                  </button>

                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {Array.from(
                  { length: pageCount },
                  (_, index) => index + 1,
                ).map((pageNumber) => {
                  const selected = selectedPages.has(pageNumber);

                  return (
                    <button
                      key={pageNumber}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePage(pageNumber)}
                      className={`relative flex min-h-36 flex-col items-center justify-center rounded-2xl border-2 p-4 transition-all ${
                        selected
                          ? "border-blue-500 bg-blue-50 shadow-md dark:bg-blue-950/40"
                          : "border-gray-200 bg-gray-50 hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800"
                      }`}
                    >
                      <div
                        className={`mb-3 flex h-16 w-12 items-center justify-center rounded-md border text-xs font-bold shadow-sm ${
                          selected
                            ? "border-blue-300 bg-blue-100 text-blue-700"
                            : "border-gray-300 bg-white text-gray-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
                        }`}
                      >
                        PAGE
                      </div>

                      <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                        Page {pageNumber}
                      </span>

                      {selected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={extractPages}
                disabled={isProcessing || selectedPages.size === 0}
                className="mt-8 w-full rounded-xl bg-blue-600 px-6 py-4 text-sm font-bold text-white shadow-lg hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {isProcessing
                  ? "Creating PDF..."
                  : `Extract ${selectedPages.size} Selected Page(s)`}
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300"
            >
              {success}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}