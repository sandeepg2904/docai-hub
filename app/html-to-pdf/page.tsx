"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

export default function HtmlToPdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const validateFile = (selectedFile: File) => {
    setError("");
    setSuccess("");

    const name = selectedFile.name.toLowerCase();

    if (!name.endsWith(".html") && !name.endsWith(".htm")) {
      setError("Please select an .html or .htm file.");
      return false;
    }

    if (selectedFile.size === 0) {
      setError("The selected HTML file is empty.");
      return false;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be less than 25 MB.");
      return false;
    }

    return true;
  };

  const selectFile = (selectedFile: File) => {
    if (!validateFile(selectedFile)) {
      setFile(null);
      return;
    }

    setFile(selectedFile);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      selectFile(selectedFile);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      selectFile(droppedFile);
    }
  };

  const convertToPdf = async () => {
    if (!file) {
      setError("Please select an HTML file first.");
      return;
    }

    setIsConverting(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/html-to-pdf", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let message = "HTML to PDF conversion failed.";

        try {
          const data = await response.json();

          if (data?.error) {
            message = data.error;
          }
        } catch {
          // Ignore JSON parsing failure.
        }

        throw new Error(message);
      }

      const pdfBlob = await response.blob();

      if (pdfBlob.size === 0) {
        throw new Error("The generated PDF is empty.");
      }

      const url = URL.createObjectURL(pdfBlob);

      const downloadLink = document.createElement("a");
      downloadLink.href = url;
      downloadLink.download = `${file.name.replace(/\.(html?|HTML?)$/, "")}.pdf`;

      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();

      URL.revokeObjectURL(url);

      setSuccess("PDF created successfully and downloaded.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong during conversion."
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
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-12 text-slate-800">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <section className="mb-10 text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[28px] bg-white shadow-[10px_10px_24px_rgba(163,177,198,0.45),-10px_-10px_24px_rgba(255,255,255,0.9)]">
            <span className="text-4xl">🌐</span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            HTML to PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-500">
            Convert your HTML webpages into professional PDF documents with
            just a few clicks.
          </p>
        </section>

        {/* Main Card */}
        <section className="rounded-[32px] bg-white p-6 shadow-[14px_14px_35px_rgba(163,177,198,0.35),-14px_-14px_35px_rgba(255,255,255,0.9)] md:p-10">
          {!file ? (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer rounded-[26px] border-2 border-dashed p-12 text-center transition md:p-20 ${
                isDragging
                  ? "border-blue-500 bg-blue-50"
                  : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50"
              }`}
            >
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-white text-4xl shadow-[7px_7px_18px_rgba(163,177,198,0.35),-7px_-7px_18px_rgba(255,255,255,0.9)]">
                📄
              </div>

              <h2 className="text-2xl font-semibold">
                Drop your HTML file here
              </h2>

              <p className="mt-3 text-slate-500">
                or click to browse from your computer
              </p>

              <div className="mt-6 inline-flex rounded-full bg-white px-5 py-2 text-sm font-medium text-slate-500 shadow-sm">
                HTML / HTM • Maximum 25 MB
              </div>

              <input
                ref={inputRef}
                type="file"
                accept=".html,.htm,text/html"
                onChange={handleInputChange}
                className="hidden"
              />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Selected file */}
              <div className="flex flex-col gap-5 rounded-[24px] bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    🌐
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

              {/* Conversion info */}
              <div className="grid gap-4 md:grid-cols-3">
                <InfoCard
                  icon="📄"
                  title="Input"
                  value="HTML / HTM"
                />

                <InfoCard
                  icon="➡️"
                  title="Conversion"
                  value="HTML → PDF"
                />

                <InfoCard
                  icon="⬇️"
                  title="Output"
                  value="PDF"
                />
              </div>

              {/* Convert */}
              <button
                type="button"
                onClick={convertToPdf}
                disabled={isConverting}
                className="w-full rounded-2xl bg-slate-800 px-6 py-4 text-lg font-semibold text-white shadow-[8px_8px_18px_rgba(15,23,42,0.2),-5px_-5px_14px_rgba(255,255,255,0.8)] transition hover:-translate-y-0.5 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isConverting ? (
                  <span className="flex items-center justify-center gap-3">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Converting HTML to PDF...
                  </span>
                ) : (
                  "Convert to PDF"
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
            icon="⚡"
            title="Fast Conversion"
            description="Convert HTML documents into PDF without complicated steps."
          />

          <FeatureCard
            icon="🔒"
            title="Secure Processing"
            description="Your conversion is processed through the configured conversion service."
          />

          <FeatureCard
            icon="📥"
            title="Instant Download"
            description="Your generated PDF starts downloading automatically."
          />
        </section>

        <p className="mt-8 text-center text-sm text-slate-400">
          Maximum file size: 25 MB
        </p>
      </div>
    </main>
  );
}

function InfoCard({
  icon,
  title,
  value,
}: {
  icon: string;
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-5 shadow-inner">
      <div className="mb-3 text-2xl">{icon}</div>
      <p className="text-sm font-medium text-slate-400">{title}</p>
      <p className="mt-1 font-semibold text-slate-700">{value}</p>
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
    <div className="rounded-[24px] bg-white p-6 shadow-[9px_9px_22px_rgba(163,177,198,0.28),-9px_-9px_22px_rgba(255,255,255,0.9)]">
      <div className="mb-4 text-3xl">{icon}</div>

      <h3 className="text-lg font-semibold">{title}</h3>

      <p className="mt-2 text-sm leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}