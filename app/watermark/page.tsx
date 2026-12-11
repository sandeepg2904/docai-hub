"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type Position =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

const positionLabels: Record<Position, string> = {
  "top-left": "Top Left",
  "top-center": "Top Center",
  "top-right": "Top Right",
  "center-left": "Center Left",
  center: "Center",
  "center-right": "Center Right",
  "bottom-left": "Bottom Left",
  "bottom-center": "Bottom Center",
  "bottom-right": "Bottom Right",
};

export default function AddWatermarkPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [fontSize, setFontSize] = useState(36);
  const [opacity, setOpacity] = useState(0.3);
  const [rotation, setRotation] = useState(45);
  const [position, setPosition] = useState<Position>("center");
  const [color, setColor] = useState("#777777");
  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    return () => {
      // Nothing to clean up currently.
    };
  }, []);

  const resetMessages = () => {
    setError("");
    setSuccess("");
  };

  const handleFile = (selectedFile: File | null) => {
    resetMessages();

    if (!selectedFile) return;

    if (selectedFile.type !== "application/pdf") {
      setError("Please select a valid PDF file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be 50 MB or smaller.");
      return;
    }

    setFile(selectedFile);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files?.[0] ?? null);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);

    handleFile(event.dataTransfer.files?.[0] ?? null);
  };

  const removeFile = () => {
    setFile(null);
    resetMessages();

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const hexToRgb = (hex: string) => {
    const clean = hex.replace("#", "");

    const value =
      clean.length === 3
        ? clean
            .split("")
            .map((char) => char + char)
            .join("")
        : clean;

    const r = parseInt(value.substring(0, 2), 16) / 255;
    const g = parseInt(value.substring(2, 4), 16) / 255;
    const b = parseInt(value.substring(4, 6), 16) / 255;

    return { r, g, b };
  };

  const getPosition = (
    pageWidth: number,
    pageHeight: number,
    textWidth: number,
    textHeight: number,
  ) => {
    const margin = 40;

    switch (position) {
      case "top-left":
        return {
          x: margin,
          y: pageHeight - margin - textHeight,
        };

      case "top-center":
        return {
          x: (pageWidth - textWidth) / 2,
          y: pageHeight - margin - textHeight,
        };

      case "top-right":
        return {
          x: pageWidth - margin - textWidth,
          y: pageHeight - margin - textHeight,
        };

      case "center-left":
        return {
          x: margin,
          y: (pageHeight - textHeight) / 2,
        };

      case "center":
        return {
          x: (pageWidth - textWidth) / 2,
          y: (pageHeight - textHeight) / 2,
        };

      case "center-right":
        return {
          x: pageWidth - margin - textWidth,
          y: (pageHeight - textHeight) / 2,
        };

      case "bottom-left":
        return {
          x: margin,
          y: margin,
        };

      case "bottom-center":
        return {
          x: (pageWidth - textWidth) / 2,
          y: margin,
        };

      case "bottom-right":
        return {
          x: pageWidth - margin - textWidth,
          y: margin,
        };

      default:
        return {
          x: (pageWidth - textWidth) / 2,
          y: (pageHeight - textHeight) / 2,
        };
    }
  };

  const addWatermark = async () => {
    resetMessages();

    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    if (!watermarkText.trim()) {
      setError("Please enter watermark text.");
      return;
    }

    try {
      setProcessing(true);

      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);

      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      const { r, g, b } = hexToRgb(color);

      const pages = pdfDoc.getPages();

      pages.forEach((page) => {
        const { width, height } = page.getSize();

        const text = watermarkText.trim();

        const textWidth = font.widthOfTextAtSize(text, fontSize);
        const textHeight = fontSize;

        const { x, y } = getPosition(
          width,
          height,
          textWidth,
          textHeight,
        );

        page.drawText(text, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(r, g, b),
          opacity,
          rotate: degrees(rotation),
        });
      });

      const pdfBytes = await pdfDoc.save();

      const blob = new Blob([Uint8Array.from(pdfBytes).buffer], {
        type: "application/pdf",
      });

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${file.name.replace(/\.pdf$/i, "")}-watermarked.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        `Watermark added successfully to ${pages.length} ${
          pages.length === 1 ? "page" : "pages"
        }.`,
      );
    } catch (err) {
      console.error(err);
      setError(
        "Unable to add the watermark. Please make sure the PDF is valid and not password protected.",
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <section className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-3xl shadow-[8px_8px_20px_rgba(148,163,184,0.25),-8px_-8px_20px_rgba(255,255,255,0.9)]">
            💧
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Add Watermark
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600 sm:text-lg">
            Add a professional text watermark to every page of your PDF.
          </p>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* Main card */}
          <section className="rounded-[32px] bg-white p-5 shadow-[12px_12px_30px_rgba(148,163,184,0.22),-10px_-10px_25px_rgba(255,255,255,0.95)] sm:p-8">
            {!file ? (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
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
              <div>
                {/* Selected file */}
                <div className="flex flex-col gap-4 rounded-3xl bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                      📄
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-800">
                        {file.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={removeFile}
                    className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-red-500 shadow-sm transition hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>

                {/* Watermark text */}
                <div className="mt-8">
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Watermark Text
                  </label>

                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(event) =>
                      setWatermarkText(event.target.value)
                    }
                    placeholder="Enter watermark text"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  />
                </div>

                {/* Controls */}
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-700">
                      Font Size: {fontSize}px
                    </label>

                    <input
                      type="range"
                      min="10"
                      max="120"
                      value={fontSize}
                      onChange={(event) =>
                        setFontSize(Number(event.target.value))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-700">
                      Opacity: {Math.round(opacity * 100)}%
                    </label>

                    <input
                      type="range"
                      min="0.05"
                      max="1"
                      step="0.05"
                      value={opacity}
                      onChange={(event) =>
                        setOpacity(Number(event.target.value))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-700">
                      Rotation: {rotation}°
                    </label>

                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={rotation}
                      onChange={(event) =>
                        setRotation(Number(event.target.value))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-slate-700">
                      Watermark Color
                    </label>

                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={color}
                        onChange={(event) =>
                          setColor(event.target.value)
                        }
                        className="h-12 w-16 cursor-pointer rounded-xl border-0 bg-transparent"
                      />

                      <span className="text-sm font-medium text-slate-500">
                        {color.toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Position */}
                <div className="mt-7">
                  <label className="mb-3 block text-sm font-bold text-slate-700">
                    Position
                  </label>

                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(positionLabels) as Position[]).map(
                      (item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setPosition(item)}
                          className={`rounded-xl px-2 py-3 text-xs font-semibold transition sm:text-sm ${
                            position === item
                              ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {positionLabels[item]}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                {/* Preview */}
                <div className="mt-8">
                  <p className="mb-3 text-sm font-bold text-slate-700">
                    Preview
                  </p>

                  <div className="flex min-h-[300px] items-center justify-center overflow-hidden rounded-3xl bg-slate-100 p-6">
                    <div
                      className="relative flex aspect-[1/1.414] w-full max-w-[300px] items-center justify-center overflow-hidden rounded-md bg-white shadow-xl"
                      style={{
                        color,
                      }}
                    >
                      <div
                        className="pointer-events-none select-none whitespace-nowrap font-bold"
                        style={{
                          fontSize: `${Math.min(fontSize, 54)}px`,
                          opacity,
                          transform: `rotate(${rotation}deg)`,
                          position:
                            position === "center"
                              ? "absolute"
                              : "absolute",
                          top:
                            position.startsWith("top")
                              ? "18%"
                              : position.startsWith("bottom")
                                ? "78%"
                                : "50%",
                          left:
                            position.endsWith("left")
                              ? "18%"
                              : position.endsWith("right")
                                ? "82%"
                                : "50%",
                          transformOrigin: "center",
                          translate: "-50% -50%",
                        }}
                      >
                        {watermarkText || "CONFIDENTIAL"}
                      </div>

                      <div className="absolute bottom-4 left-0 right-0 text-center text-[9px] text-slate-300">
                        PDF PREVIEW
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action */}
                <button
                  type="button"
                  onClick={addWatermark}
                  disabled={processing}
                  className="mt-8 w-full rounded-2xl bg-blue-600 px-6 py-4 text-base font-bold text-white shadow-[0_12px_25px_rgba(37,99,235,0.25)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {processing
                    ? "Adding Watermark..."
                    : "Add Watermark & Download"}
                </button>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                {error}
              </div>
            )}

            {/* Success */}
            {success && (
              <div className="mt-5 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
                {success}
              </div>
            )}
          </section>

          {/* Info card */}
          <aside className="h-fit rounded-[32px] bg-white p-6 shadow-[12px_12px_30px_rgba(148,163,184,0.18),-10px_-10px_25px_rgba(255,255,255,0.95)]">
            <h2 className="text-xl font-extrabold">
              Add Watermark
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Protect and brand your PDF documents with a custom text
              watermark.
            </p>

            <div className="mt-6 space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-bold">🔒 Document Protection</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Add confidential or internal-use labels.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-bold">🎨 Custom Styling</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Control size, color, opacity and rotation.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-bold">📄 Every Page</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  The watermark is applied to every page automatically.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-bold">⚡ Fast Processing</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Your PDF is processed directly in your browser.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}