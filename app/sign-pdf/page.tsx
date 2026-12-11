 "use client";

import {
  ChangeEvent,
  PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { PDFDocument } from "pdf-lib";

type SignatureMode = "draw" | "type" | "upload";

type SignatureBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const clay =
  "rounded-3xl border border-white/70 bg-white/80 shadow-[10px_10px_24px_rgba(148,163,184,0.22),-8px_-8px_22px_rgba(255,255,255,0.95)] backdrop-blur-xl";

const clayButton =
  "rounded-2xl border border-white/70 bg-white/90 px-5 py-3 font-bold text-slate-700 shadow-[6px_6px_14px_rgba(148,163,184,0.2),-5px_-5px_12px_rgba(255,255,255,0.9)] transition hover:-translate-y-0.5 hover:shadow-[8px_8px_18px_rgba(148,163,184,0.24),-6px_-6px_14px_rgba(255,255,255,0.95)] disabled:cursor-not-allowed disabled:opacity-50";

export default function SignPdfPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const signatureInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selectedPage, setSelectedPage] = useState(1);

  const [mode, setMode] = useState<SignatureMode>("draw");
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [signatureBox, setSignatureBox] = useState<SignatureBox>({
    x: 50,
    y: 50,
    width: 220,
    height: 90,
  });

  const [typedSignature, setTypedSignature] = useState("Your Signature");
  const [fontFamily, setFontFamily] = useState("cursive");
  const [strokeWidth, setStrokeWidth] = useState(3);

  const [dragging, setDragging] = useState(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const [resizing, setResizing] = useState(false);
  const resizeStartRef = useRef({
    pointerX: 0,
    pointerY: 0,
    width: 220,
    height: 90,
  });

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const previewWidth = 700;
  const previewHeight = 920;

  useEffect(() => {
    if (!pdfBytes) return;

    let cancelled = false;

    const loadPdf = async () => {
      try {
        const pdf = await PDFDocument.load(pdfBytes);
        if (!cancelled) {
          setPageCount(pdf.getPageCount());
          setSelectedPage((current) =>
            Math.min(Math.max(current, 1), pdf.getPageCount()),
          );
        }
      } catch {
        if (!cancelled) {
          setError("Unable to read this PDF.");
        }
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
    };
  }, [pdfBytes]);

  useEffect(() => {
    if (!pdfBytes || pageCount === 0) return;

    let cancelled = false;

    const renderPdfPage = async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/legacy/build/pdf.worker.mjs",
          import.meta.url,
        ).toString();

        const loadingTask = pdfjs.getDocument({
          data: pdfBytes,
        });

        const pdf = await loadingTask.promise;

        if (cancelled) return;

        const page = await pdf.getPage(selectedPage);
        const canvas = pdfPreviewCanvasRef.current;

        if (!canvas || cancelled) return;

        const context = canvas.getContext("2d");

        if (!context) return;

        const baseViewport = page.getViewport({ scale: 1 });

        const scale = Math.min(
          previewWidth / baseViewport.width,
          previewHeight / baseViewport.height,
        );

        const viewport = page.getViewport({ scale });

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.style.width = `${Math.ceil(viewport.width)}px`;
        canvas.style.height = `${Math.ceil(viewport.height)}px`;

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: context,
          canvas,
          viewport,
        }).promise;
      } catch (err) {
        if (!cancelled) {
          console.error("Unable to render PDF preview:", err);
          setError("Unable to render the PDF preview.");
        }
      }
    };

    void renderPdfPage();

    return () => {
      cancelled = true;
    };
  }, [pdfBytes, pageCount, selectedPage]);

  useEffect(() => {
    if (mode !== "draw") return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#111827";
    context.lineWidth = strokeWidth;
  }, [mode, strokeWidth]);

  useEffect(() => {
    if (mode !== "type") return;

    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 300;

    const context = canvas.getContext("2d");
    if (!context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "transparent";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#111827";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `italic 150px ${fontFamily}`;
    context.fillText(typedSignature || "Signature", 450, 155);

    setSignatureData(canvas.toDataURL("image/png"));
  }, [mode, typedSignature, fontFamily]);

  const handlePdf = (file: File) => {
    setError("");
    setMessage("");

    if (file.type !== "application/pdf") {
      setError("Please select a PDF file.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("PDF must be 50 MB or smaller.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result;

      if (!(result instanceof ArrayBuffer)) {
        setError("Unable to read the PDF.");
        return;
      }

      setPdfFile(file);
      setPdfBytes(new Uint8Array(result));
      setSignatureData(null);
      setSelectedPage(1);
      setMessage("PDF loaded. Create or upload your signature.");
    };

    reader.onerror = () => {
      setError("Unable to read the PDF.");
    };

    reader.readAsArrayBuffer(file);
  };

  const handlePdfChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) handlePdf(file);
  };

  const handleSignatureUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");

    if (!["image/png", "image/jpeg", "image/jpg"].includes(file.type)) {
      setError("Signature must be PNG, JPG, or JPEG.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Signature image must be 10 MB or smaller.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSignatureData(reader.result);
        setMode("upload");
        setMessage("Signature image loaded.");
      }
    };

    reader.readAsDataURL(file);
  };

  const startDrawing = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    drawingRef.current = true;
    canvas.setPointerCapture(event.pointerId);

    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;

    const context = canvas.getContext("2d");
    if (!context) return;

    context.beginPath();
    context.moveTo(x, y);
  };

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;

    const context = canvas.getContext("2d");
    if (!context) return;

    context.lineTo(x, y);
    context.stroke();
  };

  const finishDrawing = () => {
    if (!drawingRef.current) return;

    drawingRef.current = false;

    const canvas = canvasRef.current;
    if (!canvas) return;

    setSignatureData(canvas.toDataURL("image/png"));
    setMessage("Signature created.");
  };

  const clearDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureData(null);
    setMessage("");
  };

  const selectMode = (nextMode: SignatureMode) => {
    setError("");
    setMode(nextMode);

    if (nextMode === "draw") {
      setSignatureData(null);
    }

    if (nextMode === "type") {
      setSignatureData(null);
    }
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!signatureData) return;

    const currentTarget = event.currentTarget;
    const parent = currentTarget.parentElement;
    if (!parent) return;

    const parentRect = parent.getBoundingClientRect();
    const boxRect = currentTarget.getBoundingClientRect();

    dragOffsetRef.current = {
      x: event.clientX - boxRect.left,
      y: event.clientY - boxRect.top,
    };

    setDragging(true);
    currentTarget.setPointerCapture(event.pointerId);

    if (parentRect.width <= 0 || parentRect.height <= 0) {
      setDragging(false);
    }
  };

  const dragSignature = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;

    const parent = event.currentTarget.parentElement;
    if (!parent) return;

    const parentRect = parent.getBoundingClientRect();

    const nextX =
      event.clientX -
      parentRect.left -
      dragOffsetRef.current.x;

    const nextY =
      event.clientY -
      parentRect.top -
      dragOffsetRef.current.y;

    setSignatureBox((current) => ({
      ...current,
      x: Math.max(
        0,
        Math.min(nextX, previewWidth - current.width),
      ),
      y: Math.max(
        0,
        Math.min(nextY, previewHeight - current.height),
      ),
    }));
  };

  const stopDrag = () => {
    setDragging(false);
  };

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();

    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);

    resizeStartRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      width: signatureBox.width,
      height: signatureBox.height,
    };

    setResizing(true);
  };

  const resizeSignature = (event: PointerEvent<HTMLDivElement>) => {
    if (!resizing) return;

    const start = resizeStartRef.current;
    const deltaX = event.clientX - start.pointerX;
    const deltaY = event.clientY - start.pointerY;

    const aspectRatio = start.width / start.height;

    // Use the larger movement so diagonal resizing feels natural.
    const delta = Math.abs(deltaX) >= Math.abs(deltaY) ? deltaX : deltaY;

    const nextWidth = Math.max(
      80,
      Math.min(500, start.width + delta),
    );

    const nextHeight = nextWidth / aspectRatio;

    setSignatureBox((current) => ({
      ...current,
      width: nextWidth,
      height: Math.max(40, Math.min(260, nextHeight)),
      x: Math.min(current.x, previewWidth - nextWidth),
      y: Math.min(current.y, previewHeight - nextHeight),
    }));
  };

  const stopResize = () => {
    setResizing(false);
  };

  const setSignatureSize = (width: number) => {
    const aspectRatio =
      signatureBox.width / Math.max(signatureBox.height, 1);

    const nextWidth = Math.max(80, Math.min(500, width));
    const nextHeight = nextWidth / aspectRatio;

    setSignatureBox((current) => ({
      ...current,
      width: nextWidth,
      height: Math.min(260, nextHeight),
      x: Math.min(current.x, previewWidth - nextWidth),
      y: Math.min(
        current.y,
        previewHeight - Math.min(260, nextHeight),
      ),
    }));
  };

  const resetSignature = () => {
    setSignatureData(null);
    setMessage("");
    setError("");
  };

  const applySignature = async () => {
    if (!pdfBytes || !pdfFile) {
      setError("Please upload a PDF first.");
      return;
    }

    if (!signatureData) {
      setError("Please create or upload a signature first.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("Preparing signed PDF...");

    try {
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pages = pdfDoc.getPages();

      if (selectedPage < 1 || selectedPage > pages.length) {
        throw new Error("Selected page is invalid.");
      }

      const page = pages[selectedPage - 1];

      const image = await fetch(signatureData).then((response) =>
        response.arrayBuffer(),
      );

      const embeddedImage = signatureData.startsWith(
        "data:image/png",
      )
        ? await pdfDoc.embedPng(image)
        : await pdfDoc.embedJpg(image);

      const pageWidth = page.getWidth();
      const pageHeight = page.getHeight();

      const scaleX = pageWidth / previewWidth;
      const scaleY = pageHeight / previewHeight;

      const pdfWidth = signatureBox.width * scaleX;
      const pdfHeight = signatureBox.height * scaleY;

      const pdfX = signatureBox.x * scaleX;
      const pdfY =
        pageHeight -
        (signatureBox.y + signatureBox.height) * scaleY;

      page.drawImage(embeddedImage, {
        x: pdfX,
        y: pdfY,
        width: pdfWidth,
        height: pdfHeight,
      });

      const outputBytes = await pdfDoc.save();

      const outputBuffer = new ArrayBuffer(outputBytes.byteLength);
      new Uint8Array(outputBuffer).set(outputBytes);

      const blob = new Blob([outputBuffer], {
        type: "application/pdf",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const baseName = pdfFile.name.replace(/\.pdf$/i, "");

      link.href = url;
      link.download = `${baseName}-signed.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setMessage("Signed PDF downloaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create the signed PDF.",
      );
    } finally {
      setBusy(false);
    }
  };

  const removePdf = () => {
    setPdfFile(null);
    setPdfBytes(null);
    setPageCount(0);
    setSelectedPage(1);
    setSignatureData(null);
    setMessage("");
    setError("");
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-sky-100 px-4 py-10 text-slate-800">
      <div className="mx-auto max-w-7xl">
        <section className={`${clay} p-6 sm:p-8`}>
          <div className="mb-8">
            <p className="mb-2 text-sm font-black uppercase tracking-[0.2em] text-sky-600">
              PDF Security & Signing
            </p>

            <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
              Sign PDF
            </h1>

            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500 sm:text-base">
              Add your handwritten, typed, or uploaded signature to any
              page of a PDF. Move and resize the signature before downloading
              the signed document.
            </p>
          </div>

          {!pdfFile ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="group flex min-h-64 w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-sky-200 bg-sky-50/60 p-8 text-center transition hover:border-sky-400 hover:bg-sky-50"
            >
              <div className="mb-4 text-6xl">✍️</div>

              <h2 className="text-xl font-black">
                Upload a PDF
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Click to choose a PDF, maximum 50 MB
              </p>

              <span className="mt-5 rounded-2xl bg-sky-600 px-6 py-3 font-bold text-white shadow-lg">
                Choose PDF
              </span>
            </button>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
              <aside className={`${clay} h-fit p-5`}>
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                      PDF
                    </p>

                    <p className="truncate font-bold">
                      {pdfFile.name}
                    </p>

                    <p className="text-xs text-slate-400">
                      {pageCount} page{pageCount === 1 ? "" : "s"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={removePdf}
                    className="rounded-xl px-3 py-2 text-sm font-bold text-red-500 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>

                <div className="mb-5 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => selectMode("draw")}
                    className={`rounded-2xl px-3 py-3 text-xs font-black ${
                      mode === "draw"
                        ? "bg-sky-600 text-white shadow-lg"
                        : clayButton
                    }`}
                  >
                    Draw
                  </button>

                  <button
                    type="button"
                    onClick={() => selectMode("type")}
                    className={`rounded-2xl px-3 py-3 text-xs font-black ${
                      mode === "type"
                        ? "bg-sky-600 text-white shadow-lg"
                        : clayButton
                    }`}
                  >
                    Type
                  </button>

                  <button
                    type="button"
                    onClick={() => signatureInputRef.current?.click()}
                    className={`rounded-2xl px-3 py-3 text-xs font-black ${
                      mode === "upload"
                        ? "bg-sky-600 text-white shadow-lg"
                        : clayButton
                    }`}
                  >
                    Upload
                  </button>
                </div>

                <input
                  ref={signatureInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  className="hidden"
                  onChange={handleSignatureUpload}
                />

                {signatureData && (
                  <div className="mb-5 rounded-2xl bg-sky-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <label className="text-sm font-black text-slate-700">
                        Signature Size
                      </label>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-sky-600 shadow-sm">
                        {Math.round(signatureBox.width)} px
                      </span>
                    </div>

                    <input
                      type="range"
                      min="80"
                      max="500"
                      step="5"
                      value={Math.round(signatureBox.width)}
                      onChange={(event) =>
                        setSignatureSize(Number(event.target.value))
                      }
                      className="mt-3 w-full accent-sky-600"
                    />

                    <div className="mt-2 flex justify-between text-[11px] font-bold text-slate-400">
                      <span>Small</span>
                      <span>Large</span>
                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      You can also drag the bottom-right handle on the signature preview.
                    </p>
                  </div>
                )}

                {mode === "draw" && (
                  <div>
                    <p className="mb-2 text-sm font-black">
                      Draw signature
                    </p>

                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-inner">
                      <canvas
                        ref={canvasRef}
                        width={900}
                        height={300}
                        className="h-40 w-full touch-none cursor-crosshair"
                        onPointerDown={startDrawing}
                        onPointerMove={draw}
                        onPointerUp={finishDrawing}
                        onPointerCancel={finishDrawing}
                        onPointerLeave={finishDrawing}
                      />
                    </div>

                    <label className="mt-4 block text-xs font-bold text-slate-500">
                      Pen thickness: {strokeWidth}px
                    </label>

                    <input
                      type="range"
                      min="1"
                      max="8"
                      value={strokeWidth}
                      onChange={(event) =>
                        setStrokeWidth(Number(event.target.value))
                      }
                      className="mt-2 w-full"
                    />

                    <button
                      type="button"
                      onClick={clearDrawing}
                      className={`${clayButton} mt-4 w-full text-sm`}
                    >
                      Clear Signature
                    </button>
                  </div>
                )}

                {mode === "type" && (
                  <div>
                    <label className="text-sm font-black">
                      Type signature
                    </label>

                    <input
                      value={typedSignature}
                      onChange={(event) =>
                        setTypedSignature(event.target.value)
                      }
                      placeholder="Your Signature"
                      className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-sky-400"
                    />

                    <label className="mt-4 block text-sm font-black">
                      Signature style
                    </label>

                    <select
                      value={fontFamily}
                      onChange={(event) =>
                        setFontFamily(event.target.value)
                      }
                      className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                    >
                      <option value="cursive">Cursive</option>
                      <option value="serif">Serif</option>
                      <option value="sans-serif">Sans Serif</option>
                    </select>
                  </div>
                )}

                {mode === "upload" && (
                  <div className="rounded-2xl bg-sky-50 p-4 text-sm text-slate-600">
                    <p className="font-black text-slate-800">
                      Upload signature
                    </p>

                    <p className="mt-1">
                      PNG, JPG, and JPEG are supported.
                    </p>

                    <button
                      type="button"
                      onClick={() => signatureInputRef.current?.click()}
                      className={`${clayButton} mt-4 w-full text-sm`}
                    >
                      Choose Signature Image
                    </button>
                  </div>
                )}

                {signatureData && (
                  <button
                    type="button"
                    onClick={resetSignature}
                    className="mt-4 w-full rounded-2xl bg-red-50 px-4 py-3 text-sm font-black text-red-600"
                  >
                    Remove Signature
                  </button>
                )}

                <div className="mt-6 border-t border-slate-200 pt-5">
                  <label className="text-sm font-black">
                    Page
                  </label>

                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedPage <= 1}
                      onClick={() =>
                        setSelectedPage((page) => Math.max(1, page - 1))
                      }
                      className={`${clayButton} px-4`}
                    >
                      ←
                    </button>

                    <div className="flex-1 rounded-2xl bg-slate-100 px-4 py-3 text-center font-black">
                      {selectedPage} / {pageCount}
                    </div>

                    <button
                      type="button"
                      disabled={selectedPage >= pageCount}
                      onClick={() =>
                        setSelectedPage((page) =>
                          Math.min(pageCount, page + 1),
                        )
                      }
                      className={`${clayButton} px-4`}
                    >
                      →
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!signatureData || busy}
                  onClick={applySignature}
                  className="mt-6 w-full rounded-2xl bg-sky-600 px-5 py-4 font-black text-white shadow-xl transition hover:-translate-y-0.5 hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "Creating PDF..." : "Apply & Download PDF"}
                </button>
              </aside>

              <section className={`${clay} min-w-0 p-4 sm:p-6`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-black">Signature Preview</h2>
                    <p className="text-xs text-slate-400">
                      Drag the signature to position it.
                    </p>
                  </div>

                  <span className="rounded-full bg-sky-50 px-4 py-2 text-xs font-black text-sky-600">
                    Page {selectedPage}
                  </span>
                </div>

                <div className="flex justify-center overflow-auto rounded-3xl bg-slate-200/70 p-4">
                  <div
                    className="relative shrink-0 overflow-hidden bg-white shadow-2xl"
                    style={{
                      width: previewWidth,
                      height: previewHeight,
                    }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center bg-white">
                      <canvas
                        ref={pdfPreviewCanvasRef}
                        className="block max-h-full max-w-full bg-white"
                      />
                    </div>

                    {signatureData && (
                      <div
                        className={`absolute touch-none select-none ${
                          resizing
                            ? "cursor-nwse-resize"
                            : dragging
                              ? "cursor-grabbing"
                              : "cursor-grab"
                        }`}
                        style={{
                          left: signatureBox.x,
                          top: signatureBox.y,
                          width: signatureBox.width,
                          height: signatureBox.height,
                        }}
                        onPointerDown={startDrag}
                        onPointerMove={dragSignature}
                        onPointerUp={stopDrag}
                        onPointerCancel={stopDrag}
                        onPointerLeave={stopDrag}
                      >
                        <img
                          src={signatureData}
                          alt="Signature"
                          draggable={false}
                          className="h-full w-full object-contain"
                        />

                        <div className="pointer-events-none absolute inset-0 rounded-xl border-2 border-dashed border-sky-400" />

                        <div
                          role="slider"
                          aria-label="Resize signature"
                          tabIndex={0}
                          className="absolute -bottom-3 -right-3 flex h-7 w-7 cursor-nwse-resize items-center justify-center rounded-full border-2 border-white bg-sky-500 text-[10px] font-black text-white shadow-lg"
                          onPointerDown={startResize}
                          onPointerMove={resizeSignature}
                          onPointerUp={stopResize}
                          onPointerCancel={stopResize}
                          onPointerLeave={stopResize}
                        >
                          ↘
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {error && (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-bold text-red-700">
              {error}
            </div>
          )}

          {message && !error && (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-bold text-emerald-700">
              {message}
            </div>
          )}
        </section>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={handlePdfChange}
        />
      </div>
    </main>
  );
}
