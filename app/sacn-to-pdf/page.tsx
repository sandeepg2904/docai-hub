
"use client";

import { ChangeEvent, useState } from "react";
import { jsPDF } from "jspdf";

type ImageItem = {
  id: string;
  file: File;
  preview: string;
};

export default function ScanToPDFPage() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function resetMessages() {
    setError("");
    setSuccess("");
  }

  function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    resetMessages();

    const selectedFiles = Array.from(event.target.files ?? []);

    const validFiles = selectedFiles.filter((file) =>
      file.type.startsWith("image/"),
    );

    if (validFiles.length !== selectedFiles.length) {
      setError("Only image files are supported.");
    }

    const newImages = validFiles.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
    }));

    setImages((previous) => [...previous, ...newImages]);

    event.target.value = "";
  }

  function removeImage(id: string) {
    resetMessages();

    setImages((previous) => {
      const image = previous.find((item) => item.id === id);

      if (image) {
        URL.revokeObjectURL(image.preview);
      }

      return previous.filter((item) => item.id !== id);
    });
  }

  function moveImage(index: number, direction: -1 | 1) {
    resetMessages();

    const targetIndex = index + direction;

    if (targetIndex < 0 || targetIndex >= images.length) {
      return;
    }

    setImages((previous) => {
      const updated = [...previous];
      const [movedImage] = updated.splice(index, 1);

      updated.splice(targetIndex, 0, movedImage);

      return updated;
    });
  }

  function clearImages() {
    images.forEach((image) => URL.revokeObjectURL(image.preview));

    setImages([]);
    resetMessages();
  }

  function loadImage(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);

      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Unable to load image."));
      };

      image.src = url;
    });
  }

  async function createPDF() {
    resetMessages();

    if (images.length === 0) {
      setError("Please select at least one image.");
      return;
    }

    setIsProcessing(true);

    try {
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 10;
      const maxWidth = pageWidth - margin * 2;
      const maxHeight = pageHeight - margin * 2;

      for (let index = 0; index < images.length; index++) {
        const image = await loadImage(images[index].file);

        if (index > 0) {
          pdf.addPage();
        }

        const imageRatio = image.width / image.height;

        let width = maxWidth;
        let height = width / imageRatio;

        if (height > maxHeight) {
          height = maxHeight;
          width = height * imageRatio;
        }

        const x = (pageWidth - width) / 2;
        const y = (pageHeight - height) / 2;

        const format = images[index].file.type
          .toLowerCase()
          .includes("png")
          ? "PNG"
          : "JPEG";

        pdf.addImage(
          image,
          format,
          x,
          y,
          width,
          height,
          undefined,
          "FAST",
        );
      }

      pdf.save("scanned-document.pdf");

      setSuccess(
        `${images.length} image(s) successfully converted into a PDF.`,
      );
    } catch {
      setError("Unable to create PDF. Please try different images.");
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 px-4 py-12 dark:from-gray-950 dark:via-gray-900 dark:to-blue-950">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10 text-center">
          <span className="inline-flex rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            PDF CONVERTER
          </span>

          <h1 className="mt-5 text-4xl font-extrabold text-gray-900 dark:text-white sm:text-5xl">
            Scan to PDF
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-gray-600 dark:text-gray-300">
            Convert images from your device into a professional PDF
            document. Arrange the images before downloading.
          </p>
        </div>

        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900 sm:p-8">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 px-6 py-12 text-center transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-3xl text-white">
              📷
            </div>

            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              Add document images
            </h2>

            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
              Select one or multiple JPG, PNG, or other image files
            </p>

            <span className="mt-5 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white">
              Choose Images
            </span>

            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          {images.length > 0 && (
            <div className="mt-8">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                    Your document pages
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    {images.length} image(s) selected
                  </p>
                </div>

                <button
                  type="button"
                  onClick={clearImages}
                  className="rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"
                >
                  Clear All
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {images.map((image, index) => (
                  <div
                    key={image.id}
                    className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
                  >
                    <div className="relative aspect-[3/4] bg-white dark:bg-gray-700">
                      <img
                        src={image.preview}
                        alt={`Document page ${index + 1}`}
                        className="h-full w-full object-contain"
                      />

                      <span className="absolute left-2 top-2 rounded-md bg-gray-900/75 px-2 py-1 text-xs font-bold text-white">
                        {index + 1}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeImage(image.id)}
                        aria-label={`Remove image ${index + 1}`}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-sm font-bold text-white hover:bg-red-700"
                      >
                        ×
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-1 p-2">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveImage(index, -1)}
                        className="flex-1 rounded-md bg-white py-2 text-sm font-bold text-gray-700 hover:bg-blue-100 disabled:opacity-30 dark:bg-gray-700 dark:text-gray-200"
                      >
                        ←
                      </button>

                      <button
                        type="button"
                        disabled={index === images.length - 1}
                        onClick={() => moveImage(index, 1)}
                        className="flex-1 rounded-md bg-white py-2 text-sm font-bold text-gray-700 hover:bg-blue-100 disabled:opacity-30 dark:bg-gray-700 dark:text-gray-200"
                      >
                        →
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={createPDF}
                disabled={isProcessing}
                className="mt-8 w-full rounded-xl bg-blue-600 px-6 py-4 text-sm font-bold text-white shadow-lg transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {isProcessing
                  ? "Creating PDF..."
                  : "Create and Download PDF"}
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300"
            >
              {success}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}