"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";

type PageSize = "a4" | "letter" | "original";
type Orientation = "auto" | "portrait" | "landscape";

type ImageItem = {
  id: string;
  file: File;
  preview: string;
  width: number;
  height: number;
};

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_FILES = 30;

export default function JpgToPdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [images, setImages] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] =
    useState<Orientation>("auto");
  const [margin, setMargin] = useState(12);

  const [isDragging, setIsDragging] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      images.forEach((image) => {
        URL.revokeObjectURL(image.preview);
      });
    };
  }, [images]);

  function openFilePicker() {
    inputRef.current?.click();
  }

  function validateFile(file: File) {
    const isJpg =
      file.type === "image/jpeg" ||
      file.type === "image/jpg" ||
      /\.(jpg|jpeg)$/i.test(file.name);

    if (!isJpg) {
      return "Only JPG and JPEG images are supported.";
    }

    if (file.size > MAX_FILE_SIZE) {
      return `${file.name} is larger than 20 MB.`;
    }

    return null;
  }

  function loadImageDimensions(file: File): Promise<{
    width: number;
    height: number;
  }> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        const dimensions = {
          width: image.naturalWidth,
          height: image.naturalHeight,
        };

        URL.revokeObjectURL(url);
        resolve(dimensions);
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Unable to read image."));
      };

      image.src = url;
    });
  }

  async function addFiles(fileList: FileList | File[]) {
    setError("");
    setMessage("");

    const selectedFiles = Array.from(fileList);

    if (!selectedFiles.length) {
      return;
    }

    if (images.length + selectedFiles.length > MAX_FILES) {
      setError(`You can add up to ${MAX_FILES} JPG images.`);
      return;
    }

    const newImages: ImageItem[] = [];

    for (const file of selectedFiles) {
      const validationError = validateFile(file);

      if (validationError) {
        setError(validationError);
        continue;
      }

      try {
        const dimensions = await loadImageDimensions(file);

        newImages.push({
          id: `${file.name}-${file.lastModified}-${Math.random()}`,
          file,
          preview: URL.createObjectURL(file),
          width: dimensions.width,
          height: dimensions.height,
        });
      } catch {
        setError(`Unable to read ${file.name}.`);
      }
    }

    if (newImages.length) {
      setImages((current) => [...current, ...newImages]);
      setMessage(
        `${newImages.length} image${
          newImages.length === 1 ? "" : "s"
        } added successfully.`
      );
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      void addFiles(event.target.files);
    }

    event.target.value = "";
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);

    if (event.dataTransfer.files) {
      void addFiles(event.dataTransfer.files);
    }
  }

  function removeImage(id: string) {
    setImages((current) => {
      const image = current.find((item) => item.id === id);

      if (image) {
        URL.revokeObjectURL(image.preview);
      }

      return current.filter((item) => item.id !== id);
    });

    setError("");
    setMessage("");
  }

  function moveImage(index: number, direction: "left" | "right") {
    setImages((current) => {
      const targetIndex =
        direction === "left" ? index - 1 : index + 1;

      if (
        targetIndex < 0 ||
        targetIndex >= current.length
      ) {
        return current;
      }

      const updated = [...current];

      [updated[index], updated[targetIndex]] = [
        updated[targetIndex],
        updated[index],
      ];

      return updated;
    });
  }

  function clearAll() {
    images.forEach((image) => {
      URL.revokeObjectURL(image.preview);
    });

    setImages([]);
    setError("");
    setMessage("");
  }

  function getPageDimensions(
    currentImage: ImageItem
  ): {
    width: number;
    height: number;
  } {
    if (pageSize === "original") {
      const pixelsToPoints = 72 / 96;

      let width = currentImage.width * pixelsToPoints;
      let height = currentImage.height * pixelsToPoints;

      const maxDimension = 1440;

      if (width > maxDimension || height > maxDimension) {
        const scale = Math.min(
          maxDimension / width,
          maxDimension / height
        );

        width *= scale;
        height *= scale;
      }

      if (orientation === "portrait" && width > height) {
        return {
          width: height,
          height: width,
        };
      }

      if (
        orientation === "landscape" &&
        height > width
      ) {
        return {
          width: height,
          height: width,
        };
      }

      return {
        width,
        height,
      };
    }

    const size =
      pageSize === "letter"
        ? {
            portrait: {
              width: 612,
              height: 792,
            },
          }
        : {
            portrait: {
              width: 595.28,
              height: 841.89,
            },
          };

    const portrait = size.portrait;

    if (orientation === "landscape") {
      return {
        width: portrait.height,
        height: portrait.width,
      };
    }

    if (orientation === "portrait") {
      return {
        width: portrait.width,
        height: portrait.height,
      };
    }

    if (currentImage.width > currentImage.height) {
      return {
        width: portrait.height,
        height: portrait.width,
      };
    }

    return {
      width: portrait.width,
      height: portrait.height,
    };
  }

  async function createPdf() {
    if (!images.length) {
      setError("Please add at least one JPG image.");
      return;
    }

    setIsCreating(true);
    setError("");
    setMessage("Creating your PDF...");

    try {
      let pdf: jsPDF | null = null;

      for (let index = 0; index < images.length; index++) {
        const image = images[index];

        const dimensions = getPageDimensions(image);

        const isLandscape =
          dimensions.width > dimensions.height;

        if (!pdf) {
          pdf = new jsPDF({
            orientation: isLandscape
              ? "landscape"
              : "portrait",
            unit: "pt",
            format:
              pageSize === "original"
                ? [
                    dimensions.width,
                    dimensions.height,
                  ]
                : [
                    dimensions.width,
                    dimensions.height,
                  ],
            compress: true,
          });
        } else {
          pdf.addPage(
            [dimensions.width, dimensions.height],
            isLandscape ? "landscape" : "portrait"
          );
        }

        const pageWidth = dimensions.width;
        const pageHeight = dimensions.height;

        const availableWidth =
          pageWidth - margin * 2;

        const availableHeight =
          pageHeight - margin * 2;

        const imageRatio =
          image.width / image.height;

        const availableRatio =
          availableWidth / availableHeight;

        let renderWidth: number;
        let renderHeight: number;

        if (imageRatio > availableRatio) {
          renderWidth = availableWidth;
          renderHeight =
            renderWidth / imageRatio;
        } else {
          renderHeight = availableHeight;
          renderWidth =
            renderHeight * imageRatio;
        }

        const x =
          (pageWidth - renderWidth) / 2;

        const y =
          (pageHeight - renderHeight) / 2;

        pdf.addImage(
          image.preview,
          "JPEG",
          x,
          y,
          renderWidth,
          renderHeight,
          undefined,
          "FAST"
        );
      }

      if (!pdf) {
        throw new Error("Unable to create PDF.");
      }

      pdf.save("docai-hub-images.pdf");

      setMessage(
        `PDF created successfully with ${images.length} ${
          images.length === 1 ? "image" : "images"
        }.`
      );
    } catch (err) {
      console.error(err);

      setError(
        "Something went wrong while creating the PDF. Please try again."
      );

      setMessage("");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-white via-blue-50 to-indigo-50">
        <div className="mx-auto max-w-6xl px-6 py-14 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-3xl shadow-sm">
            🖼️
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            JPG to PDF Converter
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-slate-600">
            Convert JPG and JPEG images into professional PDF
            documents. Add multiple images, arrange them and
            download one PDF.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-10">
        {/* Upload */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-3xl border-2 border-dashed p-8 text-center transition sm:p-12 ${
            isDragging
              ? "border-blue-500 bg-blue-50"
              : "border-slate-300 bg-white hover:border-blue-400"
          }`}
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
            📤
          </div>

          <h2 className="mt-5 text-xl font-bold text-slate-900">
            Drop your JPG images here
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            or choose images from your computer
          </p>

          <button
            type="button"
            onClick={openFilePicker}
            className="mt-6 rounded-xl bg-blue-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
          >
            Choose JPG Images
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,image/jpeg"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />

          <p className="mt-4 text-xs text-slate-400">
            JPG/JPEG only • Maximum 20 MB per image • Up to{" "}
            {MAX_FILES} images
          </p>
        </div>

        {/* Messages */}
        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
            ⚠️ {error}
          </div>
        )}

        {message && !error && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-700">
            ✓ {message}
          </div>
        )}

        {/* Images */}
        {images.length > 0 && (
          <div className="mt-8">
            <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Your Images
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {images.length}{" "}
                  {images.length === 1 ? "image" : "images"} selected
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={openFilePicker}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600"
                >
                  + Add More
                </button>

                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((image, index) => (
                <div
                  key={image.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="relative flex h-56 items-center justify-center bg-slate-100 p-4">
                    <img
                      src={image.preview}
                      alt={image.file.name}
                      className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
                    />

                    <div className="absolute left-3 top-3 rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-white">
                      Page {index + 1}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeImage(image.id)}
                      className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-red-500 shadow-md transition hover:bg-red-50"
                      aria-label={`Remove ${image.file.name}`}
                    >
                      ×
                    </button>
                  </div>

                  <div className="p-4">
                    <p
                      className="truncate text-sm font-bold text-slate-800"
                      title={image.file.name}
                    >
                      {image.file.name}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {image.width} × {image.height}px
                    </p>

                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() =>
                          moveImage(index, "left")
                        }
                        className="flex-1 rounded-lg border border-slate-200 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        ←
                      </button>

                      <button
                        type="button"
                        disabled={
                          index === images.length - 1
                        }
                        onClick={() =>
                          moveImage(index, "right")
                        }
                        className="flex-1 rounded-lg border border-slate-200 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        →
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Settings */}
            <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-xl font-extrabold text-slate-900">
                PDF Settings
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Choose how your images should appear in the PDF.
              </p>

              <div className="mt-7 grid gap-6 md:grid-cols-3">
                {/* Page size */}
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

                    <option value="original">
                      Original Image Size
                    </option>
                  </select>
                </div>

                {/* Orientation */}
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
                    <option value="auto">
                      Automatic
                    </option>

                    <option value="portrait">
                      Portrait
                    </option>

                    <option value="landscape">
                      Landscape
                    </option>
                  </select>
                </div>

                {/* Margin */}
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">
                    Margin
                  </label>

                  <select
                    value={margin}
                    onChange={(event) =>
                      setMargin(
                        Number(event.target.value)
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                  >
                    <option value={0}>
                      No Margin
                    </option>

                    <option value={6}>
                      Small
                    </option>

                    <option value={12}>
                      Normal
                    </option>

                    <option value={24}>
                      Large
                    </option>
                  </select>
                </div>
              </div>

              {/* Create */}
              <button
                type="button"
                onClick={createPdf}
                disabled={isCreating}
                className="mt-8 w-full rounded-xl bg-blue-600 px-6 py-4 text-base font-extrabold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCreating
                  ? "Creating PDF..."
                  : `Create PDF • ${images.length} ${
                      images.length === 1
                        ? "Page"
                        : "Pages"
                    }`}
              </button>
            </div>
          </div>
        )}

        {/* Empty state */}
        {images.length === 0 && (
          <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <div className="text-5xl">📄</div>

            <h2 className="mt-4 text-xl font-bold text-slate-900">
              Your PDF is waiting
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Add one or more JPG images above. Each image will
              become a separate page in your PDF.
            </p>
          </div>
        )}

        {/* Privacy note */}
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <span className="text-xl">🔒</span>

          <div>
            <h3 className="font-bold text-blue-900">
              Your images stay in your browser
            </h3>

            <p className="mt-1 text-sm leading-6 text-blue-800/80">
              The conversion is performed directly in your
              browser. Your JPG files do not need to be uploaded
              to a server for this conversion.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}