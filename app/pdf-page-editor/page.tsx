"use client";

import { ChangeEvent, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";

type PageItem = {
  id: number;
  originalPage: number;
  width: number;
  height: number;
  deleted: boolean;
};

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function PdfPageEditorPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selectedPage, setSelectedPage] = useState<number | null>(null);
  const [swapPage, setSwapPage] = useState<number | null>(null);

  const [cropLeft, setCropLeft] = useState("0");
  const [cropTop, setCropTop] = useState("0");
  const [cropRight, setCropRight] = useState("0");
  const [cropBottom, setCropBottom] = useState("0");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadPdf = async (selectedFile: File) => {
    setError("");
    setMessage("");

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please select a PDF file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("Maximum file size is 50 MB.");
      return;
    }

    try {
      setLoading(true);

      const bytes = await selectedFile.arrayBuffer();
      const pdf = await PDFDocument.load(bytes);

      const loadedPages: PageItem[] = pdf.getPages().map((page, index) => {
        const size = page.getSize();

        return {
          id: index,
          originalPage: index + 1,
          width: size.width,
          height: size.height,
          deleted: false,
        };
      });

      setFile(selectedFile);
      setPages(loadedPages);
      setSelectedPage(null);
      setSwapPage(null);
      setMessage(`${loadedPages.length} pages loaded.`);
    } catch (err) {
      console.error(err);
      setError("Unable to read this PDF.");
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];

    if (selected) {
      loadPdf(selected);
    }

    e.target.value = "";
  };

  const deletePage = (id: number) => {
    const activePages = pages.filter((page) => !page.deleted);

    if (activePages.length <= 1) {
      setError("A PDF must contain at least one page.");
      return;
    }

    setPages((current) =>
      current.map((page) =>
        page.id === id
          ? { ...page, deleted: true }
          : page
      )
    );

    if (selectedPage === id) {
      setSelectedPage(null);
    }

    if (swapPage === id) {
      setSwapPage(null);
    }

    setError("");
    setMessage("Page marked for deletion.");
  };

  const restorePage = (id: number) => {
    setPages((current) =>
      current.map((page) =>
        page.id === id
          ? { ...page, deleted: false }
          : page
      )
    );

    setError("");
    setMessage("Page restored.");
  };

  const performSwap = () => {
    if (selectedPage === null || swapPage === null) {
      setError("Select two pages to swap.");
      return;
    }

    if (selectedPage === swapPage) {
      setError("Select two different pages.");
      return;
    }

    setPages((current) => {
      const firstIndex = current.findIndex(
        (page) => page.id === selectedPage
      );

      const secondIndex = current.findIndex(
        (page) => page.id === swapPage
      );

      if (firstIndex === -1 || secondIndex === -1) {
        return current;
      }

      const updated = [...current];

      [updated[firstIndex], updated[secondIndex]] = [
        updated[secondIndex],
        updated[firstIndex],
      ];

      return updated;
    });

    setSelectedPage(null);
    setSwapPage(null);
    setError("");
    setMessage("Pages swapped successfully.");
  };

  const applyCrop = () => {
    if (selectedPage === null) {
      setError("Select a page first.");
      return;
    }

    const page = pages.find((item) => item.id === selectedPage);

    if (!page) {
      return;
    }

    const left = Number(cropLeft);
    const top = Number(cropTop);
    const right = Number(cropRight);
    const bottom = Number(cropBottom);

    if (
      !Number.isFinite(left) ||
      !Number.isFinite(top) ||
      !Number.isFinite(right) ||
      !Number.isFinite(bottom)
    ) {
      setError("Crop values must be valid numbers.");
      return;
    }

    if (
      left < 0 ||
      top < 0 ||
      right < 0 ||
      bottom < 0
    ) {
      setError("Crop values cannot be negative.");
      return;
    }

    if (
      left + right >= page.width ||
      top + bottom >= page.height
    ) {
      setError("Crop values are too large for this page.");
      return;
    }

    setPages((current) =>
      current.map((item) =>
        item.id === selectedPage
          ? {
              ...item,
              width: item.width - left - right,
              height: item.height - top - bottom,
            }
          : item
      )
    );

    setError("");
    setMessage("Crop settings applied to the selected page.");
  };

  const resetCrop = () => {
    setCropLeft("0");
    setCropTop("0");
    setCropRight("0");
    setCropBottom("0");

    setMessage("Crop values reset.");
  };

  const exportPdf = async () => {
    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    const remainingPages = pages.filter(
      (page) => !page.deleted
    );

    if (remainingPages.length === 0) {
      setError("At least one page must remain.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setMessage("Creating edited PDF...");

      const sourceBytes = await file.arrayBuffer();
      const sourcePdf = await PDFDocument.load(sourceBytes);

      const outputPdf = await PDFDocument.create();

      /*
       * Copy pages in the current order.
       * Deleted pages are skipped.
       */
      for (const pageInfo of remainingPages) {
        const [copiedPage] = await outputPdf.copyPages(
          sourcePdf,
          [pageInfo.originalPage - 1]
        );

        /*
         * Apply crop using the selected page's
         * current dimensions.
         */
        const originalPage = sourcePdf.getPage(
          pageInfo.originalPage - 1
        );

        const originalSize = originalPage.getSize();

        const cropChanged =
          Math.abs(pageInfo.width - originalSize.width) > 0.01 ||
          Math.abs(pageInfo.height - originalSize.height) > 0.01;

        if (cropChanged) {
          const cropX = Math.max(
            0,
            (originalSize.width - pageInfo.width) / 2
          );

          const cropY = Math.max(
            0,
            (originalSize.height - pageInfo.height) / 2
          );

          copiedPage.setMediaBox(
            cropX,
            cropY,
            pageInfo.width,
            pageInfo.height
          );

          copiedPage.setCropBox(
            cropX,
            cropY,
            pageInfo.width,
            pageInfo.height
          );
        }

        outputPdf.addPage(copiedPage);
      }

      const outputBytes = await outputPdf.save();

      const outputBuffer = new ArrayBuffer(
        outputBytes.byteLength
      );

      new Uint8Array(outputBuffer).set(outputBytes);

      const blob = new Blob([outputBuffer], {
        type: "application/pdf",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const baseName = file.name.replace(
        /\.pdf$/i,
        ""
      );

      link.href = url;
      link.download = `${baseName}-edited.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setMessage(
        `PDF created successfully with ${remainingPages.length} pages.`
      );
    } catch (err) {
      console.error("PDF editor error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to create the edited PDF."
      );
    } finally {
      setLoading(false);
    }
  };

  const activePages = pages.filter(
    (page) => !page.deleted
  );

  return (
    <main className="min-h-screen bg-[#eef1f5] px-4 py-10 text-slate-800">
      <div className="mx-auto max-w-6xl">

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-[28px] bg-[#eef1f5] text-4xl shadow-[8px_8px_18px_#cbd0d8,-8px_-8px_18px_#ffffff]">
            🛠️
          </div>

          <h1 className="text-4xl font-bold">
            PDF Page Editor
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-slate-500">
            Crop, delete, and swap PDF pages in one simple tool.
          </p>
        </div>

        {/* Upload */}
        {!file && (
          <div
            onClick={() => inputRef.current?.click()}
            className="cursor-pointer rounded-[30px] border-2 border-dashed border-slate-300 bg-[#eef1f5] p-16 text-center shadow-[10px_10px_24px_#cbd0d8,-10px_-10px_24px_#ffffff] transition hover:border-indigo-400"
          >
            <div className="text-5xl">📄</div>

            <h2 className="mt-5 text-2xl font-bold">
              Upload your PDF
            </h2>

            <p className="mt-2 text-slate-500">
              Click here to select a PDF file
            </p>

            <p className="mt-4 text-xs text-slate-400">
              Maximum 50 MB
            </p>

            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handleFile}
            />
          </div>
        )}

        {file && (
          <>
            {/* Toolbar */}
            <div className="mb-6 rounded-[28px] bg-[#eef1f5] p-5 shadow-[8px_8px_20px_#cbd0d8,-8px_-8px_20px_#ffffff]">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

                <div>
                  <p className="font-bold">
                    {file.name}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {activePages.length} active page
                    {activePages.length !== 1 ? "s" : ""}
                    {" • "}
                    {pages.length} total
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="rounded-xl px-4 py-3 text-sm font-semibold shadow-[5px_5px_10px_#cbd0d8,-5px_-5px_10px_#ffffff]"
                  >
                    Replace PDF
                  </button>

                  <button
                    type="button"
                    onClick={exportPdf}
                    disabled={loading}
                    className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-[5px_5px_10px_#cbd0d8,-5px_-5px_10px_#ffffff] disabled:opacity-50"
                  >
                    {loading
                      ? "Creating..."
                      : "⬇ Export PDF"}
                  </button>
                </div>
              </div>

              <input
                ref={inputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleFile}
              />
            </div>

            {/* Editor */}
            <div className="grid gap-6 lg:grid-cols-[1fr_330px]">

              {/* Pages */}
              <div className="rounded-[28px] bg-[#eef1f5] p-5 shadow-[8px_8px_20px_#cbd0d8,-8px_-8px_20px_#ffffff]">

                <h2 className="mb-5 text-xl font-bold">
                  Pages
                </h2>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                  {pages.map((page, index) => {
                    const selected =
                      selectedPage === page.id;

                    const swapSelected =
                      swapPage === page.id;

                    return (
                      <div
                        key={page.id}
                        className={`relative rounded-2xl p-3 transition ${
                          page.deleted
                            ? "opacity-40"
                            : selected
                            ? "ring-2 ring-indigo-500"
                            : ""
                        } bg-[#eef1f5] shadow-[6px_6px_13px_#cbd0d8,-6px_-6px_13px_#ffffff]`}
                      >
                        {/* Page number */}
                        <div className="mb-2 flex items-center justify-between">
                          <span className="rounded-lg bg-slate-200 px-2 py-1 text-xs font-bold">
                            Page {index + 1}
                          </span>

                          {page.deleted && (
                            <span className="text-xs font-bold text-red-500">
                              Deleted
                            </span>
                          )}
                        </div>

                        {/* Thumbnail representation */}
                        <button
                          type="button"
                          disabled={page.deleted}
                          onClick={() => {
                            setSelectedPage(page.id);
                            setError("");
                          }}
                          className="flex aspect-[3/4] w-full items-center justify-center rounded-xl bg-white shadow-inner disabled:cursor-not-allowed"
                        >
                          <div className="text-center">
                            <div className="text-4xl">
                              📄
                            </div>

                            <div className="mt-2 text-xs text-slate-400">
                              {Math.round(page.width)} ×{" "}
                              {Math.round(page.height)}
                            </div>
                          </div>
                        </button>

                        {/* Actions */}
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          {!page.deleted ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPage(page.id);
                                  setSwapPage(
                                    swapPage === page.id
                                      ? null
                                      : page.id
                                  );
                                  setError("");
                                }}
                                className={`rounded-lg px-2 py-2 text-xs font-bold ${
                                  swapSelected
                                    ? "bg-indigo-600 text-white"
                                    : "bg-[#eef1f5] shadow-[3px_3px_7px_#cbd0d8,-3px_-3px_7px_#ffffff]"
                                }`}
                              >
                                {swapSelected
                                  ? "Swap ✓"
                                  : "Select"}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  deletePage(page.id)
                                }
                                className="rounded-lg bg-[#eef1f5] px-2 py-2 text-xs font-bold text-red-500 shadow-[3px_3px_7px_#cbd0d8,-3px_-3px_7px_#ffffff]"
                              >
                                Delete
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                restorePage(page.id)
                              }
                              className="col-span-2 rounded-lg px-2 py-2 text-xs font-bold text-emerald-600 shadow-[3px_3px_7px_#cbd0d8,-3px_-3px_7px_#ffffff]"
                            >
                              Restore
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Controls */}
              <aside className="space-y-5">

                {/* Selected Page */}
                <div className="rounded-[26px] bg-[#eef1f5] p-5 shadow-[7px_7px_16px_#cbd0d8,-7px_-7px_16px_#ffffff]">
                  <h2 className="text-lg font-bold">
                    Selected Page
                  </h2>

                  {selectedPage === null ? (
                    <p className="mt-3 text-sm text-slate-500">
                      Select a page to edit it.
                    </p>
                  ) : (
                    <p className="mt-3 text-sm text-indigo-600">
                      Page{" "}
                      {pages.find(
                        (page) =>
                          page.id === selectedPage
                      )?.originalPage}
                      {" selected"}
                    </p>
                  )}
                </div>

                {/* Swap */}
                <div className="rounded-[26px] bg-[#eef1f5] p-5 shadow-[7px_7px_16px_#cbd0d8,-7px_-7px_16px_#ffffff]">
                  <h2 className="text-lg font-bold">
                    🔄 Swap Pages
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    Select two pages, then swap them.
                  </p>

                  <button
                    type="button"
                    onClick={performSwap}
                    disabled={
                      selectedPage === null ||
                      swapPage === null
                    }
                    className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
                  >
                    Swap Selected Pages
                  </button>
                </div>

                {/* Crop */}
                <div className="rounded-[26px] bg-[#eef1f5] p-5 shadow-[7px_7px_16px_#cbd0d8,-7px_-7px_16px_#ffffff]">
                  <h2 className="text-lg font-bold">
                    ✂️ Crop Page
                  </h2>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Enter how much space to remove from each
                    side. Values use PDF points.
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <CropInput
                      label="Left"
                      value={cropLeft}
                      onChange={setCropLeft}
                    />

                    <CropInput
                      label="Top"
                      value={cropTop}
                      onChange={setCropTop}
                    />

                    <CropInput
                      label="Right"
                      value={cropRight}
                      onChange={setCropRight}
                    />

                    <CropInput
                      label="Bottom"
                      value={cropBottom}
                      onChange={setCropBottom}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={applyCrop}
                    disabled={selectedPage === null}
                    className="mt-4 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
                  >
                    Apply Crop
                  </button>

                  <button
                    type="button"
                    onClick={resetCrop}
                    className="mt-3 w-full rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 shadow-[4px_4px_8px_#cbd0d8,-4px_-4px_8px_#ffffff]"
                  >
                    Reset Crop Values
                  </button>
                </div>

                {/* Delete */}
                <div className="rounded-[26px] bg-[#eef1f5] p-5 shadow-[7px_7px_16px_#cbd0d8,-7px_-7px_16px_#ffffff]">
                  <h2 className="text-lg font-bold">
                    🗑️ Delete Page
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    Select a page and use Delete. You can restore
                    it before exporting.
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}

        {/* Status */}
        {message && (
          <div className="mt-6 rounded-2xl bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-2xl bg-red-50 px-5 py-4 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-slate-400">
          PDF Page Editor • Crop • Delete • Swap
        </p>
      </div>
    </main>
  );
}

function CropInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-500">
        {label}
      </span>

      <input
        type="number"
        min="0"
        step="1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border-0 bg-[#eef1f5] px-3 py-2 text-sm outline-none shadow-[inset_3px_3px_7px_#d1d5db,inset_-3px_-3px_7px_#ffffff]"
      />
    </label>
  );
}