"use client";

import {
  ChangeEvent,
  DragEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { PDFDocument } from "pdf-lib";

const MAX_FILE_SIZE = 100 * 1024 * 1024;

export default function SplitPDF() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] =
    useState<number | null>(null);
  const [pageRange, setPageRange] =
    useState("");
  const [isDragging, setIsDragging] =
    useState(false);
  const [isProcessing, setIsProcessing] =
    useState(false);
  const [error, setError] =
    useState("");
  const [success, setSuccess] =
    useState("");

  const inputRef =
    useRef<HTMLInputElement | null>(null);

  const selectedPages = useMemo(() => {
    if (!pageRange.trim() || !pageCount) {
      return [];
    }

    try {
      return parsePageRange(
        pageRange,
        pageCount
      );
    } catch {
      return [];
    }
  }, [pageRange, pageCount]);

  function formatBytes(bytes: number) {
    if (bytes === 0) {
      return "0 B";
    }

    const units = [
      "B",
      "KB",
      "MB",
      "GB",
    ];

    const index = Math.floor(
      Math.log(bytes) /
        Math.log(1024)
    );

    return `${(
      bytes /
      Math.pow(1024, index)
    ).toFixed(
      index === 0 ? 0 : 2
    )} ${units[index]}`;
  }

  function parsePageRange(
    value: string,
    totalPages: number
  ): number[] {
    const pages = new Set<number>();

    const parts = value
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length === 0) {
      throw new Error(
        "Please enter at least one page."
      );
    }

    for (const part of parts) {
      if (part.includes("-")) {
        const range = part
          .split("-")
          .map((value) =>
            value.trim()
          );

        if (range.length !== 2) {
          throw new Error(
            `Invalid page range: ${part}`
          );
        }

        const start =
          Number(range[0]);

        const end =
          Number(range[1]);

        if (
          !Number.isInteger(start) ||
          !Number.isInteger(end)
        ) {
          throw new Error(
            `Invalid page range: ${part}`
          );
        }

        if (
          start < 1 ||
          end < 1 ||
          start > totalPages ||
          end > totalPages
        ) {
          throw new Error(
            `Page range "${part}" is outside the available pages.`
          );
        }

        if (start > end) {
          throw new Error(
            `Invalid page range "${part}". Start page must be smaller than or equal to the end page.`
          );
        }

        for (
          let page = start;
          page <= end;
          page++
        ) {
          pages.add(page);
        }
      } else {
        const page =
          Number(part);

        if (
          !Number.isInteger(page)
        ) {
          throw new Error(
            `Invalid page number: ${part}`
          );
        }

        if (
          page < 1 ||
          page > totalPages
        ) {
          throw new Error(
            `Page ${page} does not exist. This PDF contains ${totalPages} pages.`
          );
        }

        pages.add(page);
      }
    }

    return Array.from(pages).sort(
      (a, b) => a - b
    );
  }

  async function inspectPDF(
    selectedFile: File
  ) {
    const buffer =
      await selectedFile.arrayBuffer();

    const pdf =
      await PDFDocument.load(
        buffer,
        {
          ignoreEncryption: false,
        }
      );

    return pdf.getPageCount();
  }

  async function addFile(
    selectedFile: File
  ) {
    setError("");
    setSuccess("");

    const isPDF =
      selectedFile.type ===
        "application/pdf" ||
      selectedFile.name
        .toLowerCase()
        .endsWith(".pdf");

    if (!isPDF) {
      setError(
        "Please select a PDF file."
      );
      return;
    }

    if (selectedFile.size === 0) {
      setError(
        "The selected PDF is empty."
      );
      return;
    }

    if (
      selectedFile.size >
      MAX_FILE_SIZE
    ) {
      setError(
        "The maximum supported PDF size is 100 MB."
      );
      return;
    }

    try {
      setIsProcessing(true);

      const pages =
        await inspectPDF(
          selectedFile
        );

      if (pages === 0) {
        throw new Error(
          "The PDF does not contain any pages."
        );
      }

      setFile(selectedFile);
      setPageCount(pages);

      // Select all pages by default.
      setPageRange(
        `1-${pages}`
      );

      setError("");
      setSuccess("");
    } catch (inspectionError) {
      console.error(
        "PDF inspection error:",
        inspectionError
      );

      setFile(null);
      setPageCount(null);
      setPageRange("");

      setError(
        inspectionError instanceof
          Error
          ? inspectionError.message
          : "Unable to read this PDF. It may be corrupted or password-protected."
      );
    } finally {
      setIsProcessing(false);
    }
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile =
      event.target.files?.[0];

    if (selectedFile) {
      void addFile(
        selectedFile
      );
    }

    event.target.value = "";
  }

  function handleDragOver(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    event.dataTransfer.dropEffect =
      "copy";

    setIsDragging(true);
  }

  function handleDragLeave(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragging(false);

    const droppedFiles =
      Array.from(
        event.dataTransfer.files
      );

    if (droppedFiles.length === 0) {
      return;
    }

    void addFile(
      droppedFiles[0]
    );
  }

  async function handleSplit() {
    setError("");
    setSuccess("");

    if (!file) {
      setError(
        "Please upload a PDF first."
      );
      return;
    }

    if (!pageCount) {
      setError(
        "Unable to determine the PDF page count."
      );
      return;
    }

    let pages: number[];

    try {
      pages = parsePageRange(
        pageRange,
        pageCount
      );
    } catch (parseError) {
      setError(
        parseError instanceof
          Error
          ? parseError.message
          : "Please enter a valid page range."
      );
      return;
    }

    if (pages.length === 0) {
      setError(
        "Please select at least one page."
      );
      return;
    }

    setIsProcessing(true);

    try {
      const sourceBytes =
        await file.arrayBuffer();

      const sourcePdf =
        await PDFDocument.load(
          sourceBytes,
          {
            ignoreEncryption: false,
          }
        );

      const outputPdf =
        await PDFDocument.create();

      const zeroBasedIndexes =
        pages.map(
          (page) => page - 1
        );

      const copiedPages =
        await outputPdf.copyPages(
          sourcePdf,
          zeroBasedIndexes
        );

      copiedPages.forEach(
        (page) => {
          outputPdf.addPage(page);
        }
      );

      const outputBytes =
        await outputPdf.save();

      const blob =
        new Blob(
          [
            outputBytes.buffer.slice(
              outputBytes.byteOffset,
              outputBytes.byteOffset + outputBytes.byteLength
            ) as ArrayBuffer,
          ],
          {
            type: "application/pdf",
          }
        );

      const url =
        window.URL.createObjectURL(
          blob
        );

      const link =
        document.createElement(
          "a"
        );

      link.href = url;
      link.download =
        "split.pdf";

      document.body.appendChild(
        link
      );

      link.click();
      link.remove();

      window.URL.revokeObjectURL(
        url
      );

      setSuccess(
        `${pages.length} ${
          pages.length === 1
            ? "page"
            : "pages"
        } extracted successfully. Your split PDF has been downloaded.`
      );
    } catch (splitError) {
      console.error(
        "Split PDF error:",
        splitError
      );

      setError(
        splitError instanceof
          Error
          ? splitError.message
          : "Unable to split this PDF."
      );
    } finally {
      setIsProcessing(false);
    }
  }

  function clearFile() {
    setFile(null);
    setPageCount(null);
    setPageRange("");
    setError("");
    setSuccess("");
  }

  function selectAllPages() {
    if (!pageCount) {
      return;
    }

    setPageRange(
      `1-${pageCount}`
    );

    setError("");
    setSuccess("");
  }

  function selectFirstPage() {
    if (!pageCount) {
      return;
    }

    setPageRange("1");
    setError("");
    setSuccess("");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            <span>PDF TOOL</span>
            <span>•</span>
            <span>FAST & SECURE</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Split PDF
          </h1>

          <p className="mt-3 max-w-2xl text-slate-400">
            Extract the pages you need
            from a PDF and download them
            as a new document.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
          >
            <span className="text-lg">
              ⚠️
            </span>

            <div>
              <p className="font-semibold">
                Unable to continue
              </p>

              <p className="mt-1">
                {error}
              </p>
            </div>
          </div>
        )}

        {/* Success */}
        {success && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"
          >
            <span className="text-lg">
              ✓
            </span>

            <div>
              <p className="font-semibold">
                Split complete
              </p>

              <p className="mt-1">
                {success}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">

          {/* Main */}
          <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">

            <div className="border-b border-slate-800 px-5 py-4 sm:px-6">
              <h2 className="font-semibold">
                Select your PDF
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Upload one PDF and choose
                the pages to extract.
              </p>
            </div>

            <div className="p-5 sm:p-6">

              {/* Upload */}
              {!file && (
                <div
                  onDragOver={
                    handleDragOver
                  }
                  onDragLeave={
                    handleDragLeave
                  }
                  onDrop={
                    handleDrop
                  }
                  onClick={() =>
                    inputRef.current?.click()
                  }
                  className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
                    isDragging
                      ? "border-blue-400 bg-blue-500/10"
                      : "border-slate-700 bg-slate-950 hover:border-blue-500 hover:bg-slate-900"
                  }`}
                >
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-3xl">
                    📄
                  </div>

                  <h3 className="text-lg font-semibold">
                    {isDragging
                      ? "Drop your PDF here"
                      : "Upload a PDF"}
                  </h3>

                  <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                    Drag and drop your PDF
                    here, or click to browse
                    your computer.
                  </p>

                  <div className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold transition hover:bg-blue-500">
                    Choose PDF
                  </div>

                  <p className="mt-4 text-xs text-slate-600">
                    Maximum file size: 100 MB
                  </p>

                  <input
                    ref={inputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={
                      handleFileChange
                    }
                    className="hidden"
                  />
                </div>
              )}

              {/* File information */}
              {file && (
                <>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                    <div className="flex items-center gap-4">

                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-2xl">
                        📄
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {file.name}
                        </p>

                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span>
                            {formatBytes(
                              file.size
                            )}
                          </span>

                          <span>
                            {pageCount}{" "}
                            {pageCount ===
                            1
                              ? "page"
                              : "pages"}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={
                          clearFile
                        }
                        disabled={
                          isProcessing
                        }
                        className="rounded-lg px-3 py-2 text-sm text-slate-500 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  {/* Page selection */}
                  <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950 p-5">

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="font-semibold">
                          Pages to extract
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          Enter page numbers or
                          ranges.
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={
                            selectFirstPage
                          }
                          disabled={
                            isProcessing
                          }
                          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-400 transition hover:border-slate-600 hover:text-white"
                        >
                          First page
                        </button>

                        <button
                          type="button"
                          onClick={
                            selectAllPages
                          }
                          disabled={
                            isProcessing
                          }
                          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-400 transition hover:border-slate-600 hover:text-white"
                        >
                          All pages
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={
                        pageRange
                      }
                      onChange={(event) => {
                        setPageRange(
                          event.target
                            .value
                        );
                        setError("");
                        setSuccess("");
                      }}
                      placeholder="Example: 1-3, 5, 7-9"
                      disabled={
                        isProcessing
                      }
                      className="mt-5 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50"
                    />

                    <div className="mt-4 rounded-xl bg-slate-900 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">
                          Selected pages
                        </span>

                        <span className="text-sm font-semibold text-blue-400">
                          {
                            selectedPages.length
                          }
                        </span>
                      </div>

                      {selectedPages.length >
                        0 && (
                        <p className="mt-2 break-words text-xs text-slate-500">
                          {selectedPages.join(
                            ", "
                          )}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 text-xs text-slate-600">
                      <p>
                        Examples:
                      </p>

                      <p className="mt-1">
                        <span className="text-slate-400">
                          1
                        </span>{" "}
                        — extract page 1
                      </p>

                      <p className="mt-1">
                        <span className="text-slate-400">
                          1-5
                        </span>{" "}
                        — extract pages 1
                        through 5
                      </p>

                      <p className="mt-1">
                        <span className="text-slate-400">
                          1,3,7
                        </span>{" "}
                        — extract selected
                        pages
                      </p>

                      <p className="mt-1">
                        <span className="text-slate-400">
                          1-3,7,10-12
                        </span>{" "}
                        — combine ranges
                      </p>
                    </div>
                  </div>

                  {/* Split button */}
                  <button
                    type="button"
                    onClick={
                      handleSplit
                    }
                    disabled={
                      isProcessing ||
                      !pageRange.trim()
                    }
                    className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold shadow-lg shadow-blue-900/20 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
                  >
                    {isProcessing ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Processing PDF...
                      </>
                    ) : (
                      <>
                        Extract Pages
                        {selectedPages.length >
                          0 && (
                          <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs">
                            {
                              selectedPages.length
                            }
                          </span>
                        )}
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Sidebar */}
          <aside className="space-y-5">

            {/* Summary */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="font-semibold">
                Split summary
              </h2>

              <div className="mt-5 space-y-4">

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    PDF
                  </span>

                  <span className="max-w-[160px] truncate text-sm font-medium">
                    {file
                      ? file.name
                      : "Not selected"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Total pages
                  </span>

                  <span className="font-semibold">
                    {pageCount ??
                      "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Selected
                  </span>

                  <span className="font-semibold text-blue-400">
                    {
                      selectedPages.length
                    }
                  </span>
                </div>

                <div className="h-px bg-slate-800" />

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Status
                  </span>

                  <span
                    className={`text-sm font-medium ${
                      file &&
                      selectedPages.length >
                        0
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }`}
                  >
                    {file &&
                    selectedPages.length >
                      0
                      ? "Ready"
                      : "Waiting"}
                  </span>
                </div>
              </div>
            </div>

            {/* Features */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="font-semibold">
                What you get
              </h2>

              <div className="mt-4 space-y-3 text-sm text-slate-400">
                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Select individual pages
                  </span>
                </div>

                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Extract page ranges
                  </span>
                </div>

                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Combine multiple ranges
                  </span>
                </div>

                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Process PDFs in your browser
                  </span>
                </div>
              </div>
            </div>

            {/* Privacy */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex gap-3">
                <span className="text-lg">
                  🔒
                </span>

                <div>
                  <h2 className="text-sm font-semibold">
                    Browser processing
                  </h2>

                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    The split operation is
                    performed locally in the
                    browser using pdf-lib.
                  </p>
                </div>
              </div>
            </div>

            {/* Limits */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="font-semibold">
                File limit
              </h2>

              <p className="mt-3 text-sm text-slate-500">
                Maximum PDF size
              </p>

              <p className="mt-1 text-lg font-semibold">
                100 MB
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}