"use client";

import {
  ChangeEvent,
  DragEvent,
  useRef,
  useState,
} from "react";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type Position =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export default function PdfPageNumbersPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [position, setPosition] =
    useState<Position>("bottom-center");
  const [startNumber, setStartNumber] = useState(1);
  const [fontSize, setFontSize] = useState(12);
  const [margin, setMargin] = useState(30);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const validateFile = (selectedFile: File) => {
    setError("");
    setSuccess("");

    const isPdf =
      selectedFile.type === "application/pdf" ||
      selectedFile.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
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

  const selectFile = (selectedFile: File) => {
    if (!validateFile(selectedFile)) {
      return;
    }

    setFile(selectedFile);
    setError("");
    setSuccess("");
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      selectFile(selectedFile);
    }
  };

  const handleDrop = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    setIsDragging(false);

    const droppedFile =
      event.dataTransfer.files?.[0];

    if (droppedFile) {
      selectFile(droppedFile);
    }
  };

  const addPageNumbers = async () => {
    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    if (startNumber < 1) {
      setError("Starting page number must be at least 1.");
      return;
    }

    setIsProcessing(true);
    setError("");
    setSuccess("");

    try {
      const fileBytes = await file.arrayBuffer();

      const pdfDoc =
        await PDFDocument.load(fileBytes);

      const pages = pdfDoc.getPages();

      if (pages.length === 0) {
        throw new Error(
          "The PDF does not contain any pages."
        );
      }

      const font =
        await pdfDoc.embedFont(
          StandardFonts.Helvetica
        );

      pages.forEach((page, index) => {
        const { width, height } =
          page.getSize();

        const pageNumber =
          startNumber + index;

        const text = String(pageNumber);

        const textWidth = font.widthOfTextAtSize(
          text,
          fontSize
        );

        const textHeight = font.heightAtSize(
          fontSize
        );

        let x = margin;
        let y = margin;

        switch (position) {
          case "top-left":
            x = margin;
            y = height - margin - textHeight;
            break;

          case "top-center":
            x = (width - textWidth) / 2;
            y = height - margin - textHeight;
            break;

          case "top-right":
            x = width - margin - textWidth;
            y = height - margin - textHeight;
            break;

          case "bottom-left":
            x = margin;
            y = margin;
            break;

          case "bottom-center":
            x = (width - textWidth) / 2;
            y = margin;
            break;

          case "bottom-right":
            x = width - margin - textWidth;
            y = margin;
            break;
        }

        page.drawText(text, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(0.25, 0.25, 0.25),
        });
      });

      const outputBytes =
        await pdfDoc.save();
      const outputBuffer =
        new Uint8Array(outputBytes).buffer;

      const blob = new Blob(
        [outputBuffer],
        { type: "application/pdf" }
      );

      const url =
        URL.createObjectURL(blob);

      const link =
        document.createElement("a");

      link.href = url;

      link.download = `${file.name.replace(
        /\.pdf$/i,
        ""
      )}-numbered.pdf`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        `Page numbers added successfully to ${pages.length} page${
          pages.length === 1 ? "" : "s"
        }.`
      );
    } catch (error) {
      console.error(
        "Add page numbers error:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong while adding page numbers."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const removeFile = () => {
    setFile(null);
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

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-10 text-slate-800 md:py-14">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <section className="mb-10 text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[28px] bg-white text-4xl shadow-[10px_10px_24px_rgba(163,177,198,0.45),-10px_-10px_24px_rgba(255,255,255,0.95)]">
            🔢
          </div>

          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            Add Page Numbers
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-7 text-slate-500">
            Add professional page numbers to your PDF
            with customizable position, size, and
            starting number.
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
              onClick={() =>
                inputRef.current?.click()
              }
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
              {/* Selected file */}
              <div className="flex flex-col gap-4 rounded-[24px] bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    📄
                  </div>

                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {file.name}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {formatSize(file.size)}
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

              {/* Settings */}
              <div className="grid gap-5 md:grid-cols-2">
                {/* Position */}
                <div className="rounded-[24px] bg-slate-50 p-5">
                  <label className="mb-3 block text-sm font-semibold">
                    Page number position
                  </label>

                  <select
                    value={position}
                    onChange={(event) =>
                      setPosition(
                        event.target.value as Position
                      )
                    }
                    disabled={isProcessing}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-blue-400"
                  >
                    <option value="top-left">
                      Top Left
                    </option>

                    <option value="top-center">
                      Top Center
                    </option>

                    <option value="top-right">
                      Top Right
                    </option>

                    <option value="bottom-left">
                      Bottom Left
                    </option>

                    <option value="bottom-center">
                      Bottom Center
                    </option>

                    <option value="bottom-right">
                      Bottom Right
                    </option>
                  </select>
                </div>

                {/* Starting number */}
                <div className="rounded-[24px] bg-slate-50 p-5">
                  <label className="mb-3 block text-sm font-semibold">
                    Starting number
                  </label>

                  <input
                    type="number"
                    min={1}
                    value={startNumber}
                    onChange={(event) =>
                      setStartNumber(
                        Math.max(
                          1,
                          Number(event.target.value) || 1
                        )
                      )
                    }
                    disabled={isProcessing}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-blue-400"
                  />
                </div>

                {/* Font size */}
                <div className="rounded-[24px] bg-slate-50 p-5">
                  <label className="mb-3 block text-sm font-semibold">
                    Font size
                  </label>

                  <select
                    value={fontSize}
                    onChange={(event) =>
                      setFontSize(
                        Number(event.target.value)
                      )
                    }
                    disabled={isProcessing}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-blue-400"
                  >
                    <option value={9}>Small</option>
                    <option value={12}>Medium</option>
                    <option value={16}>Large</option>
                    <option value={20}>Extra Large</option>
                  </select>
                </div>

                {/* Margin */}
                <div className="rounded-[24px] bg-slate-50 p-5">
                  <label className="mb-3 block text-sm font-semibold">
                    Margin
                  </label>

                  <select
                    value={margin}
                    onChange={(event) =>
                      setMargin(
                        Number(event.target.value)
                      )
                    }
                    disabled={isProcessing}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-blue-400"
                  >
                    <option value={15}>Small</option>
                    <option value={30}>Medium</option>
                    <option value={50}>Large</option>
                    <option value={75}>Extra Large</option>
                  </select>
                </div>
              </div>

              {/* Preview information */}
              <div className="rounded-[24px] bg-slate-50 p-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    🔢
                  </div>

                  <div>
                    <h2 className="font-semibold">
                      Page numbering
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      Numbers will be added to every page
                      without changing the existing PDF
                      content.
                    </p>
                  </div>
                </div>
              </div>

              {/* Process button */}
              <button
                type="button"
                onClick={addPageNumbers}
                disabled={isProcessing}
                className="w-full rounded-2xl bg-slate-800 px-6 py-4 text-lg font-semibold text-white shadow-[8px_8px_18px_rgba(15,23,42,0.2),-5px_-5px_14px_rgba(255,255,255,0.8)] transition hover:-translate-y-0.5 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProcessing ? (
                  <span className="flex items-center justify-center gap-3">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Adding Page Numbers...
                  </span>
                ) : (
                  "Add Page Numbers"
                )}
              </button>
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

        {/* Features */}
        <section className="mt-10 grid gap-5 md:grid-cols-3">
          <FeatureCard
            icon="📍"
            title="Custom Position"
            description="Place page numbers at the top or bottom, left, center, or right."
          />

          <FeatureCard
            icon="🔢"
            title="Custom Numbering"
            description="Choose the number where your PDF numbering should begin."
          />

          <FeatureCard
            icon="⚡"
            title="Browser Processing"
            description="The PDF is processed directly in your browser using pdf-lib."
          />
        </section>

        <p className="mt-8 text-center text-sm text-slate-400">
          Maximum PDF size: 50 MB
        </p>
      </div>
    </main>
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