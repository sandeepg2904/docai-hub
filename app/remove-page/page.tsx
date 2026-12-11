
"use client";

import { ChangeEvent, useMemo, useState } from "react";
import { PDFDocument } from "pdf-lib";

type PDFPage = {
  id: number;
  pageNumber: number;
};

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function RemovePagesPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PDFPage[]>([]);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(
    new Set(),
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedCount = selectedPages.size;

  const remainingPages = useMemo(
    () => pages.length - selectedCount,
    [pages.length, selectedCount],
  );

  function resetMessages() {
    setError("");
    setSuccess("");
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0];

    resetMessages();
    setSelectedPages(new Set());
    setPages([]);
    setFile(null);

    if (!selectedFile) {
      return;
    }

    if (selectedFile.type !== "application/pdf") {
      setError("Please select a valid PDF file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be less than 50 MB.");
      return;
    }

    setFile(selectedFile);

    // Page count is loaded after the file is selected.
    loadPageCount(selectedFile);
  }

  async function loadPageCount(selectedFile: File) {
    try {
      const fileBuffer = await selectedFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(fileBuffer);
      const pageCount = pdfDoc.getPageCount();

      if (pageCount <= 1) {
        setError("This PDF contains only one page.");
      }

      setPages(
        Array.from({ length: pageCount }, (_, index) => ({
          id: index + 1,
          pageNumber: index + 1,
        })),
      );
    } catch {
      setFile(null);
      setPages([]);
      setError("Unable to read this PDF. Please try another file.");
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

  function selectAllPages() {
    resetMessages();

    if (pages.length <= 1) {
      setError("At least one page must remain in the PDF.");
      return;
    }

    const allPagesExceptLast = pages
      .slice(0, -1)
      .map((page) => page.pageNumber);

    setSelectedPages(new Set(allPagesExceptLast));
  }

  function clearSelection() {
    resetMessages();
    setSelectedPages(new Set());
  }

  async function removeSelectedPages() {
    resetMessages();

    if (!file) {
      setError("Please upload a PDF file first.");
      return;
    }

    if (selectedCount === 0) {
      setError("Please select at least one page to remove.");
      return;
    }

    if (remainingPages < 1) {
      setError("At least one page must remain in the PDF.");
      return;
    }

    setIsProcessing(true);

    try {
      const fileBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(fileBuffer);

      const pagesToRemove = Array.from(selectedPages).sort(
        (first, second) => second - first,
      );

      for (const pageNumber of pagesToRemove) {
        pdfDoc.removePage(pageNumber - 1);
      }

      const outputBytes = await pdfDoc.save();

      const outputBlob = new Blob([outputBytes as BlobPart], {
        type: "application/pdf",
      });

      const downloadUrl = URL.createObjectURL(outputBlob);
      const downloadLink = document.createElement("a");

      const originalName = file.name.replace(/\.pdf$/i, "");

      downloadLink.href = downloadUrl;
      downloadLink.download = `${originalName}-pages-removed.pdf`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();

      URL.revokeObjectURL(downloadUrl);

      setSuccess(
        `${selectedCount} page(s) removed successfully. Your download has started.`,
      );

      setPages((previous) =>
        previous
          .filter((page) => !selectedPages.has(page.pageNumber))
          .map((page, index) => ({
            ...page,
            id: index + 1,
            pageNumber: index + 1,
          })),
      );

      setSelectedPages(new Set());
    } catch {
      setError(
        "Something went wrong while removing pages. Please try another PDF.",
      );
    } finally {
      setIsProcessing(false);
    }
  }

  function resetTool() {
    setFile(null);
    setPages([]);
    setSelectedPages(new Set());
    resetMessages();
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-12 dark:from-gray-950 dark:via-gray-900 dark:to-blue-950">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10 text-center">
          <div className="mb-4 inline-flex rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            PDF ORGANIZER
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-5xl">
            Remove Pages from PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-gray-600 dark:text-gray-300">
            Select unwanted pages and remove them from your PDF in seconds.
            Your file is processed directly in your browser.
          </p>
        </div>

        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900 sm:p-8">
          {!file ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 px-6 py-16 text-center transition-colors hover:border-blue-500 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:hover:bg-blue-950">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-3xl text-white">
                ↑
              </div>

              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Upload your PDF
              </h2>

              <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                Click to browse or choose a PDF file
              </p>

              <span className="mt-5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white">
                Choose PDF
              </span>

              <p className="mt-4 text-xs text-gray-500">
                PDF only • Maximum file size: 50 MB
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
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-100 text-xl dark:bg-red-950">
                    PDF
                  </div>

                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900 dark:text-white">
                      {file.name}
                    </p>

                    <p className="text-sm text-gray-500">
                      {pages.length} page(s) •{" "}
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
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
                    Select pages to remove
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    {selectedCount} selected • {remainingPages} remaining
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={selectAllPages}
                    className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                  >
                    Select All
                  </button>

                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {pages.map((page) => {
                  const isSelected = selectedPages.has(page.pageNumber);

                  return (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => togglePage(page.pageNumber)}
                      aria-pressed={isSelected}
                      className={`relative flex min-h-36 flex-col items-center justify-center rounded-2xl border-2 p-4 transition-all ${
                        isSelected
                          ? "border-red-500 bg-red-50 shadow-md dark:bg-red-950/40"
                          : "border-gray-200 bg-gray-50 hover:border-blue-400 hover:bg-blue-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:border-blue-500 dark:hover:bg-blue-950/40"
                      }`}
                    >
                      <div
                        className={`mb-3 flex h-16 w-12 items-center justify-center rounded-md border text-xs font-bold shadow-sm ${
                          isSelected
                            ? "border-red-300 bg-red-100 text-red-700"
                            : "border-gray-300 bg-white text-gray-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
                        }`}
                      >
                        PAGE
                      </div>

                      <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                        Page {page.pageNumber}
                      </span>

                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                You must keep at least one page in the final PDF.
              </div>

              <button
                type="button"
                onClick={removeSelectedPages}
                disabled={isProcessing || selectedCount === 0}
                className="mt-6 w-full rounded-xl bg-blue-600 px-6 py-4 text-sm font-bold text-white shadow-lg transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {isProcessing
                  ? "Processing PDF..."
                  : `Remove ${selectedCount} Selected Page(s)`}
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

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Easy to use",
              description: "Select pages with one click.",
            },
            {
              title: "Browser processing",
              description: "Your PDF stays on your device.",
            },
            {
              title: "Fast download",
              description: "Save the updated PDF instantly.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm dark:border-gray-800 dark:bg-gray-900"
            >
              <h3 className="font-bold text-gray-900 dark:text-white">
                {item.title}
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}