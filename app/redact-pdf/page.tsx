"use client";

import {
  ChangeEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { PDFDocument } from "pdf-lib";

type RedactionBox = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type PageRedactions = Record<number, RedactionBox[]>;

type PdfJsPage = {
  getViewport: (options: { scale: number }) => {
    width: number;
    height: number;
  };
  render: (options: {
    canvasContext: CanvasRenderingContext2D;
    canvas: HTMLCanvasElement;
    viewport: {
      width: number;
      height: number;
    };
  }) => {
    promise: Promise<void>;
  };
};

type PdfJsDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
};

type PdfJsModule = {
  GlobalWorkerOptions: {
    workerSrc: string;
  };
  getDocument: (options: { data: Uint8Array }) => {
    promise: Promise<PdfJsDocument>;
  };
};

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const PREVIEW_SCALE = 1.5;
const EXPORT_SCALE = 2;

export default function RedactPdfPage() {
  const [file, setFile] = useState<File | null>(null);

  // Keep the original uploaded bytes as a stable ArrayBuffer.
  // PDF.js receives fresh copies so it cannot detach our stored data.
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(
    null,
  );

  const [pdfDocument, setPdfDocument] =
    useState<PdfJsDocument | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);

  const [pageRedactions, setPageRedactions] =
    useState<PageRedactions>({});

  const [isLoading, setIsLoading] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);

  const [isDrawing, setIsDrawing] = useState(false);

  const [drawStart, setDrawStart] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const [draftBox, setDraftBox] =
    useState<RedactionBox | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewAreaRef =
    useRef<HTMLDivElement | null>(null);

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const pdfJsRef =
    useRef<PdfJsModule | null>(null);

  const currentRedactions =
    pageRedactions[currentPage] ?? [];

  const getPdfJs =
    useCallback(async (): Promise<PdfJsModule> => {
      if (pdfJsRef.current) {
        return pdfJsRef.current;
      }

      const pdfjs = (await import(
        "pdfjs-dist/legacy/build/pdf.mjs"
      )) as unknown as PdfJsModule;

      pdfjs.GlobalWorkerOptions.workerSrc =
        new URL(
          "pdfjs-dist/legacy/build/pdf.worker.mjs",
          import.meta.url,
        ).toString();

      pdfJsRef.current = pdfjs;

      return pdfjs;
    }, []);

  const createFreshPdfBytes = (
    buffer: ArrayBuffer,
  ): Uint8Array => {
    const copy = new Uint8Array(
      new ArrayBuffer(buffer.byteLength),
    );

    copy.set(new Uint8Array(buffer));

    return copy;
  };

  const renderPage = useCallback(
    async (
      document: PdfJsDocument,
      pageNumber: number,
      scale: number,
    ) => {
      const canvas = canvasRef.current;

      if (!canvas) {
        return;
      }

      setIsRendering(true);

      try {
        const page =
          await document.getPage(pageNumber);

        const viewport =
          page.getViewport({
            scale,
          });

        const context =
          canvas.getContext("2d");

        if (!context) {
          throw new Error(
            "Unable to create PDF preview canvas.",
          );
        }

        canvas.width =
          Math.ceil(viewport.width);

        canvas.height =
          Math.ceil(viewport.height);

        context.clearRect(
          0,
          0,
          canvas.width,
          canvas.height,
        );

        await page.render({
          canvasContext: context,
          canvas,
          viewport,
        }).promise;
      } finally {
        setIsRendering(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!pdfDocument) {
      return;
    }

    void renderPage(
      pdfDocument,
      currentPage,
      PREVIEW_SCALE,
    );
  }, [
    pdfDocument,
    currentPage,
    renderPage,
  ]);

  const resetEditor = () => {
    setFile(null);
    setPdfBuffer(null);
    setPdfDocument(null);

    setCurrentPage(1);
    setPageCount(0);
    setPageRedactions({});

    setError("");

    setIsDrawing(false);
    setDrawStart(null);
    setDraftBox(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const loadPdf = async (
    selectedFile: File,
  ) => {
    setError("");

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name
        .toLowerCase()
        .endsWith(".pdf")
    ) {
      setError(
        "Please select a valid PDF file.",
      );
      return;
    }

    if (
      selectedFile.size >
      MAX_FILE_SIZE
    ) {
      setError(
        "The PDF must be smaller than 50 MB.",
      );
      return;
    }

    if (selectedFile.size === 0) {
      setError(
        "The selected PDF is empty.",
      );
      return;
    }

    setIsLoading(true);

    try {
      const originalBuffer =
        await selectedFile.arrayBuffer();

      // Make a stable copy that belongs to our React state.
      const stableBuffer =
        new ArrayBuffer(
          originalBuffer.byteLength,
        );

      new Uint8Array(stableBuffer).set(
        new Uint8Array(originalBuffer),
      );

      // Give PDF.js its own independent copy.
      const pdfjsBytes =
        createFreshPdfBytes(
          stableBuffer,
        );

      const pdfjs =
        await getPdfJs();

      const document =
        await pdfjs.getDocument({
          data: pdfjsBytes,
        }).promise;

      setFile(selectedFile);
      setPdfBuffer(stableBuffer);
      setPdfDocument(document);

      setPageCount(
        document.numPages,
      );

      setCurrentPage(1);
      setPageRedactions({});

      setDraftBox(null);
      setDrawStart(null);
    } catch (loadError) {
      console.error(loadError);

      setFile(null);
      setPdfBuffer(null);
      setPdfDocument(null);
      setPageCount(0);

      setError(
        "Unable to open this PDF. The file may be corrupted or unsupported.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile =
      event.target.files?.[0];

    if (!selectedFile) {
      return;
    }

    void loadPdf(selectedFile);
  };

  const handleDrop = (
    event: React.DragEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();
    setDragActive(false);

    const droppedFile =
      event.dataTransfer.files?.[0];

    if (!droppedFile) {
      return;
    }

    void loadPdf(droppedFile);
  };

  const getRelativePoint = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const area =
      previewAreaRef.current;

    if (!area) {
      return null;
    }

    const rect =
      area.getBoundingClientRect();

    if (
      rect.width <= 0 ||
      rect.height <= 0
    ) {
      return null;
    }

    const x = Math.min(
      1,
      Math.max(
        0,
        (event.clientX -
          rect.left) /
          rect.width,
      ),
    );

    const y = Math.min(
      1,
      Math.max(
        0,
        (event.clientY -
          rect.top) /
          rect.height,
      ),
    );

    return { x, y };
  };

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (
      !pdfDocument ||
      isRendering ||
      isExporting
    ) {
      return;
    }

    const point =
      getRelativePoint(event);

    if (!point) {
      return;
    }

    event.currentTarget.setPointerCapture(
      event.pointerId,
    );

    setIsDrawing(true);
    setDrawStart(point);

    setDraftBox({
      id: "draft",
      x: point.x,
      y: point.y,
      width: 0,
      height: 0,
    });
  };

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (
      !isDrawing ||
      !drawStart
    ) {
      return;
    }

    const point =
      getRelativePoint(event);

    if (!point) {
      return;
    }

    const x = Math.min(
      drawStart.x,
      point.x,
    );

    const y = Math.min(
      drawStart.y,
      point.y,
    );

    const width =
      Math.abs(
        point.x -
          drawStart.x,
      );

    const height =
      Math.abs(
        point.y -
          drawStart.y,
      );

    setDraftBox({
      id: "draft",
      x,
      y,
      width,
      height,
    });
  };

  const handlePointerUp = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (
      !isDrawing ||
      !drawStart
    ) {
      return;
    }

    const point =
      getRelativePoint(event);

    setIsDrawing(false);
    setDrawStart(null);

    if (!point) {
      setDraftBox(null);
      return;
    }

    const x = Math.min(
      drawStart.x,
      point.x,
    );

    const y = Math.min(
      drawStart.y,
      point.y,
    );

    const width =
      Math.abs(
        point.x -
          drawStart.x,
      );

    const height =
      Math.abs(
        point.y -
          drawStart.y,
      );

    setDraftBox(null);

    const MIN_SIZE = 0.008;

    if (
      width < MIN_SIZE ||
      height < MIN_SIZE
    ) {
      return;
    }

    const newBox: RedactionBox = {
      id: `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`,
      x,
      y,
      width,
      height,
    };

    setPageRedactions(
      (previous) => ({
        ...previous,
        [currentPage]: [
          ...(previous[
            currentPage
          ] ?? []),
          newBox,
        ],
      }),
    );
  };

  const removeRedaction = (
    id: string,
  ) => {
    setPageRedactions(
      (previous) => ({
        ...previous,
        [currentPage]: (
          previous[
            currentPage
          ] ?? []
        ).filter(
          (box) =>
            box.id !== id,
        ),
      }),
    );
  };

  const clearCurrentPage = () => {
    setPageRedactions(
      (previous) => {
        const next = {
          ...previous,
        };

        delete next[
          currentPage
        ];

        return next;
      },
    );
  };

  const clearAllRedactions = () => {
    setPageRedactions({});
  };

  const totalRedactions =
    Object.values(
      pageRedactions,
    ).reduce(
      (total, boxes) =>
        total + boxes.length,
      0,
    );

  const pagesWithRedactions =
    Object.keys(
      pageRedactions,
    ).filter(
      (page) =>
        (
          pageRedactions[
            Number(page)
          ] ?? []
        ).length > 0,
    ).length;

  const createRedactedPdf =
    async () => {
      if (
        !pdfBuffer ||
        !pdfDocument ||
        !file
      ) {
        setError(
          "Please upload a PDF first.",
        );
        return;
      }

      if (
        totalRedactions === 0
      ) {
        setError(
          "Please draw at least one redaction area before exporting.",
        );
        return;
      }

      setError("");
      setIsExporting(true);

      try {
        const pdfjs =
          await getPdfJs();

        /*
         * IMPORTANT:
         *
         * Never pass the same Uint8Array to PDF.js
         * more than once.
         *
         * PDF.js may transfer/detach the underlying
         * ArrayBuffer.
         *
         * We therefore create a brand-new copy here.
         */
        const exportBytes =
          createFreshPdfBytes(
            pdfBuffer,
          );

        const sourceDocument =
          await pdfjs.getDocument({
            data: exportBytes,
          }).promise;

        const outputPdf =
          await PDFDocument.create();

        for (
          let pageNumber = 1;
          pageNumber <=
          sourceDocument.numPages;
          pageNumber += 1
        ) {
          const sourcePage =
            await sourceDocument.getPage(
              pageNumber,
            );

          const viewport =
            sourcePage.getViewport({
              scale: EXPORT_SCALE,
            });

          const exportCanvas =
            document.createElement(
              "canvas",
            );

          exportCanvas.width =
            Math.ceil(
              viewport.width,
            );

          exportCanvas.height =
            Math.ceil(
              viewport.height,
            );

          const context =
            exportCanvas.getContext(
              "2d",
            );

          if (!context) {
            throw new Error(
              "Unable to create export canvas.",
            );
          }

          context.fillStyle =
            "#ffffff";

          context.fillRect(
            0,
            0,
            exportCanvas.width,
            exportCanvas.height,
          );

          await sourcePage.render({
            canvasContext: context,
            canvas: exportCanvas,
            viewport,
          }).promise;

          const boxes =
            pageRedactions[
              pageNumber
            ] ?? [];

          for (
            const box of boxes
          ) {
            const x =
              box.x *
              exportCanvas.width;

            const y =
              box.y *
              exportCanvas.height;

            const width =
              box.width *
              exportCanvas.width;

            const height =
              box.height *
              exportCanvas.height;

            context.fillStyle =
              "#000000";

            context.fillRect(
              x,
              y,
              width,
              height,
            );
          }

          const imageDataUrl =
            exportCanvas.toDataURL(
              "image/jpeg",
              0.92,
            );

          const imageBytes =
            dataUrlToUint8Array(
              imageDataUrl,
            );

          const image =
            await outputPdf.embedJpg(
              imageBytes,
            );

          const outputWidth =
            viewport.width /
            EXPORT_SCALE;

          const outputHeight =
            viewport.height /
            EXPORT_SCALE;

          const outputPage =
            outputPdf.addPage([
              outputWidth,
              outputHeight,
            ]);

          outputPage.drawImage(
            image,
            {
              x: 0,
              y: 0,
              width: outputWidth,
              height:
                outputHeight,
            },
          );

          exportCanvas.width = 1;
          exportCanvas.height = 1;
        }

        const resultBytes =
          await outputPdf.save();

        /*
         * Make a fresh ArrayBuffer for Blob.
         * This avoids the Uint8Array<ArrayBufferLike>
         * TypeScript/BlobPart compatibility problem.
         */
        const safeBuffer =
          new ArrayBuffer(
            resultBytes.byteLength,
          );

        new Uint8Array(
          safeBuffer,
        ).set(resultBytes);

        const blob =
          new Blob(
            [safeBuffer],
            {
              type: "application/pdf",
            },
          );

        const url =
          URL.createObjectURL(
            blob,
          );

        const anchor =
          document.createElement(
            "a",
          );

        const baseName =
          file.name
            .replace(
              /\.pdf$/i,
              "",
            )
            .replace(
              /[^\w\- ]+/g,
              "",
            )
            .trim() ||
          "document";

        anchor.href = url;
        anchor.download =
          `${baseName}-redacted.pdf`;

        document.body.appendChild(
          anchor,
        );

        anchor.click();
        anchor.remove();

        URL.revokeObjectURL(
          url,
        );
      } catch (
        exportError
      ) {
        console.error(
          exportError,
        );

        setError(
          "Unable to create the redacted PDF. Please try again with another PDF.",
        );
      } finally {
        setIsExporting(false);
      }
    };

  const goPrevious = () => {
    setCurrentPage(
      (page) =>
        Math.max(
          1,
          page - 1,
        ),
    );
  };

  const goNext = () => {
    setCurrentPage(
      (page) =>
        Math.min(
          pageCount,
          page + 1,
        ),
    );
  };

  return (
    <main className="min-h-screen bg-[#eef3f8] px-4 py-8 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center rounded-full border border-white/80 bg-white/70 px-4 py-2 text-sm font-semibold text-indigo-600 shadow-[6px_6px_14px_rgba(163,177,198,0.28),-6px_-6px_14px_rgba(255,255,255,0.8)]">
            🔒 PDF Security
          </div>

          <h1 className="text-3xl font-black tracking-tight text-slate-800 sm:text-4xl">
            Redact PDF
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Permanently cover sensitive
            information in your PDF and
            create a flattened redacted
            copy.
          </p>
        </div>

        {!file ? (
          <section className="mx-auto max-w-3xl rounded-[32px] border border-white/80 bg-[#eef3f8] p-5 shadow-[14px_14px_30px_rgba(163,177,198,0.32),-14px_-14px_30px_rgba(255,255,255,0.9)] sm:p-8">
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() =>
                setDragActive(false)
              }
              onDrop={handleDrop}
              onClick={() =>
                fileInputRef.current?.click()
              }
              className={`cursor-pointer rounded-[26px] border-2 border-dashed p-10 text-center transition sm:p-16 ${
                dragActive
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-slate-300 bg-white/50 hover:border-indigo-400 hover:bg-white/80"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={
                  handleFileChange
                }
                className="hidden"
              />

              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-4xl shadow-[8px_8px_18px_rgba(163,177,198,0.28),-8px_-8px_18px_rgba(255,255,255,0.9)]">
                📄
              </div>

              <h2 className="text-xl font-bold text-slate-800">
                {isLoading
                  ? "Opening PDF..."
                  : "Drop your PDF here"}
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                or click to choose a PDF
                from your device
              </p>

              <div className="mt-6 inline-flex rounded-2xl bg-indigo-600 px-6 py-3 font-bold text-white shadow-[5px_5px_12px_rgba(79,70,229,0.25)]">
                Choose PDF
              </div>

              <p className="mt-5 text-xs text-slate-400">
                Maximum file size: 50 MB
              </p>
            </div>

            {error && (
              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                {error}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-5">
            <div className="flex flex-col gap-4 rounded-[26px] border border-white/80 bg-white/70 p-4 shadow-[10px_10px_22px_rgba(163,177,198,0.28),-10px_-10px_22px_rgba(255,255,255,0.85)] sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-800">
                  {file.name}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {pageCount}{" "}
                  {pageCount === 1
                    ? "page"
                    : "pages"}{" "}
                  ·{" "}
                  {totalRedactions}{" "}
                  {totalRedactions ===
                  1
                    ? "redaction"
                    : "redactions"}{" "}
                  on{" "}
                  {pagesWithRedactions}{" "}
                  {pagesWithRedactions ===
                  1
                    ? "page"
                    : "pages"}
                </p>
              </div>

              <button
                type="button"
                onClick={
                  resetEditor
                }
                disabled={
                  isExporting
                }
                className="rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-600 shadow-[5px_5px_12px_rgba(163,177,198,0.25),-5px_-5px_12px_rgba(255,255,255,0.8)] transition hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Change PDF
              </button>
            </div>

            <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="rounded-[28px] border border-white/80 bg-white/70 p-5 shadow-[10px_10px_24px_rgba(163,177,198,0.28),-10px_-10px_24px_rgba(255,255,255,0.9)]">
                <h2 className="text-lg font-black text-slate-800">
                  Redaction tools
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Draw rectangles over
                  information that should be
                  permanently removed.
                </p>

                <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center gap-3">
                    <span className="h-5 w-5 rounded bg-black" />

                    <div>
                      <p className="text-sm font-bold text-slate-700">
                        Redaction area
                      </p>

                      <p className="text-xs text-slate-500">
                        Drag on the document
                        to add one.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  <button
                    type="button"
                    onClick={
                      clearCurrentPage
                    }
                    disabled={
                      currentRedactions.length ===
                        0 ||
                      isExporting
                    }
                    className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-600 shadow-[5px_5px_12px_rgba(163,177,198,0.24),-5px_-5px_12px_rgba(255,255,255,0.8)] transition hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Clear Current Page
                  </button>

                  <button
                    type="button"
                    onClick={
                      clearAllRedactions
                    }
                    disabled={
                      totalRedactions ===
                        0 ||
                      isExporting
                    }
                    className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-600 shadow-[5px_5px_12px_rgba(163,177,198,0.24),-5px_-5px_12px_rgba(255,255,255,0.8)] transition hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Clear All Redactions
                  </button>
                </div>

                <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
                    Important
                  </p>

                  <p className="mt-2 text-xs leading-5 text-amber-700">
                    Export creates a
                    flattened PDF image.
                    Original text
                    underneath the
                    redaction areas is not
                    retained.
                  </p>
                </div>
              </aside>

              <div className="min-w-0 rounded-[28px] border border-white/80 bg-white/60 p-4 shadow-[10px_10px_24px_rgba(163,177,198,0.28),-10px_-10px_24px_rgba(255,255,255,0.9)] sm:p-6">
                <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-700">
                      Page{" "}
                      {currentPage}{" "}
                      of{" "}
                      {pageCount}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Drag directly over
                      text, images, or other
                      sensitive content.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={
                        goPrevious
                      }
                      disabled={
                        currentPage <=
                          1 ||
                        isExporting
                      }
                      className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-slate-600 shadow-[4px_4px_10px_rgba(163,177,198,0.24),-4px_-4px_10px_rgba(255,255,255,0.8)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ←
                    </button>

                    <button
                      type="button"
                      onClick={
                        goNext
                      }
                      disabled={
                        currentPage >=
                          pageCount ||
                        isExporting
                      }
                      className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-slate-600 shadow-[4px_4px_10px_rgba(163,177,198,0.24),-4px_-4px_10px_rgba(255,255,255,0.8)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      →
                    </button>
                  </div>
                </div>

                <div className="flex justify-center overflow-auto rounded-[24px] bg-slate-200/70 p-4 sm:p-6">
                  <div
                    ref={
                      previewAreaRef
                    }
                    onPointerDown={
                      handlePointerDown
                    }
                    onPointerMove={
                      handlePointerMove
                    }
                    onPointerUp={
                      handlePointerUp
                    }
                    onPointerCancel={() => {
                      setIsDrawing(
                        false,
                      );
                      setDrawStart(
                        null,
                      );
                      setDraftBox(
                        null,
                      );
                    }}
                    className="relative w-fit max-w-full touch-none select-none"
                    style={{
                      cursor:
                        isExporting
                          ? "wait"
                          : "crosshair",
                    }}
                  >
                    <canvas
                      ref={
                        canvasRef
                      }
                      className="block h-auto max-h-[75vh] max-w-full rounded-lg bg-white shadow-[0_8px_24px_rgba(15,23,42,0.16)]"
                    />

                    {currentRedactions.map(
                      (
                        box,
                        index,
                      ) => (
                        <div
                          key={
                            box.id
                          }
                          className="absolute cursor-pointer bg-black/95 ring-2 ring-white"
                          style={{
                            left: `${box.x * 100}%`,
                            top: `${box.y * 100}%`,
                            width: `${box.width * 100}%`,
                            height: `${box.height * 100}%`,
                          }}
                          title="Click to remove this redaction"
                          onPointerDown={(
                            event,
                          ) => {
                            event.stopPropagation();

                            removeRedaction(
                              box.id,
                            );
                          }}
                        >
                          <span className="absolute left-1 top-1 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-black text-black">
                            {index +
                              1}
                          </span>
                        </div>
                      ),
                    )}

                    {draftBox &&
                      draftBox.width >
                        0 &&
                      draftBox.height >
                        0 && (
                        <div
                          className="pointer-events-none absolute bg-black/80 ring-2 ring-white"
                          style={{
                            left: `${draftBox.x * 100}%`,
                            top: `${draftBox.y * 100}%`,
                            width: `${draftBox.width * 100}%`,
                            height: `${draftBox.height * 100}%`,
                          }}
                        />
                      )}

                    {isRendering && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-white/50 backdrop-blur-[2px]">
                        <div className="rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-600 shadow-lg">
                          Rendering page...
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-slate-400">
                    Click an existing black
                    area to remove it.
                    Redactions are applied to
                    the final exported PDF.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      void createRedactedPdf()
                    }
                    disabled={
                      totalRedactions ===
                        0 ||
                      isExporting ||
                      isRendering
                    }
                    className="rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-black text-white shadow-[6px_6px_14px_rgba(79,70,229,0.28)] transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isExporting
                      ? "Creating Redacted PDF..."
                      : "🔒 Export Redacted PDF"}
                  </button>
                </div>

                {error && (
                  <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                    {error}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function dataUrlToUint8Array(
  dataUrl: string,
): Uint8Array {
  const base64 =
    dataUrl.split(",")[1];

  if (!base64) {
    throw new Error(
      "Invalid image data.",
    );
  }

  const binary =
    window.atob(base64);

  const bytes =
    new Uint8Array(
      binary.length,
    );

  for (
    let index = 0;
    index < binary.length;
    index += 1
  ) {
    bytes[index] =
      binary.charCodeAt(index);
  }

  return bytes;
}