"use client";

import {
  ChangeEvent,
  DragEvent,
  useRef,
  useState,
} from "react";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function PdfToPowerPointPage() {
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

    if (
      selectedFile.type !== "application/pdf" &&
      !name.endsWith(".pdf")
    ) {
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
      setFile(null);
      return;
    }

    setFile(selectedFile);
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

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      selectFile(droppedFile);
    }
  };

  const convertToPowerPoint = async () => {
    if (!file) {
      setError("Please select a PDF file first.");
      return;
    }

    setIsConverting(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();

      formData.append("file", file);

      const response = await fetch(
        "/api/pdf-to-powerpoint",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        let message =
          "PDF to PowerPoint conversion failed.";

        try {
          const data = await response.json();

          if (data?.error) {
            message = data.error;
          }
        } catch {
          // Ignore JSON parsing errors.
        }

        throw new Error(message);
      }

      const pptxBlob = await response.blob();

      if (pptxBlob.size === 0) {
        throw new Error(
          "The generated PowerPoint file is empty."
        );
      }

      const url = URL.createObjectURL(pptxBlob);

      const downloadLink =
        document.createElement("a");

      downloadLink.href = url;
      downloadLink.download = `${file.name.replace(
        /\.pdf$/i,
        ""
      )}.pptx`;

      document.body.appendChild(downloadLink);

      downloadLink.click();

      downloadLink.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        "PowerPoint presentation created successfully and downloaded."
      );
    } catch (err) {
      console.error(
        "PDF to PowerPoint conversion error:",
        err
      );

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
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-12 text-slate-800 md:py-16">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <section className="mb-10 text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[28px] bg-white text-4xl shadow-[10px_10px_24px_rgba(163,177,198,0.45),-10px_-10px_24px_rgba(255,255,255,0.95)]">
            📊
          </div>

          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            PDF to PowerPoint
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-7 text-slate-500">
            Convert your PDF documents into editable PowerPoint
            presentations quickly and easily.
          </p>
        </section>

        {/* Main card */}
        <section className="rounded-[32px] bg-white p-6 shadow-[14px_14px_35px_rgba(163,177,198,0.35),-14px_-14px_35px_rgba(255,255,255,0.95)] md:p-10">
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
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer rounded-[28px] border-2 border-dashed p-12 text-center transition-all md:p-20 ${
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
              <div className="flex flex-col gap-5 rounded-[24px] bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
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

              {/* Conversion flow */}
              <div className="grid gap-4 md:grid-cols-3">
                <InfoCard
                  icon="📄"
                  title="Input"
                  value="PDF"
                />

                <InfoCard
                  icon="➡️"
                  title="Conversion"
                  value="PDF → PPTX"
                />

                <InfoCard
                  icon="📊"
                  title="Output"
                  value="PowerPoint"
                />
              </div>

              {/* Convert button */}
              <button
                type="button"
                onClick={convertToPowerPoint}
                disabled={isConverting}
                className="w-full rounded-2xl bg-slate-800 px-6 py-4 text-lg font-semibold text-white shadow-[8px_8px_18px_rgba(15,23,42,0.2),-5px_-5px_14px_rgba(255,255,255,0.8)] transition hover:-translate-y-0.5 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isConverting ? (
                  <span className="flex items-center justify-center gap-3">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Converting PDF to PowerPoint...
                  </span>
                ) : (
                  "Convert to PowerPoint"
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
            description="Turn PDF documents into PowerPoint presentations with a simple upload."
          />

          <FeatureCard
            icon="📊"
            title="PowerPoint Output"
            description="Download your converted presentation in the standard PPTX format."
          />

          <FeatureCard
            icon="🔒"
            title="Secure Processing"
            description="Your PDF is processed through the configured conversion service."
          />
        </section>

        <p className="mt-8 text-center text-sm text-slate-400">
          Maximum PDF size: 50 MB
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
      <div className="mb-3 text-2xl">
        {icon}
      </div>

      <p className="text-sm font-medium text-slate-400">
        {title}
      </p>

      <p className="mt-1 font-semibold text-slate-700">
        {value}
      </p>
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