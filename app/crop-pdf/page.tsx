"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type CropMargins = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export default function CropPdfPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selectedPage, setSelectedPage] = useState(1);
  const [applyAll, setApplyAll] = useState(true);

  const [margins, setMargins] = useState<CropMargins>({
    top: 40,
    right: 40,
    bottom: 40,
    left: 40,
  });

  const [dragActive, setDragActive] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const resetMessages = () => {
    setError("");
    setSuccess("");
  };

  const loadPdf = async (selectedFile: File) => {
    resetMessages();

    if (selectedFile.type !== "application/pdf") {
      setError("Please select a valid PDF file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be 50 MB or smaller.");
      return;
    }

    try {
      const bytes = await selectedFile.arrayBuffer();
      const pdf = await PDFDocument.load(bytes);

      setFile(selectedFile);
      setPageCount(pdf.getPageCount());
      setSelectedPage(1);
      setApplyAll(true);
    } catch {
      setError("Unable to read this PDF. The file may be damaged or protected.");
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      loadPdf(selectedFile);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      loadPdf(droppedFile);
    }
  };

  const removeFile = () => {
    setFile(null);
    setPageCount(0);
    setSelectedPage(1);
    resetMessages();

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const updateMargin = (
    key: keyof CropMargins,
    value: string,
  ) => {
    const number = Math.max(0, Math.min(1000, Number(value) || 0));

    setMargins((previous) => ({
      ...previous,
      [key]: number,
    }));
  };

  const cropPdf = async () => {
    resetMessages();

    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    try {
      setProcessing(true);

      const bytes = await file.arrayBuffer();
      const pdf = await PDFDocument.load(bytes);

      const pages = pdf.getPages();

      const pagesToCrop = applyAll
        ? pages
        : [pages[selectedPage - 1]];

      for (const page of pagesToCrop) {
        if (!page) continue;

        const { width, height } = page.getSize();

        const left = Math.min(margins.left, width - 1);
        const right = Math.min(margins.right, width - left - 1);
        const top = Math.min(margins.top, height - 1);
        const bottom = Math.min(
          margins.bottom,
          height - top - 1,
        );

        const newWidth = width - left - right;
        const newHeight = height - top - bottom;

        if (newWidth <= 1 || newHeight <= 1) {
          throw new Error(
            "Crop margins are too large for the selected page.",
          );
        }

        page.setMediaBox(left, bottom, newWidth, newHeight);
        page.setCropBox(left, bottom, newWidth, newHeight);
      }

      const outputBytes = await pdf.save();
      const pdfBuffer = new Uint8Array(outputBytes).buffer;

      const blob = new Blob([pdfBuffer], {
        type: "application/pdf",
      });

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${file.name.replace(
        /\.pdf$/i,
        "",
      )}-cropped.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        applyAll
          ? `Crop applied to all ${pageCount} pages successfully.`
          : `Crop applied to page ${selectedPage} successfully.`,
      );
    } catch (err) {
      console.error(err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to crop the PDF.",
      );
    } finally {
      setProcessing(false);
    }
  };

  useEffect(() => {
    return () => {
      // Reserved for future preview cleanup.
    };
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <section className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-3xl shadow-[8px_8px_20px_rgba(148,163,184,0.25),-8px_-8px_20px_rgba(255,255,255,0.9)]">
            ✂️
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Crop PDF
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600 sm:text-lg">
            Remove unwanted margins from your PDF pages quickly and
            easily.
          </p>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* Main */}
          <section className="rounded-[32px] bg-white p-5 shadow-[12px_12px_30px_rgba(148,163,184,0.22),-10px_-10px_25px_rgba(255,255,255,0.95)] sm:p-8">
            {!file ? (
              <div
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`cursor-pointer rounded-3xl border-2 border-dashed p-10 text-center transition sm:p-16 ${
                  dragActive
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50"
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleInputChange}
                  className="hidden"
                />

                <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-4xl shadow-[6px_6px_15px_rgba(148,163,184,0.2),-6px_-6px_15px_rgba(255,255,255,0.9)]">
                  📄
                </div>

                <h2 className="text-xl font-bold">
                  Drop your PDF here
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  or click to browse from your computer
                </p>

                <div className="mt-5 inline-flex rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-500 shadow-sm">
                  PDF • Maximum 50 MB
                </div>
              </div>
            ) : (
              <>
                {/* File */}
                <div className="flex flex-col gap-4 rounded-3xl bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                      📄
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-bold">
                        {file.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                        {" • "}
                        {pageCount}{" "}
                        {pageCount === 1 ? "page" : "pages"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={removeFile}
                    className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-red-500 shadow-sm hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>

                {/* Page selection */}
                <div className="mt-7">
                  <label className="mb-3 block text-sm font-bold">
                    Pages to Crop
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setApplyAll(true)}
                      className={`rounded-2xl p-4 text-left transition ${
                        applyAll
                          ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      <div className="font-bold">
                        All Pages
                      </div>

                      <div
                        className={`mt-1 text-xs ${
                          applyAll
                            ? "text-blue-100"
                            : "text-slate-500"
                        }`}
                      >
                        Apply the same crop to every page
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setApplyAll(false)}
                      className={`rounded-2xl p-4 text-left transition ${
                        !applyAll
                          ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      <div className="font-bold">
                        Single Page
                      </div>

                      <div
                        className={`mt-1 text-xs ${
                          !applyAll
                            ? "text-blue-100"
                            : "text-slate-500"
                        }`}
                      >
                        Crop only one selected page
                      </div>
                    </button>
                  </div>
                </div>

                {!applyAll && pageCount > 0 && (
                  <div className="mt-5">
                    <label className="mb-2 block text-sm font-bold">
                      Select Page
                    </label>

                    <select
                      value={selectedPage}
                      onChange={(event) =>
                        setSelectedPage(Number(event.target.value))
                      }
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
                    >
                      {Array.from(
                        { length: pageCount },
                        (_, index) => index + 1,
                      ).map((page) => (
                        <option key={page} value={page}>
                          Page {page}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Crop controls */}
                <div className="mt-8">
                  <div className="mb-4">
                    <h2 className="text-lg font-extrabold">
                      Crop Margins
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Values are measured in PDF points.
                      72 points = approximately 1 inch.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <MarginInput
                      label="Top"
                      value={margins.top}
                      onChange={(value) =>
                        updateMargin("top", value)
                      }
                    />

                    <MarginInput
                      label="Right"
                      value={margins.right}
                      onChange={(value) =>
                        updateMargin("right", value)
                      }
                    />

                    <MarginInput
                      label="Bottom"
                      value={margins.bottom}
                      onChange={(value) =>
                        updateMargin("bottom", value)
                      }
                    />

                    <MarginInput
                      label="Left"
                      value={margins.left}
                      onChange={(value) =>
                        updateMargin("left", value)
                      }
                    />
                  </div>
                </div>

                {/* Quick presets */}
                <div className="mt-7">
                  <label className="mb-3 block text-sm font-bold">
                    Quick Presets
                  </label>

                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "Small", value: 20 },
                      { label: "Medium", value: 40 },
                      { label: "Large", value: 72 },
                      { label: "Reset", value: 0 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setMargins({
                            top: preset.value,
                            right: preset.value,
                            bottom: preset.value,
                            left: preset.value,
                          })
                        }
                        className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-200"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Visual preview */}
                <div className="mt-8">
                  <p className="mb-3 text-sm font-bold">
                    Crop Preview
                  </p>

                  <div className="flex min-h-[320px] items-center justify-center rounded-3xl bg-slate-100 p-8">
                    <div className="relative aspect-[1/1.414] w-full max-w-[270px] overflow-hidden rounded-md bg-white shadow-xl">
                      {/* Original page */}
                      <div className="absolute inset-0 border border-slate-200" />

                      {/* Crop area */}
                      <div
                        className="absolute border-2 border-dashed border-blue-500 bg-blue-500/5"
                        style={{
                          top: `${Math.min(margins.top / 3, 35)}%`,
                          right: `${Math.min(margins.right / 3, 35)}%`,
                          bottom: `${Math.min(
                            margins.bottom / 3,
                            35,
                          )}%`,
                          left: `${Math.min(
                            margins.left / 3,
                            35,
                          )}%`,
                        }}
                      />

                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                        <div className="text-2xl">✂️</div>

                        <p className="mt-2 text-xs font-bold text-slate-400">
                          CROP AREA
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action */}
                <button
                  type="button"
                  onClick={cropPdf}
                  disabled={processing}
                  className="mt-8 w-full rounded-2xl bg-blue-600 px-6 py-4 text-base font-bold text-white shadow-[0_12px_25px_rgba(37,99,235,0.25)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {processing
                    ? "Cropping PDF..."
                    : "Crop PDF & Download"}
                </button>
              </>
            )}

            {/* Messages */}
            {error && (
              <div className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                {error}
              </div>
            )}

            {success && (
              <div className="mt-5 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
                {success}
              </div>
            )}
          </section>

          {/* Information */}
          <aside className="h-fit rounded-[32px] bg-white p-6 shadow-[12px_12px_30px_rgba(148,163,184,0.18),-10px_-10px_25px_rgba(255,255,255,0.95)]">
            <h2 className="text-xl font-extrabold">
              Crop PDF
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Remove unwanted white space and margins from your PDF
              pages.
            </p>

            <div className="mt-6 space-y-4">
              <InfoCard
                icon="✂️"
                title="Precise Cropping"
                text="Control each side of the page independently."
              />

              <InfoCard
                icon="📄"
                title="All or One Page"
                text="Apply the same crop to the complete document or a single page."
              />

              <InfoCard
                icon="⚡"
                title="Fast Processing"
                text="PDF processing happens directly in your browser."
              />

              <InfoCard
                icon="🔒"
                title="Private"
                text="Your PDF does not need to be uploaded to a server."
              />
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

function MarginInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
      </label>

      <div className="relative">
        <input
          type="number"
          min="0"
          max="1000"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 pr-16 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
        />

        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
          pt
        </span>
      </div>
    </div>
  );
}

function InfoCard({
  icon,
  title,
  text,
}: {
  icon: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="font-bold">
        {icon} {title}
      </p>

      <p className="mt-1 text-xs leading-5 text-slate-500">
        {text}
      </p>
    </div>
  );
}