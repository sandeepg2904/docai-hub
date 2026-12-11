"use client";

import React, {
  ChangeEvent,
  SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { createWorker } from "tesseract.js";

type DetectedWord = {
  id: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
};

type EditItem = {
  id: number;
  originalText: string;
  newText: string;

  x: number;
  y: number;
  width: number;
  height: number;

  confidence: number;

  color: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: number;
  fontStyle: string;
  letterSpacing: number;

  background: string;
};

export default function SnapEditPage() {
  // =========================================================
  // REFS
  // =========================================================

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sourceImageRef =
    useRef<HTMLImageElement | null>(null);

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  // =========================================================
  // STATE
  // =========================================================

  const [image, setImage] = useState<string | null>(null);

  const [words, setWords] = useState<DetectedWord[]>([]);

  const [edits, setEdits] = useState<EditItem[]>([]);

  const [selectedWord, setSelectedWord] =
    useState<DetectedWord | null>(null);

  const [replacementText, setReplacementText] =
    useState("");

  const [isScanning, setIsScanning] =
    useState(false);

  const [progress, setProgress] =
    useState(0);

  const [error, setError] =
    useState("");

  const [status, setStatus] =
    useState("");

  // =========================================================
  // CLEANUP IMAGE URL
  // =========================================================

  useEffect(() => {
    return () => {
      if (image) {
        URL.revokeObjectURL(image);
      }
    };
  }, [image]);

  // =========================================================
  // UPLOAD
  // =========================================================

  const handleImageUpload = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    // Allow PNG + JPEG/JPG
    if (
      file.type !== "image/png" &&
      file.type !== "image/jpeg"
    ) {
      setError(
        "Please select a PNG or JPEG/JPG image."
      );

      event.target.value = "";

      return;
    }

    // Revoke previous object URL
    if (image) {
      URL.revokeObjectURL(image);
    }

    const url = URL.createObjectURL(file);

    setImage(url);

    setWords([]);
    setEdits([]);
    setSelectedWord(null);
    setReplacementText("");
    setError("");
    setStatus("");

    sourceImageRef.current = null;

    const canvas = canvasRef.current;

    if (canvas) {
      const ctx = canvas.getContext("2d");

      if (ctx) {
        ctx.clearRect(
          0,
          0,
          canvas.width,
          canvas.height
        );
      }
    }
  };

  // =========================================================
  // SOURCE IMAGE LOAD
  // =========================================================

  const handleSourceImageLoad = (
    event: SyntheticEvent<HTMLImageElement>
  ) => {
    const img = event.currentTarget;

    sourceImageRef.current = img;

    const canvas = canvasRef.current;

    if (!canvas) return;

    // Canvas uses original image resolution
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    ctx.imageSmoothingEnabled = true;

    ctx.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    ctx.drawImage(
      img,
      0,
      0,
      img.naturalWidth,
      img.naturalHeight
    );
  };

  // =========================================================
  // CREATE ORIGINAL CANVAS
  // =========================================================

  const createOriginalCanvas = () => {
    const img = sourceImageRef.current;

    if (!img) return null;

    const canvas =
      document.createElement("canvas");

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    const ctx = canvas.getContext("2d");

    if (!ctx) return null;

    ctx.drawImage(
      img,
      0,
      0,
      img.naturalWidth,
      img.naturalHeight
    );

    return canvas;
  };

  // =========================================================
  // SAMPLE TEXT COLOR
  // =========================================================

  const sampleTextColor = (
  word: DetectedWord
) => {
  const originalCanvas =
    createOriginalCanvas();

  if (!originalCanvas) {
    return "#000000";
  }

  const ctx =
    originalCanvas.getContext("2d");

  if (!ctx) {
    return "#000000";
  }

  const left = Math.max(
    0,
    Math.floor(word.x)
  );

  const top = Math.max(
    0,
    Math.floor(word.y)
  );

  const width = Math.min(
    Math.ceil(word.width),
    originalCanvas.width - left
  );

  const height = Math.min(
    Math.ceil(word.height),
    originalCanvas.height - top
  );

  if (width <= 0 || height <= 0) {
    return "#000000";
  }

  const imageData =
    ctx.getImageData(
      left,
      top,
      width,
      height
    );

  const data = imageData.data;

  // Collect pixels that are likely to belong
  // to the actual text rather than the background.
  const pixels: {
    r: number;
    g: number;
    b: number;
    brightness: number;
  }[] = [];

  for (
    let i = 0;
    i < data.length;
    i += 4
  ) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];

    if (a < 100) {
      continue;
    }

    const brightness =
      0.299 * r +
      0.587 * g +
      0.114 * b;

    pixels.push({
      r,
      g,
      b,
      brightness,
    });
  }

  if (pixels.length === 0) {
    return "#000000";
  }

  // Sort from darkest to lightest.
  pixels.sort(
    (a, b) =>
      a.brightness -
      b.brightness
  );

  // Take the darkest portion.
  // This usually corresponds to the text.
  const sampleCount = Math.max(
    1,
    Math.floor(
      pixels.length * 0.15
    )
  );

  const textPixels =
    pixels.slice(
      0,
      sampleCount
    );

  let r = 0;
  let g = 0;
  let b = 0;

  for (const pixel of textPixels) {
    r += pixel.r;
    g += pixel.g;
    b += pixel.b;
  }

  r = Math.round(
    r / textPixels.length
  );

  g = Math.round(
    g / textPixels.length
  );

  b = Math.round(
    b / textPixels.length
  );

  return `rgb(${r}, ${g}, ${b})`;
};

  // =========================================================
  // SAMPLE BACKGROUND COLOR
  // =========================================================

  const sampleBackgroundColor = (
    word: DetectedWord
  ) => {
    const originalCanvas =
      createOriginalCanvas();

    if (!originalCanvas) {
      return "#ffffff";
    }

    const ctx =
      originalCanvas.getContext("2d");

    if (!ctx) {
      return "#ffffff";
    }

    const points = [
      {
        x: word.x - 3,
        y: word.y + word.height / 2,
      },
      {
        x: word.x + word.width + 3,
        y: word.y + word.height / 2,
      },
      {
        x: word.x + word.width / 2,
        y: word.y - 3,
      },
      {
        x: word.x + word.width / 2,
        y: word.y + word.height + 3,
      },
    ];

    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;

    for (const point of points) {
      const x = Math.max(
        0,
        Math.min(
          originalCanvas.width - 1,
          Math.round(point.x)
        )
      );

      const y = Math.max(
        0,
        Math.min(
          originalCanvas.height - 1,
          Math.round(point.y)
        )
      );

      const data = ctx.getImageData(
        x,
        y,
        1,
        1
      ).data;

      if (data[3] < 50) continue;

      r += data[0];
      g += data[1];
      b += data[2];

      count++;
    }

    if (!count) {
      return "#ffffff";
    }

    r = Math.round(r / count);
    g = Math.round(g / count);
    b = Math.round(b / count);

    return `rgb(${r}, ${g}, ${b})`;
  };

  // =========================================================
  // DETECT FONT WEIGHT
  // =========================================================

  const detectFontWeight = (
    word: DetectedWord
  ) => {
    const originalCanvas =
      createOriginalCanvas();

    if (!originalCanvas) {
      return 400;
    }

    const ctx =
      originalCanvas.getContext("2d");

    if (!ctx) {
      return 400;
    }

    const left = Math.max(
      0,
      Math.floor(word.x)
    );

    const top = Math.max(
      0,
      Math.floor(word.y)
    );

    const width = Math.min(
      Math.ceil(word.width),
      originalCanvas.width - left
    );

    const height = Math.min(
      Math.ceil(word.height),
      originalCanvas.height - top
    );

    if (width <= 0 || height <= 0) {
      return 400;
    }

    const imageData =
      ctx.getImageData(
        left,
        top,
        width,
        height
      ).data;

    let darkPixels = 0;
    let totalPixels = 0;

    for (
      let i = 0;
      i < imageData.length;
      i += 4
    ) {
      const r = imageData[i];
      const g = imageData[i + 1];
      const b = imageData[i + 2];
      const alpha = imageData[i + 3];

      if (alpha < 50) continue;

      const brightness =
        0.299 * r +
        0.587 * g +
        0.114 * b;

      totalPixels++;

      if (brightness < 150) {
        darkPixels++;
      }
    }

    if (!totalPixels) {
      return 400;
    }

    const density =
      darkPixels / totalPixels;

    if (density > 0.45) {
      return 700;
    }

    if (density > 0.30) {
      return 600;
    }

    return 400;
  };

  // =========================================================
  // ESTIMATE FONT
  // =========================================================

  const estimateFont = (
    word: DetectedWord
  ) => {
    const fontWeight =
      detectFontWeight(word);

    const fontFamily =
      "Arial, Helvetica, sans-serif";

    const fontStyle = "normal";

    const measurementCanvas =
      document.createElement("canvas");

    const measurementContext =
      measurementCanvas.getContext("2d");

    let bestFontSize = Math.max(
      8,
      Math.round(word.height * 1.2)
    );

    if (measurementContext) {
      let bestDifference =
        Number.POSITIVE_INFINITY;

      // Find the font size that produces
      // approximately the same width
      // as the original raster text.
      for (
        let size = 6;
        size <= 150;
        size += 0.5
      ) {
        measurementContext.font =
          `${fontStyle} ${fontWeight} ${size}px ${fontFamily}`;

        const measuredWidth =
          measurementContext.measureText(
            word.text
          ).width;

        const difference =
          Math.abs(
            measuredWidth - word.width
          );

        if (
          difference <
          bestDifference
        ) {
          bestDifference =
            difference;

          bestFontSize = size;
        }
      }
    }

    return {
      fontSize: Math.max(
        8,
        Math.round(bestFontSize)
      ),
      fontFamily,
      fontWeight,
      fontStyle,
      letterSpacing: 0,
    };
  };

  // =========================================================
  // OCR SCAN
  // =========================================================

  const scanImage = async () => {
    if (!image) {
      setError(
        "Please upload an image first."
      );

      return;
    }

    setIsScanning(true);
    setProgress(0);
    setError("");
    setStatus(
      "Starting OCR..."
    );

    try {
      const worker =
        await (createWorker as any)(
          "eng",
          1,
          {
            logger: (message: { status: string; progress: any; }) => {
              if (
                message.status ===
                "recognizing text"
              ) {
                setProgress(
                  Math.round(
                    (message.progress || 0) *
                      100
                  )
                );
              }
            },
          }
        );

      setStatus(
        "Reading text from image..."
      );

      const result =
        await worker.recognize(
          image,
          {},
          {
            text: true,
            blocks: true,
            hocr: true,
            tsv: true,
            box: true,
          }
        );

      const tsv =
        result.data.tsv || "";

      const detectedWords: DetectedWord[] =
        [];

      const lines =
        tsv.split("\n");

      // TSV columns:
      // level page block paragraph line word
      // left top width height confidence text

      for (
        let i = 1;
        i < lines.length;
        i++
      ) {
        const line = lines[i];

        if (!line.trim()) {
          continue;
        }

        const columns =
          line.split("\t");

        if (columns.length < 12) {
          continue;
        }

        const level =
          Number(columns[0]);

        if (level !== 5) {
          continue;
        }

        const text =
          columns
            .slice(11)
            .join("\t")
            .trim();

        if (!text) {
          continue;
        }

        const x =
          Number(columns[6]);

        const y =
          Number(columns[7]);

        const width =
          Number(columns[8]);

        const height =
          Number(columns[9]);

        const confidence =
          Number(columns[10]);

        if (
          !Number.isFinite(x) ||
          !Number.isFinite(y) ||
          !Number.isFinite(width) ||
          !Number.isFinite(height)
        ) {
          continue;
        }

        if (width <= 0 || height <= 0) {
          continue;
        }

        detectedWords.push({
          id: detectedWords.length + 1,
          text,
          x,
          y,
          width,
          height,
          confidence:
            Number.isFinite(confidence)
              ? confidence
              : 0,
        });
      }

      await worker.terminate();

      setWords(detectedWords);

      setStatus(
        `Detected ${detectedWords.length} words.`
      );

      setProgress(100);
    } catch (scanError) {
      console.error(
        "OCR error:",
        scanError
      );

      setError(
        "Unable to read text from this image."
      );

      setStatus("");
    } finally {
      setIsScanning(false);
    }
  };

  // =========================================================
  // CREATE EDIT
  // =========================================================

  const createEdit = (
    word: DetectedWord
  ) => {
    const existingEdit =
      edits.find(
        (edit) => edit.id === word.id
      );

    if (existingEdit) {
      return existingEdit;
    }

    const font =
      estimateFont(word);

    const color =
      sampleTextColor(word);

    const background =
      sampleBackgroundColor(word);

    const edit: EditItem = {
      id: word.id,

      originalText: word.text,

      newText: word.text,

      x: word.x,
      y: word.y,
      width: word.width,
      height: word.height,

      confidence: word.confidence,

      color,

      fontSize: font.fontSize,

      fontFamily:
        font.fontFamily,

      fontWeight:
        font.fontWeight,

      fontStyle:
        font.fontStyle,

      letterSpacing:
        font.letterSpacing,

      background,
    };

    return edit;
  };

  // =========================================================
  // SELECT WORD
  // =========================================================

  const selectWord = (
    word: DetectedWord
  ) => {
    const edit =
      createEdit(word);

    setEdits((current) => {
      const exists =
        current.some(
          (item) =>
            item.id === word.id
        );

      if (exists) {
        return current;
      }

      return [
        ...current,
        edit,
      ];
    });

    setSelectedWord(word);

    setReplacementText(
      edit.newText
    );

    setError("");
  };

  // =========================================================
  // CANVAS CLICK
  // =========================================================

  const handleCanvasClick = (
    event: React.MouseEvent<HTMLCanvasElement>
  ) => {
    const canvas =
      canvasRef.current;

    if (!canvas) return;

    const rect =
      canvas.getBoundingClientRect();

    const scaleX =
      canvas.width / rect.width;

    const scaleY =
      canvas.height / rect.height;

    const x =
      (event.clientX - rect.left) *
      scaleX;

    const y =
      (event.clientY - rect.top) *
      scaleY;

    // Search from last to first so that
    // overlapping words select the top-most one.
    const word =
      [...words]
        .reverse()
        .find(
          (item) =>
            x >= item.x &&
            x <=
              item.x + item.width &&
            y >= item.y &&
            y <=
              item.y + item.height
        );

    if (word) {
      selectWord(word);
    }
  };

  // =========================================================
  // REPLACEMENT CHANGE
  // =========================================================

  const handleReplacementChange = (
    value: string
  ) => {
    setReplacementText(value);

    if (!selectedWord) {
      return;
    }

    const edit =
      createEdit(selectedWord);

    setEdits((current) => {
      const exists =
        current.some(
          (item) =>
            item.id ===
            selectedWord.id
        );

      if (!exists) {
        return [
          ...current,
          {
            ...edit,
            newText: value,
          },
        ];
      }

      return current.map(
        (item) => {
          if (
            item.id ===
            selectedWord.id
          ) {
            return {
              ...item,
              newText: value,
            };
          }

          return item;
        }
      );
    });
  };

  // =========================================================
  // CANCEL EDITING
  // =========================================================

  const cancelEditing = () => {
    setSelectedWord(null);
    setReplacementText("");
  };

  // =========================================================
  // APPLY EDIT
  // =========================================================

  const applyEdit = () => {
    if (!selectedWord) {
      return;
    }

    setEdits((current) =>
      current.map((item) => {
        if (
          item.id ===
          selectedWord.id
        ) {
          return {
            ...item,
            newText:
              replacementText,
          };
        }

        return item;
      })
    );

    setStatus(
      "Edit applied."
    );
  };

  // =========================================================
  // REMOVE EDIT
  // =========================================================

  const removeEdit = (
    id: number
  ) => {
    setEdits((current) =>
      current.filter(
        (item) => item.id !== id
      )
    );

    if (
      selectedWord?.id === id
    ) {
      setSelectedWord(null);
      setReplacementText("");
    }
  };

  // =========================================================
  // MEASURE REPLACEMENT
  // =========================================================

  const measureReplacement = (
    ctx: CanvasRenderingContext2D,
    edit: EditItem
  ) => {
    ctx.font =
      `${edit.fontStyle} ${edit.fontWeight} ${edit.fontSize}px ${edit.fontFamily}`;

    return ctx.measureText(
      edit.newText
    ).width;
  };

  // =========================================================
  // DRAW REPLACEMENT
  // =========================================================

  const drawReplacement = (
    ctx: CanvasRenderingContext2D,
    edit: EditItem
  ) => {
    // Empty text means:
    // keep the background cover only.
    if (!edit.newText) {
      return;
    }

    const fontSize =
      edit.fontSize;

    ctx.save();

    ctx.textBaseline =
      "alphabetic";

    ctx.textAlign =
      "left";

    ctx.font =
      `${edit.fontStyle} ${edit.fontWeight} ${fontSize}px ${edit.fontFamily}`;

    ctx.fillStyle =
      edit.color;

    const metrics =
      ctx.measureText(
        edit.newText
      );

    const ascent =
      metrics.actualBoundingBoxAscent ||
      fontSize * 0.75;

    const descent =
      metrics.actualBoundingBoxDescent ||
      fontSize * 0.2;

    const textHeight =
      ascent + descent;

    // Vertically center replacement
    // inside the original OCR box.
    const y =
      edit.y +
      (edit.height -
        textHeight) /
        2 +
      ascent;

    const x =
      edit.x;

    ctx.fillText(
      edit.newText,
      x,
      y
    );

    ctx.restore();
  };

  // =========================================================
  // DRAW EDIT
  // =========================================================

  const drawEdit = (
    ctx: CanvasRenderingContext2D,
    edit: EditItem
  ) => {
    ctx.save();

    const padding =
      Math.max(
        1,
        Math.round(
          edit.height * 0.08
        )
      );

    const replacementWidth =
      edit.newText
        ? measureReplacement(
            ctx,
            edit
          )
        : 0;

    // Important:
    // If replacement is longer than
    // original text, expand horizontally.
    const requiredWidth =
      Math.max(
        edit.width,
        replacementWidth
      );

    // Cover the original text.
    ctx.fillStyle =
      edit.background;

    ctx.fillRect(
      Math.max(
        0,
        edit.x - padding
      ),
      Math.max(
        0,
        edit.y - padding
      ),
      requiredWidth +
        padding * 2,
      edit.height +
        padding * 2
    );

    ctx.restore();

    // Draw replacement.
    // If newText is empty, this does nothing,
    // leaving only the background cover.
    drawReplacement(
      ctx,
      edit
    );
  };

  // =========================================================
  // RENDER CANVAS
  // =========================================================

  const renderCanvas = () => {
    const canvas =
      canvasRef.current;

    const img =
      sourceImageRef.current;

    if (!canvas || !img) {
      return;
    }

    if (
      img.naturalWidth <= 0 ||
      img.naturalHeight <= 0
    ) {
      return;
    }

    canvas.width =
      img.naturalWidth;

    canvas.height =
      img.naturalHeight;

    const ctx =
      canvas.getContext("2d");

    if (!ctx) {
      return;
    }

    ctx.imageSmoothingEnabled =
      true;

    // Draw original image first.
    ctx.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    ctx.drawImage(
      img,
      0,
      0,
      img.naturalWidth,
      img.naturalHeight
    );

    // Apply all edits.
    for (const edit of edits) {
      drawEdit(
        ctx,
        edit
      );
    }
  };

  // =========================================================
  // LIVE RENDER
  // =========================================================

  useEffect(() => {
    if (!image) {
      return;
    }

    if (!sourceImageRef.current) {
      return;
    }

    renderCanvas();
  }, [
    image,
    edits,
  ]);

  // =========================================================
  // DOWNLOAD
  // =========================================================

  const downloadImage = () => {
    const img =
      sourceImageRef.current;

    if (!img) {
      setError(
        "Please upload an image first."
      );

      return;
    }

    const outputCanvas =
      document.createElement("canvas");

    outputCanvas.width =
      img.naturalWidth;

    outputCanvas.height =
      img.naturalHeight;

    const ctx =
      outputCanvas.getContext("2d");

    if (!ctx) {
      setError(
        "Unable to create output image."
      );

      return;
    }

    ctx.imageSmoothingEnabled =
      true;

    // Original image
    ctx.drawImage(
      img,
      0,
      0,
      img.naturalWidth,
      img.naturalHeight
    );

    // Edits
    for (const edit of edits) {
      drawEdit(
        ctx,
        edit
      );
    }

    const link =
      document.createElement("a");

    link.download =
      "snapedit-edited.png";

    link.href =
      outputCanvas.toDataURL(
        "image/png",
        1
      );

    link.click();

    setStatus(
      "Image downloaded."
    );
  };

  // =========================================================
  // RESET
  // =========================================================

  const resetEditor = () => {
    if (image) {
      URL.revokeObjectURL(image);
    }

    setImage(null);
    setWords([]);
    setEdits([]);
    setSelectedWord(null);
    setReplacementText("");
    setError("");
    setStatus("");
    setProgress(0);

    sourceImageRef.current =
      null;

    if (fileInputRef.current) {
      fileInputRef.current.value =
        "";
    }

    const canvas =
      canvasRef.current;

    if (canvas) {
      const ctx =
        canvas.getContext("2d");

      if (ctx) {
        ctx.clearRect(
          0,
          0,
          canvas.width,
          canvas.height
        );
      }
    }
  };

  // =========================================================
  // SELECTED EDIT
  // =========================================================

  const selectedEdit =
    selectedWord
      ? edits.find(
          (edit) =>
            edit.id ===
            selectedWord.id
        )
      : null;

  // =========================================================
  // UI
  // =========================================================

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

        {/* ================================================= */}
        {/* HEADER */}
        {/* ================================================= */}

        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            SnapEdit
          </h1>

          <p className="mt-2 text-slate-400">
            Upload an image, detect text,
            edit it directly, and download
            the result.
          </p>
        </div>

        {/* ================================================= */}
        {/* ERROR */}
        {/* ================================================= */}

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* ================================================= */}
        {/* STATUS */}
        {/* ================================================= */}

        {status && (
          <div className="mb-6 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-300">
            {status}
          </div>
        )}

        {/* ================================================= */}
        {/* TOP CONTROLS */}
        {/* ================================================= */}

        <div className="mb-6 flex flex-wrap gap-3">

          {/* Upload */}
          <label
            htmlFor="image-upload"
            className="cursor-pointer rounded-xl bg-blue-600 px-5 py-3 font-medium transition hover:bg-blue-500"
          >
            Upload PNG / JPG
          </label>

          <input
            ref={fileInputRef}
            id="image-upload"
            type="file"
            accept="image/png,image/jpeg"
            onChange={
              handleImageUpload
            }
            className="hidden"
          />

          {/* OCR */}
          <button
            type="button"
            onClick={scanImage}
            disabled={
              !image ||
              isScanning
            }
            className="rounded-xl bg-emerald-600 px-5 py-3 font-medium transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isScanning
              ? `Scanning ${progress}%`
              : "Detect Text"}
          </button>

          {/* Download */}
          <button
            type="button"
            onClick={
              downloadImage
            }
            disabled={!image}
            className="rounded-xl bg-purple-600 px-5 py-3 font-medium transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Download Image
          </button>

          {/* Reset */}
          <button
            type="button"
            onClick={
              resetEditor
            }
            disabled={!image}
            className="rounded-xl bg-slate-700 px-5 py-3 font-medium transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Reset
          </button>
        </div>

        {/* ================================================= */}
        {/* PROGRESS */}
        {/* ================================================= */}

        {isScanning && (
          <div className="mb-6">
            <div className="mb-2 flex justify-between text-sm text-slate-400">
              <span>
                OCR progress
              </span>

              <span>
                {progress}%
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-500 transition-all"
                style={{
                  width: `${progress}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* ================================================= */}
        {/* EDITOR */}
        {/* ================================================= */}

        <div className="grid gap-6 lg:grid-cols-[1fr_350px]">

          {/* IMAGE AREA */}
          <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">

            <div className="border-b border-slate-800 px-5 py-4">
              <h2 className="font-semibold">
                Image Editor
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Click detected text to
                edit it.
              </p>
            </div>

            <div className="min-h-[500px] overflow-auto bg-slate-950 p-4">

              {!image && (
                <div className="flex min-h-[500px] items-center justify-center">
                  <div className="text-center">
                    <div className="mb-3 text-5xl">
                      🖼️
                    </div>

                    <p className="text-lg font-medium">
                      Upload an image
                    </p>

                    <p className="mt-2 text-sm text-slate-500">
                      PNG and JPEG/JPG
                      supported
                    </p>
                  </div>
                </div>
              )}

              {image && (
                <div className="relative mx-auto w-fit">

                  {/* Hidden source image */}
                  <img
                    src={image}
                    alt="Source"
                    onLoad={
                      handleSourceImageLoad
                    }
                    className="hidden"
                  />

                  {/* Editable canvas */}
                  <canvas
                    ref={canvasRef}
                    onClick={
                      handleCanvasClick
                    }
                    className="block max-w-full cursor-text rounded-lg"
                  />

                </div>
              )}
            </div>
          </section>

          {/* ================================================= */}
          {/* SIDE PANEL */}
          {/* ================================================= */}

          <aside className="rounded-2xl border border-slate-800 bg-slate-900">

            <div className="border-b border-slate-800 px-5 py-4">
              <h2 className="font-semibold">
                Text Editor
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Select a detected word
                from the image.
              </p>
            </div>

            <div className="space-y-5 p-5">

              {/* SELECTED WORD */}
              {selectedWord ? (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-300">
                      Original text
                    </label>

                    <div className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-300">
                      {
                        selectedWord.text
                      }
                    </div>
                  </div>

                  {/* REPLACEMENT */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-300">
                      Replacement text
                    </label>

                    <textarea
                      value={
                        replacementText
                      }
                      onChange={(event) =>
                        handleReplacementChange(
                          event.target.value
                        )
                      }
                      autoFocus
                      rows={3}
                      className="w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-blue-500"
                      placeholder="Type replacement..."
                    />

                    <p className="mt-2 text-xs text-slate-500">
                      The image updates
                      while you type.
                    </p>
                  </div>

                  {/* FONT INFO */}
                  {selectedEdit && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">

                      <div className="mb-3 text-sm font-medium text-slate-300">
                        Detected style
                      </div>

                      <div className="space-y-2 text-xs text-slate-500">

                        <div className="flex justify-between gap-4">
                          <span>
                            Font size
                          </span>

                          <span className="text-slate-300">
                            {
                              selectedEdit.fontSize
                            }px
                          </span>
                        </div>

                        <div className="flex justify-between gap-4">
                          <span>
                            Weight
                          </span>

                          <span className="text-slate-300">
                            {
                              selectedEdit.fontWeight
                            }
                          </span>
                        </div>

                        <div className="flex justify-between gap-4">
                          <span>
                            Original width
                          </span>

                          <span className="text-slate-300">
                            {Math.round(
                              selectedEdit.width
                            )}
                            px
                          </span>
                        </div>

                        <div className="flex justify-between gap-4">
                          <span>
                            Confidence
                          </span>

                          <span className="text-slate-300">
                            {Math.round(
                              selectedEdit.confidence
                            )}
                            %
                          </span>
                        </div>

                      </div>
                    </div>
                  )}

                  {/* ACTIONS */}
                  <div className="flex flex-wrap gap-2">

                    <button
                      type="button"
                      onClick={
                        applyEdit
                      }
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium hover:bg-blue-500"
                    >
                      Apply
                    </button>

                    <button
                      type="button"
                      onClick={
                        cancelEditing
                      }
                      className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-600"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          selectedWord
                        ) {
                          removeEdit(
                            selectedWord.id
                          );
                        }
                      }}
                      className="rounded-lg bg-red-600/80 px-4 py-2 text-sm font-medium hover:bg-red-600"
                    >
                      Remove Edit
                    </button>

                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center">

                  <div className="mb-2 text-3xl">
                    ✏️
                  </div>

                  <p className="text-sm text-slate-400">
                    Click a detected word
                    in the image to start
                    editing.
                  </p>

                </div>
              )}

              {/* ================================================= */}
              {/* DETECTED WORDS */}
              {/* ================================================= */}

              {words.length > 0 && (
                <div>
                  <div className="mb-3 flex items-center justify-between">

                    <h3 className="text-sm font-semibold">
                      Detected Words
                    </h3>

                    <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-400">
                      {
                        words.length
                      }
                    </span>

                  </div>

                  <div className="max-h-[400px] space-y-1 overflow-y-auto pr-1">

                    {words.map(
                      (word) => {
                        const isSelected =
                          selectedWord?.id ===
                          word.id;

                        const hasEdit =
                          edits.some(
                            (edit) =>
                              edit.id ===
                              word.id
                          );

                        return (
                          <button
                            key={
                              word.id
                            }
                            type="button"
                            onClick={() =>
                              selectWord(
                                word
                              )
                            }
                            className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
                              isSelected
                                ? "bg-blue-600/20 text-blue-300 ring-1 ring-blue-500/40"
                                : "bg-slate-950 text-slate-300 hover:bg-slate-800"
                            }`}
                          >

                            <span className="min-w-0 truncate">
                              {
                                word.text
                              }
                            </span>

                            <span className="shrink-0 text-xs text-slate-500">
                              {hasEdit
                                ? "Edited"
                                : `${Math.round(
                                    word.confidence
                                  )}%`}
                            </span>

                          </button>
                        );
                      }
                    )}

                  </div>
                </div>
              )}

              {/* ================================================= */}
              {/* ACTIVE EDITS */}
              {/* ================================================= */}

              {edits.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-semibold">
                    Active Edits
                  </h3>

                  <div className="space-y-2">

                    {edits.map(
                      (edit) => (
                        <div
                          key={
                            edit.id
                          }
                          className="rounded-lg border border-slate-800 bg-slate-950 p-3"
                        >

                          <div className="flex items-center justify-between gap-3">

                            <div className="min-w-0">

                              <div className="truncate text-xs text-slate-500">
                                {
                                  edit.originalText
                                }
                              </div>

                              <div className="truncate text-sm text-white">
                                {edit.newText ||
                                  "(deleted)"}
                              </div>

                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                removeEdit(
                                  edit.id
                                )
                              }
                              className="shrink-0 text-xs text-red-400 hover:text-red-300"
                            >
                              Remove
                            </button>

                          </div>

                        </div>
                      )
                    )}

                  </div>
                </div>
              )}

            </div>
          </aside>
        </div>

        {/* ================================================= */}
        {/* INFO */}
        {/* ================================================= */}

        <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-5">

          <h2 className="mb-3 font-semibold">
            How to use
          </h2>

          <div className="grid gap-4 text-sm text-slate-400 md:grid-cols-4">

            <div>
              <div className="mb-1 font-medium text-white">
                1. Upload
              </div>

              Upload a PNG or
              JPEG/JPG image.
            </div>

            <div>
              <div className="mb-1 font-medium text-white">
                2. Detect
              </div>

              Click
              <b className="text-slate-200">
                {" "}Detect Text
              </b>{" "}
              to run OCR.
            </div>

            <div>
              <div className="mb-1 font-medium text-white">
                3. Edit
              </div>

              Click a detected
              word and type your
              replacement.
            </div>

            <div>
              <div className="mb-1 font-medium text-white">
                4. Download
              </div>

              Download the edited
              image as PNG.
            </div>

          </div>
        </div>

      </div>
    </main>
  );
}