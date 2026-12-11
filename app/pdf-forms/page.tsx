"use client";

import {
  ChangeEvent,
  DragEvent,
  MouseEvent as ReactMouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  PDFDocument,
  PDFPage,
  PDFTextField,
  rgb,
  StandardFonts,
} from "pdf-lib";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type FieldType = "text" | "checkbox" | "date";

type FormFieldItem = {
  id: string;
  type: FieldType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  value?: string;
  checked?: boolean;
  page?: number;
};

type SignatureMode = "draw" | "type" | "upload";

type Signature = {
  dataUrl: string;
  width: number;
  height: number;
};

type SignaturePlacement = {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export default function PdfFormsPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const signatureInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selectedPage, setSelectedPage] = useState(1);

  const [pageWidth, setPageWidth] = useState(595);
  const [pageHeight, setPageHeight] = useState(842);

  const [fields, setFields] = useState<FormFieldItem[]>([]);

  const [signature, setSignature] = useState<Signature | null>(null);

  const [signatureMode, setSignatureMode] =
    useState<SignatureMode>("draw");

  const [typedSignature, setTypedSignature] =
    useState("Your Signature");

  const [signaturePlacement, setSignaturePlacement] =
    useState<SignaturePlacement>({
      page: 1,
      x: 40,
      y: 80,
      width: 180,
      height: 70,
    });

  const [isDrawing, setIsDrawing] = useState(false);
  const [drawingStarted, setDrawingStarted] = useState(false);

  const [draggingSignature, setDraggingSignature] =
    useState(false);

  const [dragOffset, setDragOffset] = useState({
    x: 0,
    y: 0,
  });

  const [draggingFieldId, setDraggingFieldId] =
    useState<string | null>(null);

  const [fieldDragOffset, setFieldDragOffset] = useState({
    x: 0,
    y: 0,
  });

  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showSignaturePanel, setShowSignaturePanel] =
    useState(false);

  const [showFieldPanel, setShowFieldPanel] =
    useState(false);

  const resetMessages = () => {
    setError("");
    setSuccess("");
  };

  /*
   * ---------------------------------------------------------
   * PDF UPLOAD
   * ---------------------------------------------------------
   */

  const loadPdf = async (selectedFile: File) => {
    resetMessages();

    if (selectedFile.type !== "application/pdf") {
      setError("Please select a valid PDF file.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("PDF size must be 50 MB or smaller.");
      return;
    }

    try {
      const bytes = await selectedFile.arrayBuffer();

      const pdf = await PDFDocument.load(bytes);

      const pages = pdf.getPages();

      if (!pages.length) {
        setError("The PDF does not contain any pages.");
        return;
      }

      const firstPage = pages[0];

      const { width, height } = firstPage.getSize();

      setFile(selectedFile);
      setPageCount(pages.length);
      setSelectedPage(1);
      setPageWidth(width);
      setPageHeight(height);

      setFields([]);

      setSignature(null);

      setSignaturePlacement({
        page: 1,
        x: Math.max(20, width / 2 - 90),
        y: Math.max(40, height - 150),
        width: 180,
        height: 70,
      });
    } catch (err) {
      console.error(err);

      setError(
        "Unable to read this PDF. The file may be damaged or password protected.",
      );
    }
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      loadPdf(selectedFile);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    setDragActive(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      loadPdf(droppedFile);
    }
  };

  const removeFile = () => {
    setFile(null);
    setPageCount(0);
    setSelectedPage(1);
    setFields([]);
    setSignature(null);
    resetMessages();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  /*
   * ---------------------------------------------------------
   * PAGE SELECTION
   * ---------------------------------------------------------
   */

  const changePage = async (pageNumber: number) => {
    if (!file) return;

    try {
      const bytes = await file.arrayBuffer();

      const pdf = await PDFDocument.load(bytes);

      const page = pdf.getPages()[pageNumber - 1];

      if (!page) return;

      const { width, height } = page.getSize();

      setSelectedPage(pageNumber);
      setPageWidth(width);
      setPageHeight(height);
    } catch {
      setError("Unable to read the selected page.");
    }
  };

  /*
   * ---------------------------------------------------------
   * RENDER REAL PDF PAGE PREVIEW
   * ---------------------------------------------------------
   */

  useEffect(() => {
    let cancelled = false;

    const renderPdfPage = async () => {
      const canvas = pdfPreviewCanvasRef.current;

      if (!canvas || !file || !pageCount) {
        return;
      }

      try {
        const bytes = new Uint8Array(await file.arrayBuffer());

        // PDF.js must be loaded only in the browser. Importing it at module
        // scope makes Next.js evaluate DOMMatrix on the server.
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

        // PDF.js 6 requires an explicit worker source in the browser.
        // Resolve the worker from the installed pdfjs-dist package so no
        // external CDN or server-side DOM APIs are required.
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/legacy/build/pdf.worker.mjs",
          import.meta.url,
        ).toString();

        const loadingTask = pdfjs.getDocument({
          data: bytes,
        });

        const pdf = await loadingTask.promise;

        if (cancelled) {
          return;
        }

        const page = await pdf.getPage(selectedPage);

        if (cancelled) {
          return;
        }

        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.max(1.5, 1200 / baseViewport.width);
        const viewport = page.getViewport({ scale });

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        const context = canvas.getContext("2d");

        if (!context) {
          return;
        }

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: context,
          canvas,
          viewport,
        }).promise;
      } catch (err) {
        console.error("Unable to render PDF preview:", err);
      }
    };

    void renderPdfPage();

    return () => {
      cancelled = true;
    };
  }, [file, pageCount, selectedPage]);

  /*
   * ---------------------------------------------------------
   * ADD FORM FIELD
   * ---------------------------------------------------------
   */

  const addField = (type: FieldType) => {
    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    resetMessages();

    const id =
      `${type}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`;

    const fieldNumber =
      fields.filter((field) => field.type === type).length + 1;

    let fieldWidth = 220;
    let fieldHeight = 42;

    if (type === "checkbox") {
      fieldWidth = 28;
      fieldHeight = 28;
    }

    const newField: FormFieldItem = {
      id,
      type,
      name: `${type}_field_${fieldNumber}`,
      x: Math.max(20, pageWidth / 2 - fieldWidth / 2),
      y: Math.max(20, pageHeight / 2 - fieldHeight / 2),
      width: fieldWidth,
      height: fieldHeight,
      value: "",
      checked: false,
    };

    setFields((previous) => [...previous, newField]);

    setShowFieldPanel(false);
  };

  const removeField = (id: string) => {
    setFields((previous) =>
      previous.filter((field) => field.id !== id),
    );
  };

  const updateField = (
    id: string,
    updates: Partial<FormFieldItem>,
  ) => {
    setFields((previous) =>
      previous.map((field) =>
        field.id === id
          ? {
              ...field,
              ...updates,
            }
          : field,
      ),
    );
  };

  /*
   * ---------------------------------------------------------
   * SIGNATURE DRAWING
   * ---------------------------------------------------------
   */

  const prepareCanvas = () => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const context = canvas.getContext("2d");

    if (!context) return;

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height,
    );

    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#111827";
  };

  useEffect(() => {
    prepareCanvas();
  }, [signatureMode]);

  const getCanvasPosition = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ) => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return {
        x: 0,
        y: 0,
      };
    }

    const rect = canvas.getBoundingClientRect();

    return {
      x:
        ((event.clientX - rect.left) / rect.width) *
        canvas.width,

      y:
        ((event.clientY - rect.top) / rect.height) *
        canvas.height,
    };
  };

  const startDrawing = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ) => {
    if (signatureMode !== "draw") return;

    const canvas = canvasRef.current;

    const context = canvas?.getContext("2d");

    if (!canvas || !context) return;

    const position = getCanvasPosition(event);

    context.beginPath();

    context.moveTo(position.x, position.y);

    setIsDrawing(true);
    setDrawingStarted(true);
  };

  const draw = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ) => {
    if (!isDrawing || signatureMode !== "draw") return;

    const canvas = canvasRef.current;

    const context = canvas?.getContext("2d");

    if (!canvas || !context) return;

    const position = getCanvasPosition(event);

    context.lineTo(position.x, position.y);

    context.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;

    setIsDrawing(false);
  };

  const clearSignature = () => {
    prepareCanvas();

    setDrawingStarted(false);
    setSignature(null);
  };

  const saveDrawnSignature = () => {
    const canvas = canvasRef.current;

    if (!canvas || !drawingStarted) {
      setError("Please draw your signature first.");
      return;
    }

    const dataUrl = canvas.toDataURL("image/png");

    setSignature({
      dataUrl,
      width: canvas.width,
      height: canvas.height,
    });

    setSignaturePlacement((previous) => ({
      ...previous,
      page: selectedPage,
    }));

    setSuccess("Signature created successfully.");

    setShowSignaturePanel(false);
  };

  /*
   * ---------------------------------------------------------
   * TYPED SIGNATURE
   * ---------------------------------------------------------
   */

  const createTypedSignature = () => {
    if (!typedSignature.trim()) {
      setError("Please enter your signature name.");
      return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = 900;
    canvas.height = 260;

    const context = canvas.getContext("2d");

    if (!context) {
      setError("Unable to create signature.");
      return;
    }

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height,
    );

    context.fillStyle = "#111827";

    context.font =
      "italic 110px cursive";

    context.textBaseline = "middle";

    context.fillText(
      typedSignature.trim(),
      30,
      135,
    );

    const dataUrl = canvas.toDataURL("image/png");

    setSignature({
      dataUrl,
      width: canvas.width,
      height: canvas.height,
    });

    setSignaturePlacement((previous) => ({
      ...previous,
      page: selectedPage,
    }));

    setSuccess("Typed signature created successfully.");

    setShowSignaturePanel(false);
  };

  /*
   * ---------------------------------------------------------
   * UPLOAD SIGNATURE
   * ---------------------------------------------------------
   */

  const handleSignatureUpload = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const uploadedFile = event.target.files?.[0];

    if (!uploadedFile) return;

    if (
      ![
        "image/png",
        "image/jpeg",
      ].includes(uploadedFile.type)
    ) {
      setError(
        "Please upload a PNG, JPG, or JPEG signature image.",
      );

      return;
    }

    if (uploadedFile.size > 10 * 1024 * 1024) {
      setError(
        "Signature image must be 10 MB or smaller.",
      );

      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const dataUrl = reader.result;

      if (typeof dataUrl !== "string") {
        setError("Unable to read the signature image.");
        return;
      }

      const image = new Image();

      image.onload = () => {
        setSignature({
          dataUrl,
          width: image.width,
          height: image.height,
        });

        setSignaturePlacement((previous) => ({
          ...previous,
          page: selectedPage,
        }));

        setSuccess(
          "Signature image uploaded successfully.",
        );

        setShowSignaturePanel(false);
      };

      image.onerror = () => {
        setError("Unable to read the signature image.");
      };

      image.src = dataUrl;
    };

    reader.readAsDataURL(uploadedFile);
  };

  /*
   * ---------------------------------------------------------
   * SIGNATURE DRAGGING
   * ---------------------------------------------------------
   */

  const startSignatureDrag = (
    event: ReactMouseEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();

    if (signaturePlacement.page !== selectedPage) {
      setSignaturePlacement((previous) => ({
        ...previous,
        page: selectedPage,
      }));
    }

    const preview = event.currentTarget.parentElement;

    if (!preview) return;

    const rect = preview.getBoundingClientRect();

    const scaleX = pageWidth / rect.width;
    const scaleY = pageHeight / rect.height;

    setDragOffset({
      x:
        (event.clientX - rect.left) * scaleX -
        signaturePlacement.x,

      y:
        (event.clientY - rect.top) * scaleY -
        (pageHeight -
          signaturePlacement.y -
          signaturePlacement.height),
    });

    setDraggingSignature(true);
  };

  useEffect(() => {
    if (!draggingSignature) return;

    const handleMove = (event: MouseEvent) => {
      const preview = document.querySelector(
        "[data-pdf-preview='true']",
      ) as HTMLElement | null;

      if (!preview) return;

      const rect = preview.getBoundingClientRect();

      const scaleX = pageWidth / rect.width;
      const scaleY = pageHeight / rect.height;

      const newX =
        (event.clientX - rect.left) * scaleX -
        dragOffset.x;

      const topPosition =
        (event.clientY - rect.top) * scaleY -
        dragOffset.y;

      const newY =
        pageHeight -
        topPosition -
        signaturePlacement.height;

      setSignaturePlacement((previous) => ({
        ...previous,
        x: Math.max(
          0,
          Math.min(
            pageWidth - previous.width,
            newX,
          ),
        ),

        y: Math.max(
          0,
          Math.min(
            pageHeight - previous.height,
            newY,
          ),
        ),
      }));
    };

    const handleUp = () => {
      setDraggingSignature(false);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);

    return () => {
      window.removeEventListener(
        "mousemove",
        handleMove,
      );

      window.removeEventListener(
        "mouseup",
        handleUp,
      );
    };
  }, [
    draggingSignature,
    dragOffset,
    pageWidth,
    pageHeight,
    signaturePlacement.height,
  ]);

  /*
   * ---------------------------------------------------------
   * FIELD DRAGGING
   * ---------------------------------------------------------
   */

  const startFieldDrag = (
    event: ReactMouseEvent<HTMLDivElement>,
    field: FormFieldItem,
  ) => {
    event.preventDefault();

    const preview = event.currentTarget.parentElement;

    if (!preview) return;

    const rect = preview.getBoundingClientRect();

    const scaleX = pageWidth / rect.width;
    const scaleY = pageHeight / rect.height;

    setFieldDragOffset({
      x:
        (event.clientX - rect.left) * scaleX -
        field.x,

      y:
        (event.clientY - rect.top) * scaleY -
        (pageHeight -
          field.y -
          field.height),
    });

    setDraggingFieldId(field.id);
  };

  useEffect(() => {
    if (!draggingFieldId) return;

    const handleMove = (event: MouseEvent) => {
      const preview = document.querySelector(
        "[data-pdf-preview='true']",
      ) as HTMLElement | null;

      if (!preview) return;

      const field = fields.find(
        (item) => item.id === draggingFieldId,
      );

      if (!field) return;

      const rect = preview.getBoundingClientRect();

      const scaleX = pageWidth / rect.width;
      const scaleY = pageHeight / rect.height;

      const newX =
        (event.clientX - rect.left) * scaleX -
        fieldDragOffset.x;

      const topPosition =
        (event.clientY - rect.top) * scaleY -
        fieldDragOffset.y;

      const newY =
        pageHeight -
        topPosition -
        field.height;

      updateField(field.id, {
        x: Math.max(
          0,
          Math.min(
            pageWidth - field.width,
            newX,
          ),
        ),

        y: Math.max(
          0,
          Math.min(
            pageHeight - field.height,
            newY,
          ),
        ),
      });
    };

    const handleUp = () => {
      setDraggingFieldId(null);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);

    return () => {
      window.removeEventListener(
        "mousemove",
        handleMove,
      );

      window.removeEventListener(
        "mouseup",
        handleUp,
      );
    };
  }, [
    draggingFieldId,
    fieldDragOffset,
    fields,
    pageWidth,
    pageHeight,
  ]);

  /*
   * ---------------------------------------------------------
   * SIGNATURE SIZE
   * ---------------------------------------------------------
   */

  const changeSignatureWidth = (value: number) => {
    if (!signature) return;

    const safeWidth = Math.max(
      60,
      Math.min(pageWidth - signaturePlacement.x, value),
    );

    const ratio =
      signature.height / signature.width;

    const newHeight = safeWidth * ratio;

    setSignaturePlacement((previous) => ({
      ...previous,
      width: safeWidth,
      height: Math.min(
        pageHeight - previous.y,
        newHeight,
      ),
    }));
  };

  /*
   * ---------------------------------------------------------
   * EXPORT PDF
   * ---------------------------------------------------------
   */

  const createPdf = async () => {
    resetMessages();

    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }

    try {
      setProcessing(true);

      const bytes = await file.arrayBuffer();

      const pdf = await PDFDocument.load(bytes);

      const pages = pdf.getPages();

      const form = pdf.getForm();

      /*
       * Add form fields
       */

      for (const field of fields) {
        const page = pages[
          field.page ? field.page - 1 : selectedPage - 1
        ];

        if (!page) continue;

        const pdfY =
          page.getHeight() -
          field.y -
          field.height;

        if (field.type === "text") {
          const textField =
            form.createTextField(field.name);

          textField.setText(field.value || "");

          textField.addToPage(page, {
            x: field.x,
            y: pdfY,
            width: field.width,
            height: field.height,

            borderWidth: 1,

            borderColor: rgb(
              0.55,
              0.65,
              0.75,
            ),

            backgroundColor: rgb(
              0.97,
              0.98,
              1,
            ),

            textColor: rgb(
              0.1,
              0.15,
              0.2,
            ),

            font: await pdf.embedFont(
              StandardFonts.Helvetica,
            ),
          });

          continue;
        }

        if (field.type === "checkbox") {
          const checkbox =
            form.createCheckBox(field.name);

          if (field.checked) {
            checkbox.check();
          }

          checkbox.addToPage(page, {
            x: field.x,
            y: pdfY,
            width: field.width,
            height: field.height,

            borderWidth: 1,

            borderColor: rgb(
              0.35,
              0.45,
              0.6,
            ),

            backgroundColor: rgb(
              1,
              1,
              1,
            ),
          });

          continue;
        }

        if (field.type === "date") {
          const dateField =
            form.createTextField(field.name);

          dateField.setText(field.value || "");

          dateField.addToPage(page, {
            x: field.x,
            y: pdfY,
            width: field.width,
            height: field.height,

            borderWidth: 1,

            borderColor: rgb(
              0.55,
              0.65,
              0.75,
            ),

            backgroundColor: rgb(
              0.97,
              0.98,
              1,
            ),

            textColor: rgb(
              0.1,
              0.15,
              0.2,
            ),

            font: await pdf.embedFont(
              StandardFonts.Helvetica,
            ),
          });
        }
      }

      /*
       * Add signature image
       */

      if (signature) {
        const signaturePage =
          pages[signaturePlacement.page - 1];

        if (signaturePage) {
          let embeddedImage;

          if (
            signature.dataUrl.startsWith(
              "data:image/png",
            )
          ) {
            embeddedImage =
              await pdf.embedPng(
                signature.dataUrl,
              );
          } else {
            embeddedImage =
              await pdf.embedJpg(
                signature.dataUrl,
              );
          }

          signaturePage.drawImage(
            embeddedImage,
            {
              x: signaturePlacement.x,

              y: signaturePlacement.y,

              width:
                signaturePlacement.width,

              height:
                signaturePlacement.height,

              opacity: 1,
            },
          );
        }
      }

      const outputBytes = await pdf.save();

      const outputBuffer = new ArrayBuffer(
        outputBytes.byteLength,
      );

      new Uint8Array(outputBuffer).set(outputBytes);

      const blob = new Blob(
        [outputBuffer],
        {
          type: "application/pdf",
        },
      );

      const url =
        URL.createObjectURL(blob);

      const link =
        document.createElement("a");

      link.href = url;

      link.download =
        `${file.name.replace(
          /\.pdf$/i,
          "",
        )}-form.pdf`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      URL.revokeObjectURL(url);

      setSuccess(
        "PDF form created successfully and downloaded.",
      );
    } catch (err) {
      console.error(err);

      setError(
        "Unable to create the PDF form. Please make sure the PDF is valid and not password protected.",
      );
    } finally {
      setProcessing(false);
    }
  };

  /*
   * ---------------------------------------------------------
   * RENDER
   * ---------------------------------------------------------
   */

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-7xl">
        {/* Header */}

        <section className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-3xl shadow-[8px_8px_20px_rgba(148,163,184,0.25),-8px_-8px_20px_rgba(255,255,255,0.9)]">
            📝
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            PDF Forms
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600 sm:text-lg">
            Create fillable PDF forms and add your signature
            directly to the document.
          </p>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* Main workspace */}

          <section className="rounded-[32px] bg-white p-5 shadow-[12px_12px_30px_rgba(148,163,184,0.22),-10px_-10px_25px_rgba(255,255,255,0.95)] sm:p-8">
            {!file ? (
              <div
                onClick={() =>
                  fileInputRef.current?.click()
                }
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() =>
                  setDragActive(false)
                }
                onDrop={handleDrop}
                className={`cursor-pointer rounded-3xl border-2 border-dashed p-10 text-center transition sm:p-16 ${
                  dragActive
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileChange}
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
              <>
                {/* File information */}

                <div className="flex flex-col gap-4 rounded-3xl bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm">
                      📄
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-bold">
                        {file.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {(file.size / 1024 / 1024).toFixed(
                          2,
                        )}{" "}
                        MB • {pageCount}{" "}
                        {pageCount === 1
                          ? "page"
                          : "pages"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={removeFile}
                    className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-red-500 shadow-sm hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>

                {/* Toolbar */}

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setShowFieldPanel(
                        !showFieldPanel,
                      )
                    }
                    className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700"
                  >
                    + Add Field
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setShowSignaturePanel(
                        !showSignaturePanel,
                      )
                    }
                    className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-slate-800"
                  >
                    ✍️ Add Signature
                  </button>
                </div>

                {/* Field panel */}

                {showFieldPanel && (
                  <div className="mt-4 rounded-3xl bg-blue-50 p-5">
                    <h3 className="font-extrabold">
                      Add Form Field
                    </h3>

                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() =>
                          addField("text")
                        }
                        className="rounded-2xl bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="text-2xl">
                          📝
                        </div>

                        <div className="mt-2 font-bold">
                          Text
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          Add a fillable text field
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          addField("checkbox")
                        }
                        className="rounded-2xl bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="text-2xl">
                          ☑️
                        </div>

                        <div className="mt-2 font-bold">
                          Checkbox
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          Add a checkbox field
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          addField("date")
                        }
                        className="rounded-2xl bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="text-2xl">
                          📅
                        </div>

                        <div className="mt-2 font-bold">
                          Date
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          Add a date field
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* Signature panel */}

                {showSignaturePanel && (
                  <div className="mt-4 rounded-3xl bg-slate-50 p-5">
                    <div className="flex flex-wrap gap-2">
                      <SignatureTab
                        active={
                          signatureMode === "draw"
                        }
                        onClick={() =>
                          setSignatureMode("draw")
                        }
                      >
                        ✍️ Draw
                      </SignatureTab>

                      <SignatureTab
                        active={
                          signatureMode === "type"
                        }
                        onClick={() =>
                          setSignatureMode("type")
                        }
                      >
                        ⌨️ Type
                      </SignatureTab>

                      <SignatureTab
                        active={
                          signatureMode === "upload"
                        }
                        onClick={() =>
                          setSignatureMode("upload")
                        }
                      >
                        🖼️ Upload
                      </SignatureTab>
                    </div>

                    {signatureMode === "draw" && (
                      <div className="mt-5">
                        <p className="mb-3 text-sm font-bold">
                          Draw your signature
                        </p>

                        <canvas
                          ref={canvasRef}
                          width={900}
                          height={300}
                          onMouseDown={startDrawing}
                          onMouseMove={draw}
                          onMouseUp={stopDrawing}
                          onMouseLeave={stopDrawing}
                          className="h-48 w-full cursor-crosshair rounded-2xl border-2 border-dashed border-slate-300 bg-white"
                        />

                        <div className="mt-3 flex gap-3">
                          <button
                            type="button"
                            onClick={clearSignature}
                            className="rounded-xl bg-white px-4 py-2 text-sm font-semibold shadow-sm"
                          >
                            Clear
                          </button>

                          <button
                            type="button"
                            onClick={
                              saveDrawnSignature
                            }
                            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white"
                          >
                            Use Signature
                          </button>
                        </div>
                      </div>
                    )}

                    {signatureMode === "type" && (
                      <div className="mt-5">
                        <label className="mb-2 block text-sm font-bold">
                          Your Name / Signature
                        </label>

                        <input
                          value={typedSignature}
                          onChange={(event) =>
                            setTypedSignature(
                              event.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-lg outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                        />

                        <div className="mt-4 rounded-2xl bg-white p-6 text-center text-4xl italic">
                          {typedSignature ||
                            "Your Signature"}
                        </div>

                        <button
                          type="button"
                          onClick={
                            createTypedSignature
                          }
                          className="mt-4 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white"
                        >
                          Use Typed Signature
                        </button>
                      </div>
                    )}

                    {signatureMode === "upload" && (
                      <div className="mt-5">
                        <input
                          ref={signatureInputRef}
                          type="file"
                          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                          onChange={
                            handleSignatureUpload
                          }
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            signatureInputRef.current?.click()
                          }
                          className="w-full rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center transition hover:border-blue-400 hover:bg-blue-50"
                        >
                          <div className="text-4xl">
                            🖼️
                          </div>

                          <p className="mt-3 font-bold">
                            Upload Signature
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            PNG, JPG or JPEG • Maximum
                            10 MB
                          </p>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Page navigation */}

                <div className="mt-7 flex items-center justify-between rounded-2xl bg-slate-100 p-3">
                  <button
                    type="button"
                    disabled={selectedPage <= 1}
                    onClick={() =>
                      changePage(
                        selectedPage - 1,
                      )
                    }
                    className="rounded-xl bg-white px-4 py-2 text-sm font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ← Previous
                  </button>

                  <span className="text-sm font-bold">
                    Page {selectedPage} / {pageCount}
                  </span>

                  <button
                    type="button"
                    disabled={
                      selectedPage >= pageCount
                    }
                    onClick={() =>
                      changePage(
                        selectedPage + 1,
                      )
                    }
                    className="rounded-xl bg-white px-4 py-2 text-sm font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next →
                  </button>
                </div>

                {/* PDF preview */}

                <div className="mt-6">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-extrabold">
                      PDF Editor
                    </h3>

                    <span className="text-xs text-slate-500">
                      Drag fields and signature to position
                    </span>
                  </div>

                  <div className="flex min-h-[600px] items-center justify-center overflow-auto rounded-3xl bg-slate-200 p-6">
                    <div
                      data-pdf-preview="true"
                      className="relative w-full max-w-[600px] overflow-hidden bg-white shadow-2xl"
                      style={{
                        aspectRatio: `${pageWidth} / ${pageHeight}`,
                      }}
                    >
                      {/* Actual uploaded PDF page */}

                      <canvas
                        ref={pdfPreviewCanvasRef}
                        className="absolute inset-0 h-full w-full bg-white"
                      />

                      {/* Fields */}

                      {fields
                        .filter(
                          (field) =>
                            field.page ===
                              selectedPage ||
                            !field.page,
                        )
                        .map((field) => {
                          const left =
                            (field.x /
                              pageWidth) *
                            100;

                          const top =
                            ((pageHeight -
                              field.y -
                              field.height) /
                              pageHeight) *
                            100;

                          const width =
                            (field.width /
                              pageWidth) *
                            100;

                          const height =
                            (field.height /
                              pageHeight) *
                            100;

                          return (
                            <div
                              key={field.id}
                              onMouseDown={(event) =>
                                startFieldDrag(
                                  event,
                                  field,
                                )
                              }
                              className="absolute cursor-move"
                              style={{
                                left: `${left}%`,
                                top: `${top}%`,
                                width: `${width}%`,
                                height: `${height}%`,
                              }}
                            >
                              {field.type ===
                                "checkbox" ? (
                                <input
                                  type="checkbox"
                                  checked={
                                    field.checked ??
                                    false
                                  }
                                  onChange={(event) =>
                                    updateField(
                                      field.id,
                                      {
                                        checked:
                                          event.target
                                            .checked,
                                      },
                                    )
                                  }
                                  onClick={(event) =>
                                    event.stopPropagation()
                                  }
                                  className="h-full w-full cursor-pointer accent-blue-600"
                                />
                              ) : (
                                <input
                                  type={
                                    field.type ===
                                    "date"
                                      ? "date"
                                      : "text"
                                  }
                                  value={
                                    field.value ?? ""
                                  }
                                  placeholder={
                                    field.type ===
                                    "date"
                                      ? "Date"
                                      : "Text field"
                                  }
                                  onChange={(event) =>
                                    updateField(
                                      field.id,
                                      {
                                        value:
                                          event.target
                                            .value,
                                      },
                                    )
                                  }
                                  onMouseDown={(event) =>
                                    event.stopPropagation()
                                  }
                                  className="h-full w-full rounded border border-blue-400 bg-blue-50/80 px-2 text-xs outline-none focus:ring-2 focus:ring-blue-300"
                                />
                              )}

                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  removeField(
                                    field.id,
                                  );
                                }}
                                className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}

                      {/* Signature */}

                      {signature &&
                        signaturePlacement.page ===
                          selectedPage && (
                          <div
                            onMouseDown={
                              startSignatureDrag
                            }
                            className="absolute cursor-move border-2 border-dashed border-blue-500 bg-blue-50/20"
                            style={{
                              left: `${
                                (signaturePlacement.x /
                                  pageWidth) *
                                100
                              }%`,

                              top: `${
                                ((pageHeight -
                                  signaturePlacement.y -
                                  signaturePlacement.height) /
                                  pageHeight) *
                                100
                              }%`,

                              width: `${
                                (signaturePlacement.width /
                                  pageWidth) *
                                100
                              }%`,

                              height: `${
                                (signaturePlacement.height /
                                  pageHeight) *
                                100
                              }%`,
                            }}
                          >
                            <img
                              src={signature.dataUrl}
                              alt="Signature"
                              className="h-full w-full object-contain"
                              draggable={false}
                            />
                          </div>
                        )}
                    </div>
                  </div>
                </div>

                {/* Signature controls */}

                {signature && (
                  <div className="mt-5 rounded-3xl bg-blue-50 p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-extrabold">
                          Signature Added
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Drag the signature on the page to
                          position it.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSignature(null)
                        }
                        className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-red-500 shadow-sm"
                      >
                        Remove Signature
                      </button>
                    </div>

                    <div className="mt-5">
                      <label className="mb-2 block text-sm font-bold">
                        Signature Size
                      </label>

                      <input
                        type="range"
                        min="60"
                        max={Math.max(
                          60,
                          Math.min(
                            500,
                            pageWidth,
                          ),
                        )}
                        value={Math.round(
                          signaturePlacement.width,
                        )}
                        onChange={(event) =>
                          changeSignatureWidth(
                            Number(
                              event.target.value,
                            ),
                          )
                        }
                        className="w-full accent-blue-600"
                      />
                    </div>
                  </div>
                )}

                {/* Existing fields */}

                {fields.length > 0 && (
                  <div className="mt-6 rounded-3xl bg-slate-50 p-5">
                    <h3 className="font-extrabold">
                      Form Fields
                    </h3>

                    <div className="mt-4 space-y-2">
                      {fields.map((field) => (
                        <div
                          key={field.id}
                          className="flex items-center justify-between rounded-2xl bg-white p-3 shadow-sm"
                        >
                          <div>
                            <p className="text-sm font-bold">
                              {field.name}
                            </p>

                            <p className="text-xs text-slate-500">
                              {field.type}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              removeField(
                                field.id,
                              )
                            }
                            className="rounded-xl px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-50"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Download */}

                <button
                  type="button"
                  onClick={createPdf}
                  disabled={processing}
                  className="mt-8 w-full rounded-2xl bg-blue-600 px-6 py-4 text-base font-bold text-white shadow-[0_12px_25px_rgba(37,99,235,0.25)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {processing
                    ? "Creating PDF..."
                    : "Create Form & Download"}
                </button>
              </>
            )}

            {/* Messages */}

            {error && (
              <div className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                {error}
              </div>
            )}

            {success && (
              <div className="mt-5 rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
                {success}
              </div>
            )}
          </section>

          {/* Information */}

          <aside className="h-fit rounded-[32px] bg-white p-6 shadow-[12px_12px_30px_rgba(148,163,184,0.18),-10px_-10px_25px_rgba(255,255,255,0.95)]">
            <h2 className="text-xl font-extrabold">
              PDF Forms
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Create fillable PDF documents and add signatures
              without uploading your document to a server.
            </p>

            <div className="mt-6 space-y-4">
              <InfoCard
                icon="📝"
                title="Text Fields"
                text="Add editable text fields anywhere on your document."
              />

              <InfoCard
                icon="☑️"
                title="Checkboxes"
                text="Add interactive checkbox fields to your PDF."
              />

              <InfoCard
                icon="📅"
                title="Date Fields"
                text="Add date fields that users can fill in."
              />

              <InfoCard
                icon="✍️"
                title="Three Signature Options"
                text="Draw, type, or upload your signature as PNG/JPG/JPEG."
              />

              <InfoCard
                icon="🔒"
                title="Private Processing"
                text="The PDF is processed directly in your browser."
              />
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

function SignatureTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
        active
          ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
          : "bg-white text-slate-600 shadow-sm hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function InfoCard({
  icon,
  title,
  text,
}: {
  icon: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="font-bold">
        {icon} {title}
      </p>

      <p className="mt-1 text-xs leading-5 text-slate-500">
        {text}
      </p>
    </div>
  );
}