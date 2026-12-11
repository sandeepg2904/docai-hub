"use client";

import {
  ChangeEvent,
  DragEvent,
  useRef,
  useState,
} from "react";

const MAX_FILE_SIZE =
  50 * 1024 * 1024;

export default function PowerPointToPdfPage() {
  const inputRef =
    useRef<HTMLInputElement>(null);

  const [file, setFile] =
    useState<File | null>(null);

  const [isDragging, setIsDragging] =
    useState(false);

  const [isConverting, setIsConverting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [downloadUrl, setDownloadUrl] =
    useState("");

  function openFilePicker() {
    inputRef.current?.click();
  }

  function validateFile(
    selectedFile: File
  ): string | null {
    const extension =
      selectedFile.name
        .split(".")
        .pop()
        ?.toLowerCase();

    if (
      extension !== "ppt" &&
      extension !== "pptx"
    ) {
      return (
        "Please select a PowerPoint file in .ppt or .pptx format."
      );
    }

    if (selectedFile.size === 0) {
      return "The selected file is empty.";
    }

    if (
      selectedFile.size >
      MAX_FILE_SIZE
    ) {
      return (
        "The PowerPoint file must be smaller than 50 MB."
      );
    }

    return null;
  }

  function selectFile(
    selectedFile: File
  ) {
    setError("");
    setMessage("");
    setDownloadUrl("");

    const validationError =
      validateFile(selectedFile);

    if (validationError) {
      setFile(null);
      setError(validationError);
      return;
    }

    setFile(selectedFile);

    setMessage(
      "PowerPoint presentation loaded successfully."
    );
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile =
      event.target.files?.[0];

    if (selectedFile) {
      selectFile(selectedFile);
    }

    event.target.value = "";
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragging(false);

    const droppedFile =
      event.dataTransfer.files?.[0];

    if (droppedFile) {
      selectFile(droppedFile);
    }
  }

  function removeFile() {
    if (downloadUrl) {
      URL.revokeObjectURL(
        downloadUrl
      );
    }

    setFile(null);
    setError("");
    setMessage("");
    setDownloadUrl("");
  }

  async function convertToPdf() {
    if (!file) {
      setError(
        "Please upload a PowerPoint presentation first."
      );
      return;
    }

    setError("");
    setMessage(
      "Converting your PowerPoint presentation to PDF..."
    );
    setIsConverting(true);

    try {
      const formData =
        new FormData();

      formData.append(
        "file",
        file
      );

      const response =
        await fetch(
          "/api/powerpoint-to-pdf",
          {
            method: "POST",
            body: formData,
          }
        );

      if (!response.ok) {
        let errorMessage =
          "Unable to convert the PowerPoint file.";

        try {
          const data =
            await response.json();

          if (
            typeof data?.error ===
            "string"
          ) {
            errorMessage =
              data.error;
          }
        } catch {
          // Keep default message.
        }

        throw new Error(
          errorMessage
        );
      }

      const blob =
        await response.blob();

      const url =
        URL.createObjectURL(
          blob
        );

      setDownloadUrl(url);

      setMessage(
        "PDF created successfully."
      );

      const baseName =
        file.name.replace(
          /\.pptx?$/i,
          ""
        );

      const link =
        document.createElement(
          "a"
        );

      link.href = url;
      link.download =
        `${baseName}.pdf`;

      document.body.appendChild(
        link
      );

      link.click();

      link.remove();
    } catch (error) {
      console.error(
        "Conversion error:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong while converting the presentation."
      );

      setMessage("");
    } finally {
      setIsConverting(false);
    }
  }

  const fileExtension =
    file
      ? file.name
          .split(".")
          .pop()
          ?.toUpperCase()
      : "";

  const fileSize =
    file
      ? (
          file.size /
          (1024 * 1024)
        ).toFixed(2)
      : "0";

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Hero */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-white via-orange-50 to-red-50">
        <div className="mx-auto max-w-6xl px-6 py-14 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-100 text-3xl shadow-sm">
            📊
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            PowerPoint to PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-slate-600">
            Convert PowerPoint presentations to PDF
            while preserving your slides, images,
            text and presentation layout.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-10">
        {/* Upload area */}
        {!file && (
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            className={`rounded-3xl border-2 border-dashed p-8 text-center transition sm:p-14 ${
              isDragging
                ? "border-orange-500 bg-orange-50"
                : "border-slate-300 bg-white hover:border-orange-400"
            }`}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-3xl">
              📊
            </div>

            <h2 className="mt-5 text-xl font-bold text-slate-900">
              Drop your PowerPoint here
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Supports both old and new PowerPoint formats
            </p>

            <button
              type="button"
              onClick={openFilePicker}
              className="mt-6 rounded-xl bg-orange-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-700"
            >
              Choose PowerPoint File
            </button>

            <input
              ref={inputRef}
              type="file"
              accept=".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="mt-5 flex justify-center gap-2">
              <span className="rounded-lg bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                .PPT
              </span>

              <span className="rounded-lg bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                .PPTX
              </span>
            </div>

            <p className="mt-4 text-xs text-slate-400">
              Maximum file size: 50 MB
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
            ⚠️ {error}
          </div>
        )}

        {/* Success/status */}
        {message && !error && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-700">
            ✓ {message}
          </div>
        )}

        {/* Selected file */}
        {file && (
          <div className="mt-8 space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-3xl">
                    📊
                  </div>

                  <div className="min-w-0">
                    <h2
                      className="truncate text-lg font-extrabold text-slate-900"
                      title={file.name}
                    >
                      {file.name}
                    </h2>

                    <div className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
                      <span>
                        {fileSize} MB
                      </span>

                      <span>•</span>

                      <span>
                        PowerPoint
                      </span>

                      <span>•</span>

                      <span className="font-bold text-orange-600">
                        {fileExtension}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeFile}
                  disabled={isConverting}
                  className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Remove File
                </button>
              </div>
            </div>

            {/* Features */}
            <div className="grid gap-6 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="text-2xl">
                  📊
                </div>

                <h3 className="mt-4 font-extrabold text-slate-900">
                  PPT & PPTX
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Works with both legacy PowerPoint
                  files and modern PowerPoint
                  presentations.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="text-2xl">
                  📄
                </div>

                <h3 className="mt-4 font-extrabold text-slate-900">
                  PDF Output
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Each presentation slide becomes a
                  corresponding PDF page.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="text-2xl">
                  🔒
                </div>

                <h3 className="mt-4 font-extrabold text-slate-900">
                  Temporary Processing
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  The server processes the file
                  temporarily during conversion.
                </p>
              </div>
            </div>

            {/* Convert card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Ready to Convert?
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Your {fileExtension} presentation
                    will be converted into a PDF.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={convertToPdf}
                  disabled={isConverting}
                  className="rounded-xl bg-orange-600 px-7 py-4 font-extrabold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isConverting
                    ? "Converting..."
                    : "Convert to PDF →"}
                </button>
              </div>

              {isConverting && (
                <div className="mt-6 rounded-xl bg-orange-50 p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-orange-200 border-t-orange-600" />

                    <span className="text-sm font-semibold text-orange-800">
                      Converting your presentation...
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Download */}
            {downloadUrl &&
              !isConverting && (
                <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-8">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                    ✓
                  </div>

                  <h2 className="mt-4 text-xl font-extrabold text-emerald-900">
                    Your PDF is ready
                  </h2>

                  <p className="mt-2 text-sm text-emerald-700">
                    Your converted PDF has been
                    created successfully.
                  </p>

                  <a
                    href={downloadUrl}
                    download
                    className="mt-5 inline-flex rounded-xl bg-emerald-600 px-6 py-3 font-bold text-white transition hover:bg-emerald-700"
                  >
                    Download PDF Again
                  </a>
                </div>
              )}
          </div>
        )}

        {/* Information */}
        <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <div className="flex items-start gap-3">
            <span className="text-xl">
              ℹ️
            </span>

            <div>
              <h3 className="font-bold text-blue-900">
                Supported formats
              </h3>

              <p className="mt-1 text-sm leading-6 text-blue-800">
                DocAI Hub supports both the classic
                PowerPoint <strong>.ppt</strong> format
                and the modern <strong>.pptx</strong>{" "}
                format. LibreOffice is used on the
                server to perform the conversion.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}