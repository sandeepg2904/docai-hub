"use client";

import {
  ChangeEvent,
  DragEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import * as pdfjsLib from "pdfjs-dist";

type PdfPage = {
  pageNumber: number;
  selected: boolean;
  preview: string;
};

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function PdfToJpgPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [quality, setQuality] = useState(0.9);
  const [scale, setScale] = useState(1.5);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
  }, []);

  function openFilePicker() {
    inputRef.current?.click();
  }

  function validateFile(selectedFile: File) {
    if (selectedFile.type !== "application/pdf") {
      return "Please select a PDF file.";
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      return "PDF file must be smaller than 50 MB.";
    }

    return null;
  }

  async function loadPdf(selectedFile: File) {
    setError("");
    setMessage("");
    setPages([]);
    setProgress(0);

    const validationError = validateFile(selectedFile);

    if (validationError) {
      setError(validationError);
      return;
    }

    setFile(selectedFile);
    setIsProcessing(true);
    setMessage("Loading PDF...");

    try {
      const arrayBuffer = await selectedFile.arrayBuffer();

      const pdf = await pdfjsLib.getDocument({
        data: arrayBuffer,
      }).promise;

      const loadedPages: PdfPage[] = [];

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);

        const viewport = page.getViewport({
          scale: 0.35,
        });

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Unable to create canvas.");
        }

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        await page.render({
          canvas,
          canvasContext: context,
          viewport,
        }).promise;

        loadedPages.push({
          pageNumber,
          selected: true,
          preview: canvas.toDataURL("image/jpeg", 0.75),
        });

        setProgress(
          Math.round((pageNumber / pdf.numPages) * 100)
        );
      }

      setPages(loadedPages);
      setMessage(
        `${pdf.numPages} ${
          pdf.numPages === 1 ? "page" : "pages"
        } loaded successfully.`
      );
    } catch (err) {
      console.error(err);
      setFile(null);
      setError(
        "Unable to read this PDF. Please try another file."
      );
    } finally {
      setIsProcessing(false);
    }
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      void loadPdf(selectedFile);
    }

    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      void loadPdf(droppedFile);
    }
  }

  function togglePage(pageNumber: number) {
    setPages((current) =>
      current.map((page) =>
        page.pageNumber === pageNumber
          ? {
              ...page,
              selected: !page.selected,
            }
          : page
      )
    );
  }

  function selectAll() {
    setPages((current) =>
      current.map((page) => ({
        ...page,
        selected: true,
      }))
    );
  }

  function deselectAll() {
    setPages((current) =>
      current.map((page) => ({
        ...page,
        selected: false,
      }))
    );
  }

  function clearFile() {
    setFile(null);
    setPages([]);
    setProgress(0);
    setError("");
    setMessage("");
  }

  async function renderPageToJpg(
    pageNumber: number
  ): Promise<Blob> {
    if (!file) {
      throw new Error("No PDF selected.");
    }

    const arrayBuffer = await file.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({
      data: arrayBuffer,
    }).promise;

    const page = await pdf.getPage(pageNumber);

    const viewport = page.getViewport({
      scale,
    });

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to create canvas.");
    }

    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);

    await page.render({
      canvas,
      canvasContext: context,
      viewport,
    }).promise;

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(
              new Error("Unable to generate JPG.")
            );
          }
        },
        "image/jpeg",
        quality
      );
    });
  }

  async function downloadSelected() {
    const selectedPages = pages.filter(
      (page) => page.selected
    );

    if (!selectedPages.length) {
      setError("Please select at least one page.");
      return;
    }

    setError("");
    setMessage("Converting PDF pages...");
    setIsProcessing(true);
    setProgress(0);

    try {
      for (
        let index = 0;
        index < selectedPages.length;
        index++
      ) {
        const page = selectedPages[index];

        const blob = await renderPageToJpg(
          page.pageNumber
        );

        saveAs(
          blob,
          `page-${page.pageNumber}.jpg`
        );

        setProgress(
          Math.round(
            ((index + 1) / selectedPages.length) * 100
          )
        );
      }

      setMessage(
        `${selectedPages.length} ${
          selectedPages.length === 1
            ? "JPG"
            : "JPGs"
        } downloaded successfully.`
      );
    } catch (err) {
      console.error(err);

      setError(
        "Something went wrong while converting the PDF."
      );

      setMessage("");
    } finally {
      setIsProcessing(false);
    }
  }

  async function downloadZip() {
    const selectedPages = pages.filter(
      (page) => page.selected
    );

    if (!selectedPages.length) {
      setError("Please select at least one page.");
      return;
    }

    setError("");
    setMessage("Creating ZIP file...");
    setIsProcessing(true);
    setProgress(0);

    try {
      const zip = new JSZip();

      for (
        let index = 0;
        index < selectedPages.length;
        index++
      ) {
        const page = selectedPages[index];

        const blob = await renderPageToJpg(
          page.pageNumber
        );

        zip.file(
          `page-${page.pageNumber}.jpg`,
          blob
        );

        setProgress(
          Math.round(
            ((index + 1) / selectedPages.length) * 100
          )
        );
      }

      const zipBlob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: {
          level: 6,
        },
      });

      saveAs(zipBlob, "docai-hub-pdf-pages.zip");

      setMessage(
        `${selectedPages.length} pages exported successfully.`
      );
    } catch (err) {
      console.error(err);

      setError(
        "Unable to create the ZIP file."
      );

      setMessage("");
    } finally {
      setIsProcessing(false);
    }
  }

  const selectedCount = pages.filter(
    (page) => page.selected
  ).length;

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-white via-blue-50 to-indigo-50">
        <div className="mx-auto max-w-6xl px-6 py-14 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-3xl shadow-sm">
            🖼️
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            PDF to JPG Converter
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-slate-600">
            Convert PDF pages into high-quality JPG images.
            Select individual pages or export the entire PDF.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-10">
        {/* Upload */}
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
                ? "border-blue-500 bg-blue-50"
                : "border-slate-300 bg-white hover:border-blue-400"
            }`}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
              📄
            </div>

            <h2 className="mt-5 text-xl font-bold text-slate-900">
              Drop your PDF here
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              or choose a PDF from your computer
            </p>

            <button
              type="button"
              onClick={openFilePicker}
              className="mt-6 rounded-xl bg-blue-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
            >
              Choose PDF
            </button>

            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            <p className="mt-4 text-xs text-slate-400">
              PDF only • Maximum 50 MB
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
            ⚠️ {error}
          </div>
        )}

        {/* Success */}
        {message && !error && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-700">
            ✓ {message}
          </div>
        )}

        {/* Progress */}
        {isProcessing && (
          <div className="mt-5 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <div className="flex justify-between text-sm font-bold text-slate-700">
              <span>Processing...</span>
              <span>{progress}%</span>
            </div>

            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{
                  width: `${progress}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* PDF loaded */}
        {file && pages.length > 0 && (
          <div className="mt-8">
            {/* File info */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-2xl">
                  📕
                </div>

                <div className="min-w-0">
                  <h2
                    className="truncate font-bold text-slate-900"
                    title={file.name}
                  >
                    {file.name}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {pages.length}{" "}
                    {pages.length === 1
                      ? "page"
                      : "pages"}{" "}
                    •{" "}
                    {(
                      file.size /
                      (1024 * 1024)
                    ).toFixed(2)}{" "}
                    MB
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={clearFile}
                className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50"
              >
                Remove PDF
              </button>
            </div>

            {/* Controls */}
            <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Select Pages
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {selectedCount} of {pages.length} pages
                    selected
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-bold text-blue-600 hover:bg-blue-100"
                  >
                    Select All
                  </button>

                  <button
                    type="button"
                    onClick={deselectAll}
                    className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {/* Pages */}
              <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {pages.map((page) => (
                  <button
                    type="button"
                    key={page.pageNumber}
                    onClick={() =>
                      togglePage(page.pageNumber)
                    }
                    className={`group overflow-hidden rounded-2xl border-2 bg-white text-left transition ${
                      page.selected
                        ? "border-blue-500 shadow-lg shadow-blue-500/10"
                        : "border-slate-200 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <div className="relative flex h-56 items-center justify-center bg-slate-100 p-3">
                      <img
                        src={page.preview}
                        alt={`Page ${page.pageNumber}`}
                        className="max-h-full max-w-full rounded shadow-sm"
                      />

                      <div
                        className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                          page.selected
                            ? "bg-blue-600 text-white"
                            : "bg-white text-slate-400 shadow"
                        }`}
                      >
                        {page.selected ? "✓" : ""}
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="font-bold text-slate-900">
                        Page {page.pageNumber}
                      </div>

                      <div className="mt-1 text-xs text-slate-500">
                        {page.selected
                          ? "Selected"
                          : "Not selected"}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Export settings */}
            <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-xl font-extrabold text-slate-900">
                JPG Settings
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Adjust the output quality and resolution.
              </p>

              <div className="mt-7 grid gap-6 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    JPG Quality
                  </label>

                  <select
                    value={quality}
                    onChange={(event) =>
                      setQuality(
                        Number(event.target.value)
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                  >
                    <option value={0.7}>
                      Standard — Smaller File
                    </option>

                    <option value={0.8}>
                      Good — Balanced
                    </option>

                    <option value={0.9}>
                      High — Recommended
                    </option>

                    <option value={1}>
                      Maximum — Best Quality
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Image Resolution
                  </label>

                  <select
                    value={scale}
                    onChange={(event) =>
                      setScale(
                        Number(event.target.value)
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                  >
                    <option value={1}>
                      Standard
                    </option>

                    <option value={1.5}>
                      High — Recommended
                    </option>

                    <option value={2}>
                      Very High
                    </option>

                    <option value={2.5}>
                      Maximum
                    </option>
                  </select>
                </div>
              </div>

              {/* Export buttons */}
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={downloadSelected}
                  disabled={
                    isProcessing ||
                    selectedCount === 0
                  }
                  className="rounded-xl bg-blue-600 px-6 py-4 font-extrabold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isProcessing
                    ? "Converting..."
                    : `Download JPG${
                        selectedCount > 1
                          ? "s"
                          : ""
                      }`}
                </button>

                <button
                  type="button"
                  onClick={downloadZip}
                  disabled={
                    isProcessing ||
                    selectedCount === 0
                  }
                  className="rounded-xl border-2 border-blue-600 bg-white px-6 py-4 font-extrabold text-blue-600 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isProcessing
                    ? "Creating ZIP..."
                    : "Download All as ZIP"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Privacy */}
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <span className="text-xl">🔒</span>

          <div>
            <h3 className="font-bold text-blue-900">
              Your PDF stays in your browser
            </h3>

            <p className="mt-1 text-sm leading-6 text-blue-800/80">
              PDF pages are rendered locally in your browser.
              The conversion does not require uploading your
              document to a remote conversion service.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}