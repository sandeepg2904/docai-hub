
"use client";

import { useRef, useState } from "react";

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = [".xlsx", ".xls"];

export default function ExcelToPdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function validateFile(selected: File): boolean {
    setError("");
    setSuccess("");

    const extension = selected.name
      .toLowerCase()
      .slice(selected.name.lastIndexOf("."));

    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      setError("Please select an Excel .xls or .xlsx file.");
      return false;
    }

    if (selected.size === 0) {
      setError("The selected file is empty.");
      return false;
    }

    if (selected.size > MAX_FILE_SIZE) {
      setError("File size must not exceed 50 MB.");
      return false;
    }

    setFile(selected);
    return true;
  }

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const selected = event.target.files?.[0];

    if (selected) {
      validateFile(selected);
    }

    event.target.value = "";
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);

    const selected = event.dataTransfer.files?.[0];

    if (selected) {
      validateFile(selected);
    }
  }

  async function convertToPdf() {
    if (!file || converting) return;

    setConverting(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/excel-to-pdf", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let message = "Conversion failed. Please try again.";

        try {
          const result = await response.json();
          message = result?.error || message;
        } catch {
          // Use the default message if the response is not JSON.
        }

        throw new Error(message);
      }

      const pdfBlob = await response.blob();

      if (
        pdfBlob.size < 4 ||
        pdfBlob.type.includes("application/json")
      ) {
        throw new Error("The server did not return a valid PDF.");
      }

      const pdfUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");

      link.href = pdfUrl;
      link.download = file.name.replace(/\.[^.]+$/, "") + ".pdf";

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(pdfUrl);

      setSuccess("Your Excel file has been converted successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred."
      );
    } finally {
      setConverting(false);
    }
  }

  function removeFile() {
    setFile(null);
    setError("");
    setSuccess("");
  }

  function formatSize(bytes: number) {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-800 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-3xl">
            📊
          </div>

          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
            DocAI Hub
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Excel to PDF Converter
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Convert Excel spreadsheets into shareable PDF documents.
            Upload your workbook and download the converted PDF in seconds.
          </p>
        </div>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/60 sm:p-8">
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setDragging(false);
            }}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition sm:p-12 ${
              dragging
                ? "border-emerald-500 bg-emerald-50"
                : "border-slate-300 bg-slate-50"
            }`}
          >
            <div className="mb-4 text-4xl">📄</div>

            <h2 className="text-xl font-semibold text-slate-900">
              Upload your Excel file
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Drag and drop your workbook here, or select it from your computer.
            </p>

            <input
              ref={inputRef}
              type="file"
              accept=".xls,.xlsx"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={converting}
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Choose Excel File
            </button>

            <p className="mt-4 text-xs text-slate-500">
              Supported formats: XLS, XLSX · Maximum file size: 50 MB
            </p>
          </div>

          {file && (
            <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-xl">
                  📗
                </div>

                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {file.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {formatSize(file.size)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={removeFile}
                disabled={converting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Remove file
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
            >
              ✓ {success}
            </div>
          )}

          <button
            type="button"
            onClick={convertToPdf}
            disabled={!file || converting}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {converting ? (
              <>
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Converting Excel to PDF...
              </>
            ) : (
              <>Convert to PDF ↓</>
            )}
          </button>
        </section>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-2 text-2xl">⚡</div>
            <h3 className="font-semibold text-slate-900">
              Fast conversion
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Convert workbooks using the conversion service.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-2 text-2xl">📑</div>
            <h3 className="font-semibold text-slate-900">
              Multiple worksheets
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              The conversion service can include worksheets in the output PDF.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-2 text-2xl">🔒</div>
            <h3 className="font-semibold text-slate-900">
              Server-side conversion
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Your ConvertAPI secret stays on the server, not in browser code.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          Conversion is handled by ConvertAPI. Avoid uploading sensitive
          spreadsheets unless you are comfortable processing them through
          this service.
        </p>
      </div>
    </main>
  );
}