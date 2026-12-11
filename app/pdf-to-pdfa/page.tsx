"use client";

import {
  ChangeEvent,
  DragEvent,
  useRef,
  useState,
} from "react";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function PdfToPdfaPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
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

  const convertToPdfA = async () => {
    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    setIsConverting(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();

      formData.append("file", file);

      const response = await fetch(
        "/api/pdf-to-pdfa",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        let errorMessage =
          "PDF to PDF/A conversion failed.";

        try {
          const data = await response.json();

          if (data?.error) {
            errorMessage = data.error;
          }
        } catch {
          // Response was not JSON.
        }

        throw new Error(errorMessage);
      }

      const pdfBlob = await response.blob();

      if (pdfBlob.size === 0) {
        throw new Error(
          "The converted PDF/A file is empty."
        );
      }

      const url =
        URL.createObjectURL(pdfBlob);

      const link =
        document.createElement("a");

      link.href = url;

      link.download = `${file.name.replace(
        /\.pdf$/i,
        ""
      )}-PDF-A.pdf`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        "PDF converted to PDF/A successfully. Your file has been downloaded."
      );
    } catch (error) {
      console.error(
        "PDF to PDF/A conversion error:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong while converting the PDF to PDF/A."
      );
    } finally {
      setIsConverting(false);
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
            📄
          </div>

          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            PDF to PDF/A
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-7 text-slate-500">
            Convert your PDF into the PDF/A archival
            format for long-term document preservation.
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
              {/* File */}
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
                      {formatSize(file.size)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeFile}
                  disabled={isConverting}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Remove
                </button>
              </div>

              {/* Information */}
              <div className="rounded-[24px] bg-slate-50 p-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    🗄️
                  </div>

                  <div>
                    <h2 className="text-lg font-semibold">
                      Archive-ready PDF
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      PDF/A is designed for long-term
                      preservation and reliable future
                      access to documents.
                    </p>
                  </div>
                </div>
              </div>

              {/* Convert */}
              <button
                type="button"
                onClick={convertToPdfA}
                disabled={isConverting}
                className="w-full rounded-2xl bg-slate-800 px-6 py-4 text-lg font-semibold text-white shadow-[8px_8px_18px_rgba(15,23,42,0.2),-5px_-5px_14px_rgba(255,255,255,0.8)] transition hover:-translate-y-0.5 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isConverting ? (
                  <span className="flex items-center justify-center gap-3">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Converting to PDF/A...
                  </span>
                ) : (
                  "Convert to PDF/A"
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
            icon="🗄️"
            title="Long-Term Archive"
            description="PDF/A is designed for long-term document preservation."
          />

          <FeatureCard
            icon="🔒"
            title="Reliable Format"
            description="Create a standardized archival PDF suitable for document storage."
          />

          <FeatureCard
            icon="⚡"
            title="Simple Conversion"
            description="Upload one PDF and download the converted PDF/A file."
          />
        </section>

        <p className="mt-8 text-center text-sm text-slate-400">
          Maximum PDF size: 50 MB • Output format: PDF/A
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