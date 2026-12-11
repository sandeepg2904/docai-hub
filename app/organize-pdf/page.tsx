
"use client";

import { DragEvent, useState } from "react";
import { PDFDocument } from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type PDFPage = {
  originalIndex: number;
  currentPosition: number;
};

export default function OrganizePDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PDFPage[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function resetMessages() {
    setError("");
    setSuccess("");
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const selectedFile = event.target.files?.[0];

    resetMessages();
    setPages([]);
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
      const pageCount = pdf.getPageCount();

      setFile(selectedFile);

      setPages(
        Array.from({ length: pageCount }, (_, index) => ({
          originalIndex: index,
          currentPosition: index + 1,
        })),
      );
    } catch {
      setError("Unable to read this PDF file.");
    }
  }

  function movePage(fromIndex: number, toIndex: number) {
    if (
      toIndex < 0 ||
      toIndex >= pages.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    setPages((previous) => {
      const updated = [...previous];
      const [movedPage] = updated.splice(fromIndex, 1);

      updated.splice(toIndex, 0, movedPage);

      return updated.map((page, index) => ({
        ...page,
        currentPosition: index + 1,
      }));
    });

    resetMessages();
  }

  function handleDragStart(index: number) {
    setDraggedIndex(index);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>,
    targetIndex: number,
  ) {
    event.preventDefault();

    if (draggedIndex === null) return;

    movePage(draggedIndex, targetIndex);
    setDraggedIndex(null);
  }

  function resetOrder() {
    setPages((previous) =>
      [...previous]
        .sort((a, b) => a.originalIndex - b.originalIndex)
        .map((page, index) => ({
          ...page,
          currentPosition: index + 1,
        })),
    );

    resetMessages();
  }

  async function downloadOrganizedPDF() {
    resetMessages();

    if (!file || pages.length === 0) {
      setError("Please upload a PDF first.");
      return;
    }

    setIsProcessing(true);

    try {
      const buffer = await file.arrayBuffer();
      const sourcePdf = await PDFDocument.load(buffer);
      const outputPdf = await PDFDocument.create();

      const orderedIndexes = pages.map((page) => page.originalIndex);

      const copiedPages = await outputPdf.copyPages(
        sourcePdf,
        orderedIndexes,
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
      link.download = `${originalName}-organized.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setSuccess("Your organized PDF has been created successfully.");
    } catch {
      setError("Unable to organize this PDF. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  }

  function resetTool() {
    setFile(null);
    setPages([]);
    setDraggedIndex(null);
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
            Organize PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-gray-600 dark:text-gray-300">
            Reorder your PDF pages with drag-and-drop or move buttons.
            Create a new organized PDF in seconds.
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
                Select a PDF file from your device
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
                    {pages.length} page(s)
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
                    Arrange your pages
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    Drag pages to change their order.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={resetOrder}
                  className="rounded-lg bg-gray-100 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                >
                  Reset Order
                </button>
              </div>

              <div className="space-y-3">
                {pages.map((page, index) => (
                  <div
                    key={page.originalIndex}
                    draggable
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={handleDragOver}
                    onDrop={(event) => handleDrop(event, index)}
                    className="flex cursor-grab items-center gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3 transition-colors hover:border-blue-400 hover:bg-blue-50 active:cursor-grabbing dark:border-gray-700 dark:bg-gray-800 dark:hover:border-blue-500 dark:hover:bg-blue-950/40"
                  >
                    <span className="text-xl text-gray-400">⠿</span>

                    <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-500 shadow-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300">
                      PDF
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-900 dark:text-white">
                        Page {page.currentPosition}
                      </p>

                      <p className="text-xs text-gray-500">
                        Original page {page.originalIndex + 1}
                      </p>
                    </div>

                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => movePage(index, index - 1)}
                        aria-label={`Move page ${index + 1} up`}
                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-bold text-gray-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-30 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                      >
                        ↑
                      </button>

                      <button
                        type="button"
                        disabled={index === pages.length - 1}
                        onClick={() => movePage(index, index + 1)}
                        aria-label={`Move page ${index + 1} down`}
                        className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-bold text-gray-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-30 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={downloadOrganizedPDF}
                disabled={isProcessing}
                className="mt-8 w-full rounded-xl bg-blue-600 px-6 py-4 text-sm font-bold text-white shadow-lg hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {isProcessing
                  ? "Creating PDF..."
                  : "Download Organized PDF"}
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