
"use client";

import {
  ChangeEvent,
  DragEvent,
  useEffect,
  useRef,
  useState,
} from "react";

type OCRStatus = "idle" | "processing" | "done" | "error";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export default function OCRPage() {
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState<OCRStatus>("idle");
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("");
  const [progress, setProgress] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const formatFileSize = (size: number) => {
    if (size < 1024) {
      return `${size} B`;
    }

    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(1)} KB`;
    }

    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  };

  const validateFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file.");
      return false;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Image size must be less than 10 MB.");
      return false;
    }

    return true;
  };

  const handleImage = (file: File) => {
    setError("");
    setText("");
    setStatus("idle");
    setProgress(0);

    if (!validateFile(file)) {
      return;
    }

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    const previewUrl = URL.createObjectURL(file);

    setImage(file);
    setImagePreview(previewUrl);
    setFileName(file.name);
    setFileSize(formatFileSize(file.size));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (file) {
      handleImage(file);
    }

    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (file) {
      handleImage(file);
    }
  };

  const extractText = async () => {
    if (!image) {
      setError("Please upload an image first.");
      return;
    }

    try {
      setError("");
      setText("");
      setStatus("processing");
      setProgress(0);

      /*
       * Dynamic import ensures Tesseract runs only in the browser.
       * This prevents Next.js server-side worker errors.
       */
      const Tesseract = await import("tesseract.js");

      const result = await Tesseract.default.recognize(image, "eng", {
        logger: (message) => {
          if (
            message.status === "recognizing text" &&
            typeof message.progress === "number"
          ) {
            setProgress(Math.round(message.progress * 100));
          }
        },
      });

      const extractedText = result.data.text?.trim() || "";

      setText(extractedText);
      setProgress(100);
      setStatus("done");

      if (!extractedText) {
        setError(
          "No readable text was detected. Try uploading a clearer image."
        );
      }
    } catch (ocrError) {
      console.error("OCR error:", ocrError);

      setStatus("error");
      setProgress(0);

      setError(
        ocrError instanceof Error
          ? ocrError.message
          : "Unable to extract text from this image."
      );
    }
  };

  const copyText = async () => {
    if (!text.trim()) {
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
    } catch (copyError) {
      console.error("Copy error:", copyError);
      setError("Unable to copy text. Please copy it manually.");
    }
  };

  const downloadText = () => {
    if (!text.trim()) {
      return;
    }

    const blob = new Blob([text], {
      type: "text/plain;charset=utf-8",
    });

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = `${fileName.replace(/\.[^/.]+$/, "") || "ocr-result"}.txt`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(downloadUrl);
  };

  const clearAll = () => {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    setImage(null);
    setImagePreview("");
    setText("");
    setStatus("idle");
    setError("");
    setFileName("");
    setFileSize("");
    setProgress(0);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const wordCount = text.trim()
    ? text.trim().split(/\s+/).length
    : 0;

  const characterCount = text.length;

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <section className="mb-10 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
            <span>✦</span>
            AI-Powered OCR
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Image to Text
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Extract editable text from images quickly using browser-based
            optical character recognition.
          </p>
        </section>

        {/* Main Grid */}
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Upload and Preview Section */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Upload Image
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  JPG, PNG, WEBP and other image formats
                </p>
              </div>

              {image && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                >
                  Clear
                </button>
              )}
            </div>

            {!imagePreview ? (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-8 text-center transition sm:p-12 ${
                  isDragging
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50"
                }`}
              >
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-3xl">
                  🖼️
                </div>

                <h3 className="text-lg font-bold text-slate-900">
                  Drop your image here
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  or select an image from your computer
                </p>

                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="mt-6 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 active:scale-95"
                >
                  Choose Image
                </button>

                <p className="mt-4 text-xs text-slate-400">
                  Maximum file size: 10 MB
                </p>

                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {fileName}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {fileSize}
                    </p>
                  </div>

                  <span className="ml-3 rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                    Ready
                  </span>
                </div>

                <div className="flex min-h-[280px] items-center justify-center p-4 sm:min-h-[360px]">
                  <img
                    src={imagePreview}
                    alt="Uploaded image preview"
                    className="max-h-[420px] max-w-full rounded-xl object-contain shadow-md"
                  />
                </div>
              </div>
            )}

            {/* Action Button */}
            <button
              type="button"
              onClick={extractText}
              disabled={!image || status === "processing"}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-slate-900 px-6 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === "processing" ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Extracting Text...
                </>
              ) : (
                <>
                  <span>✦</span>
                  Scan Text from Image
                </>
              )}
            </button>

            {/* Progress */}
            {status === "processing" && (
              <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <div className="mb-2 flex items-center justify-between text-sm font-semibold text-blue-800">
                  <span>OCR Progress</span>
                  <span>{progress}%</span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-blue-600">
                  Processing happens locally in your browser.
                </p>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                <div className="flex gap-2">
                  <span>⚠️</span>
                  <p>{error}</p>
                </div>
              </div>
            )}

            {/* Privacy Notice */}
            <div className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              <div className="flex gap-3">
                <span className="text-lg">🔒</span>
                <div>
                  <h4 className="text-sm font-bold text-emerald-800">
                    Privacy-friendly processing
                  </h4>
                  <p className="mt-1 text-xs leading-5 text-emerald-700">
                    Your image is processed directly in your browser. It is
                    not uploaded to your OCR server.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Text Result Section */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Extracted Text
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review and edit your extracted content
                </p>
              </div>

              {status === "done" && (
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                  Completed
                </span>
              )}
            </div>

            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Your extracted text will appear here..."
              className="min-h-[340px] w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100 sm:min-h-[430px]"
            />

            {/* Text Statistics */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Words
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {wordCount}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Characters
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {characterCount}
                </p>
              </div>
            </div>

            {/* Result Actions */}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={copyText}
                disabled={!text.trim()}
                className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                📋 Copy Text
              </button>

              <button
                type="button"
                onClick={downloadText}
                disabled={!text.trim()}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ⬇️ Download TXT
              </button>
            </div>

            {status === "idle" && !text && (
              <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-5 text-center">
                <p className="text-sm text-slate-500">
                  Upload an image and click{" "}
                  <span className="font-semibold text-slate-700">
                    Scan Text from Image
                  </span>{" "}
                  to begin.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Features */}
        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 text-2xl">⚡</div>
            <h3 className="font-bold text-slate-900">Fast Processing</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Extract text directly using your browser.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 text-2xl">🔒</div>
            <h3 className="font-bold text-slate-900">Private</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Images are processed locally without server uploads.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 text-2xl">✏️</div>
            <h3 className="font-bold text-slate-900">Editable Results</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Edit, copy, and download the extracted text.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}