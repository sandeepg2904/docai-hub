"use client";

import {
  ChangeEvent,
  DragEvent,
  useRef,
  useState,
} from "react";

// mammoth does not ship type declarations for its browser bundle.
// @ts-expect-error The browser bundle is a valid runtime module without bundled types.
import mammoth from "mammoth/mammoth.browser";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

type PageSize = "a4" | "letter";
type Orientation = "portrait" | "landscape";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

export default function WordToPdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [html, setHtml] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [pageSize, setPageSize] =
    useState<PageSize>("a4");

  const [orientation, setOrientation] =
    useState<Orientation>("portrait");

  function openFilePicker() {
    inputRef.current?.click();
  }

  function validateFile(selectedFile: File) {
    const isDocx =
      selectedFile.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      /\.docx$/i.test(selectedFile.name);

    if (!isDocx) {
      return "Please select a Microsoft Word (.docx) file.";
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      return "The Word file must be smaller than 25 MB.";
    }

    return null;
  }

  async function loadDocument(selectedFile: File) {
    setError("");
    setMessage("");
    setHtml("");

    const validationError =
      validateFile(selectedFile);

    if (validationError) {
      setError(validationError);
      return;
    }

    setFile(selectedFile);
    setIsLoading(true);

    try {
      const arrayBuffer =
        await selectedFile.arrayBuffer();

      const result =
        await mammoth.convertToHtml(
          {
            arrayBuffer,
          },
          {
            convertImage:
              mammoth.images.inline(
                async (
                  element: {
                    read: (encoding: string) => Promise<string>;
                    contentType: string;
                  }
                ) => {
                  const image =
                    await element.read("base64");

                  return {
                    src: `data:${element.contentType};base64,${image}`,
                  };
                }
              ),
          }
        );

      setHtml(result.value);

      if (result.messages.length > 0) {
        console.info(
          "Word conversion messages:",
          result.messages
        );
      }

      setMessage(
        "Word document loaded successfully. Review the preview before creating the PDF."
      );
    } catch (err) {
      console.error(err);

      setFile(null);
      setHtml("");

      setError(
        "Unable to read this Word document. Please make sure it is a valid .docx file."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile =
      event.target.files?.[0];

    if (selectedFile) {
      void loadDocument(selectedFile);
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
      void loadDocument(droppedFile);
    }
  }

  function clearDocument() {
    setFile(null);
    setHtml("");
    setError("");
    setMessage("");
  }

  /**
   * html2canvas does not understand some modern CSS color
   * functions such as lab() and oklch().
   *
   * Tailwind CSS v4 can generate modern color functions.
   * The application UI is therefore not used directly for
   * the PDF capture.
   *
   * This function creates a completely isolated document
   * containing only the Word preview and safe CSS.
   */
  function createCaptureElement() {
    if (!previewRef.current) {
      throw new Error("Preview element is not available.");
    }

    const source = previewRef.current;

    const wrapper =
      document.createElement("div");

    wrapper.style.position = "fixed";
    wrapper.style.left = "-100000px";
    wrapper.style.top = "0";
    wrapper.style.width =
      orientation === "landscape"
        ? "1100px"
        : "800px";
    wrapper.style.backgroundColor = "#ffffff";
    wrapper.style.color = "#111827";
    wrapper.style.fontFamily =
      "Arial, Helvetica, sans-serif";
    wrapper.style.lineHeight = "1.6";
    wrapper.style.padding = "48px";
    wrapper.style.boxSizing = "border-box";
    wrapper.style.zIndex = "-1";

    const content =
      document.createElement("div");

    content.className =
      "docai-word-capture";

    content.innerHTML =
      source.querySelector(
        ".docai-word-preview"
      )?.innerHTML || "";

    content.style.backgroundColor =
      "#ffffff";

    content.style.color =
      "#111827";

    content.style.fontFamily =
      "Arial, Helvetica, sans-serif";

    content.style.fontSize = "16px";
    content.style.lineHeight = "1.6";
    content.style.width = "100%";
    content.style.boxSizing = "border-box";

    const safeStyle =
      document.createElement("style");

    safeStyle.textContent = `
      .docai-word-capture {
        background: #ffffff;
        color: #111827;
        font-family: Arial, Helvetica, sans-serif;
        font-size: 16px;
        line-height: 1.6;
        box-sizing: border-box;
      }

      .docai-word-capture *,
      .docai-word-capture *::before,
      .docai-word-capture *::after {
        box-sizing: border-box;
      }

      .docai-word-capture h1 {
        margin-top: 0;
        margin-bottom: 20px;
        font-size: 32px;
        font-weight: 700;
        line-height: 1.2;
        color: #111827;
      }

      .docai-word-capture h2 {
        margin-top: 28px;
        margin-bottom: 12px;
        font-size: 25px;
        font-weight: 700;
        line-height: 1.3;
        color: #111827;
      }

      .docai-word-capture h3 {
        margin-top: 24px;
        margin-bottom: 10px;
        font-size: 20px;
        font-weight: 700;
        line-height: 1.3;
        color: #111827;
      }

      .docai-word-capture h4,
      .docai-word-capture h5,
      .docai-word-capture h6 {
        color: #111827;
      }

      .docai-word-capture p {
        margin-top: 0;
        margin-bottom: 14px;
        font-size: 16px;
        color: #111827;
      }

      .docai-word-capture ul,
      .docai-word-capture ol {
        margin-top: 10px;
        margin-bottom: 18px;
        padding-left: 30px;
      }

      .docai-word-capture li {
        margin-bottom: 6px;
      }

      .docai-word-capture img {
        display: block;
        max-width: 100%;
        height: auto;
        margin-top: 12px;
        margin-bottom: 18px;
      }

      .docai-word-capture table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 16px;
        margin-bottom: 20px;
        color: #111827;
      }

      .docai-word-capture td,
      .docai-word-capture th {
        border: 1px solid #cbd5e1;
        padding: 8px;
        text-align: left;
        color: #111827;
        background: #ffffff;
      }

      .docai-word-capture strong {
        font-weight: 700;
      }

      .docai-word-capture em {
        font-style: italic;
      }

      .docai-word-capture a {
        color: #1d4ed8;
        text-decoration: underline;
      }

      .docai-word-capture blockquote {
        margin: 16px 0;
        padding-left: 16px;
        border-left: 4px solid #cbd5e1;
        color: #374151;
      }

      .docai-word-capture pre {
        white-space: pre-wrap;
        font-family: Arial, Helvetica, sans-serif;
        background: #f8fafc;
        color: #111827;
        padding: 12px;
        border: 1px solid #e2e8f0;
      }

      .docai-word-capture hr {
        border: 0;
        border-top: 1px solid #cbd5e1;
        margin: 20px 0;
      }
    `;

    wrapper.appendChild(safeStyle);
    wrapper.appendChild(content);

    document.body.appendChild(wrapper);

    return wrapper;
  }

  /**
   * Remove modern CSS color functions from the cloned
   * capture document by replacing computed colors with
   * browser-resolved RGB values.
   */
  function sanitizeCaptureStyles(
    captureRoot: HTMLElement
  ) {
    const elements = [
      captureRoot,
      ...Array.from(
        captureRoot.querySelectorAll<HTMLElement>("*")
      ),
    ];

    const colorProperties = [
      "color",
      "backgroundColor",
      "borderTopColor",
      "borderRightColor",
      "borderBottomColor",
      "borderLeftColor",
      "outlineColor",
      "textDecorationColor",
      "columnRuleColor",
      "fill",
      "stroke",
    ] as const;

    for (const element of elements) {
      const computed =
        window.getComputedStyle(element);

      for (const property of colorProperties) {
        const value =
          computed[property];

        if (
          value &&
          !value.includes("lab(") &&
          !value.includes("lch(") &&
          !value.includes("oklab(") &&
          !value.includes("oklch(")
        ) {
          element.style[property] = value;
        }
      }

      // Explicitly prevent unsupported box shadows
      // from entering the html2canvas parser.
      element.style.boxShadow = "none";
      element.style.textShadow = "none";
    }
  }

  async function createPdf() {
    if (!previewRef.current || !html) {
      setError(
        "Please upload a Word document first."
      );
      return;
    }

    setError("");
    setMessage(
      "Preparing your document for PDF conversion..."
    );
    setIsCreating(true);

    let captureElement:
      | HTMLDivElement
      | null = null;

    try {
      captureElement =
        createCaptureElement();

      // Allow images and layout to finish rendering.
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      });

      const images =
        Array.from(
          captureElement.querySelectorAll("img")
        );

      await Promise.all(
        images.map(
          (image) =>
            new Promise<void>((resolve) => {
              if (image.complete) {
                resolve();
                return;
              }

              image.onload = () => resolve();
              image.onerror = () => resolve();
            })
        )
      );

      sanitizeCaptureStyles(
        captureElement
      );

      const canvas =
        await html2canvas(
          captureElement,
          {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            logging: false,
            removeContainer: true,
            imageTimeout: 15000,
          }
        );

      const orientationValue =
        orientation === "landscape"
          ? "landscape"
          : "portrait";

      const pdf = new jsPDF({
        orientation: orientationValue,
        unit: "mm",
        format: pageSize,
        compress: true,
      });

      const pageWidth =
        pdf.internal.pageSize.getWidth();

      const pageHeight =
        pdf.internal.pageSize.getHeight();

      const margin = 12;

      const usableWidth =
        pageWidth - margin * 2;

      const usableHeight =
        pageHeight - margin * 2;

      const imageWidth =
        usableWidth;

      const imageHeight =
        (canvas.height / canvas.width) *
        imageWidth;

      const imageData =
        canvas.toDataURL(
          "image/jpeg",
          0.95
        );

      let remainingHeight =
        imageHeight;

      let sourceY = 0;

      while (remainingHeight > 0) {
        if (sourceY > 0) {
          pdf.addPage(
            pageSize,
            orientationValue
          );
        }

        const pageImageHeight =
          Math.min(
            usableHeight,
            remainingHeight
          );

        const sourceHeight =
          Math.max(
            1,
            Math.floor(
              (pageImageHeight /
                imageHeight) *
                canvas.height
            )
          );

        const pageCanvas =
          document.createElement(
            "canvas"
          );

        pageCanvas.width =
          canvas.width;

        pageCanvas.height =
          sourceHeight;

        const context =
          pageCanvas.getContext("2d");

        if (!context) {
          throw new Error(
            "Unable to create PDF page."
          );
        }

        context.fillStyle =
          "#ffffff";

        context.fillRect(
          0,
          0,
          pageCanvas.width,
          pageCanvas.height
        );

        context.drawImage(
          canvas,
          0,
          sourceY,
          canvas.width,
          sourceHeight,
          0,
          0,
          canvas.width,
          sourceHeight
        );

        const pageImage =
          pageCanvas.toDataURL(
            "image/jpeg",
            0.95
          );

        pdf.addImage(
          pageImage,
          "JPEG",
          margin,
          margin,
          imageWidth,
          pageImageHeight,
          undefined,
          "FAST"
        );

        remainingHeight -=
          pageImageHeight;

        sourceY += sourceHeight;
      }

      const baseName =
        file?.name
          .replace(/\.docx$/i, "")
          .replace(/[^\w\- ]/g, "")
          .trim() ||
        "document";

      pdf.save(
        `${baseName}.pdf`
      );

      setMessage(
        "PDF created successfully and downloaded."
      );
    } catch (err) {
      console.error(
        "Word to PDF error:",
        err
      );

      setError(
        "Something went wrong while creating the PDF. Please try again."
      );

      setMessage("");
    } finally {
      if (captureElement) {
        captureElement.remove();
      }

      setIsCreating(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-white via-blue-50 to-indigo-50">
        <div className="mx-auto max-w-6xl px-6 py-14 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-3xl shadow-sm">
            📝
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Word to PDF Converter
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-slate-600">
            Convert Word documents into professional PDF
            files with a clean and easy workflow.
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
              Drop your Word document here
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              or choose a .docx file from your computer
            </p>

            <button
              type="button"
              onClick={openFilePicker}
              className="mt-6 rounded-xl bg-blue-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
            >
              Choose Word File
            </button>

            <input
              ref={inputRef}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="hidden"
            />

            <p className="mt-4 text-xs text-slate-400">
              DOCX only • Maximum 25 MB
            </p>
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <div className="mt-6 rounded-2xl border border-blue-100 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />

            <p className="mt-4 font-semibold text-slate-700">
              Reading your Word document...
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
            ⚠️ {error}
          </div>
        )}

        {/* Message */}
        {message &&
          !error &&
          !isLoading && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-700">
              ✓ {message}
            </div>
          )}

        {/* Document */}
        {file && html && (
          <div className="mt-8">
            {/* File header */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl">
                  📝
                </div>

                <div className="min-w-0">
                  <h2
                    className="truncate font-bold text-slate-900"
                    title={file.name}
                  >
                    {file.name}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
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
                onClick={clearDocument}
                className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50"
              >
                Remove File
              </button>
            </div>

            {/* Settings */}
            <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-xl font-extrabold text-slate-900">
                PDF Settings
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Choose the format for your PDF.
              </p>

              <div className="mt-7 grid gap-6 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Page Size
                  </label>

                  <select
                    value={pageSize}
                    onChange={(event) =>
                      setPageSize(
                        event.target.value as PageSize
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                  >
                    <option value="a4">
                      A4
                    </option>

                    <option value="letter">
                      Letter
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Orientation
                  </label>

                  <select
                    value={orientation}
                    onChange={(event) =>
                      setOrientation(
                        event.target.value as Orientation
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                  >
                    <option value="portrait">
                      Portrait
                    </option>

                    <option value="landscape">
                      Landscape
                    </option>
                  </select>
                </div>
              </div>
            </div>

            {/* Preview */}
            <div className="mt-6 rounded-3xl border border-slate-200 bg-slate-100 p-4 shadow-sm sm:p-8">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Document Preview
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Review the converted document before downloading.
                  </p>
                </div>

                <span className="hidden rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-500 shadow-sm sm:block">
                  {pageSize.toUpperCase()} •{" "}
                  {orientation}
                </span>
              </div>

              <div className="overflow-auto rounded-2xl bg-slate-200 p-4">
                <div
                  ref={previewRef}
                  className={`mx-auto min-h-[800px] bg-white p-12 text-slate-900 shadow-xl ${
                    orientation === "landscape"
                      ? "max-w-[1100px]"
                      : "max-w-[800px]"
                  }`}
                  style={{
                    fontFamily:
                      "Arial, Helvetica, sans-serif",
                    lineHeight: 1.6,
                    backgroundColor:
                      "#ffffff",
                    color: "#111827",
                  }}
                >
                  <div
                    className="docai-word-preview"
                    style={{
                      backgroundColor:
                        "#ffffff",
                      color: "#111827",
                      fontFamily:
                        "Arial, Helvetica, sans-serif",
                    }}
                  >
                    <style>
                      {`
                        .docai-word-preview {
                          background: #ffffff;
                          color: #111827;
                          font-family: Arial, Helvetica, sans-serif;
                          font-size: 16px;
                          line-height: 1.6;
                        }

                        .docai-word-preview h1 {
                          margin-top: 0;
                          margin-bottom: 20px;
                          font-size: 32px;
                          font-weight: 700;
                          line-height: 1.2;
                          color: #111827;
                        }

                        .docai-word-preview h2 {
                          margin-top: 28px;
                          margin-bottom: 12px;
                          font-size: 25px;
                          font-weight: 700;
                          line-height: 1.3;
                          color: #111827;
                        }

                        .docai-word-preview h3 {
                          margin-top: 24px;
                          margin-bottom: 10px;
                          font-size: 20px;
                          font-weight: 700;
                          line-height: 1.3;
                          color: #111827;
                        }

                        .docai-word-preview p {
                          margin-top: 0;
                          margin-bottom: 14px;
                          font-size: 16px;
                          color: #111827;
                        }

                        .docai-word-preview ul,
                        .docai-word-preview ol {
                          margin-top: 10px;
                          margin-bottom: 18px;
                          padding-left: 30px;
                        }

                        .docai-word-preview li {
                          margin-bottom: 6px;
                        }

                        .docai-word-preview img {
                          display: block;
                          max-width: 100%;
                          height: auto;
                          margin-top: 12px;
                          margin-bottom: 18px;
                        }

                        .docai-word-preview table {
                          width: 100%;
                          border-collapse: collapse;
                          margin-top: 16px;
                          margin-bottom: 20px;
                        }

                        .docai-word-preview td,
                        .docai-word-preview th {
                          border: 1px solid #cbd5e1;
                          padding: 8px;
                          text-align: left;
                          color: #111827;
                          background: #ffffff;
                        }

                        .docai-word-preview strong {
                          font-weight: 700;
                        }

                        .docai-word-preview em {
                          font-style: italic;
                        }
                      `}
                    </style>

                    <div
                      dangerouslySetInnerHTML={{
                        __html: html,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Convert */}
            <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Ready to Convert?
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Your Word document will be converted into a PDF.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={createPdf}
                  disabled={isCreating}
                  className="rounded-xl bg-blue-600 px-7 py-4 font-extrabold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isCreating
                    ? "Creating PDF..."
                    : "Convert to PDF →"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Privacy */}
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <span className="text-xl">
            🔒
          </span>

          <div>
            <h3 className="font-bold text-blue-900">
              Browser-based conversion
            </h3>

            <p className="mt-1 text-sm leading-6 text-blue-800/80">
              Your document is processed locally in the browser
              for this conversion workflow. No external Word
              conversion service is required.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}