"use client";

import {
  ChangeEvent,
  DragEvent,
  useMemo,
  useRef,
  useState,
} from "react";

type PDFFile = {
  id: string;
  file: File;
};

const MAX_FILES = 20;
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_TOTAL_SIZE = 200 * 1024 * 1024;

export default function MergePDF() {
  const [files, setFiles] = useState<PDFFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [draggedIndex, setDraggedIndex] =
    useState<number | null>(null);

  const inputRef =
    useRef<HTMLInputElement | null>(null);

  const totalSize = useMemo(() => {
    return files.reduce(
      (total, item) => total + item.file.size,
      0
    );
  }, [files]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) {
      return "0 B";
    }

    const units = [
      "B",
      "KB",
      "MB",
      "GB",
    ];

    const index = Math.floor(
      Math.log(bytes) / Math.log(1024)
    );

    return `${(
      bytes /
      Math.pow(1024, index)
    ).toFixed(index === 0 ? 0 : 2)} ${
      units[index]
    }`;
  };

  const createFileId = (file: File) => {
    return [
      file.name,
      file.size,
      file.lastModified,
    ].join("-");
  };

  const validateFiles = (
    selectedFiles: File[]
  ) => {
    if (selectedFiles.length === 0) {
      return "Please select at least one PDF file.";
    }

    if (
      files.length +
        selectedFiles.length >
      MAX_FILES
    ) {
      return `You can merge a maximum of ${MAX_FILES} PDF files at once.`;
    }

    for (const file of selectedFiles) {
      const isPDF =
        file.type ===
          "application/pdf" ||
        file.name
          .toLowerCase()
          .endsWith(".pdf");

      if (!isPDF) {
        return `"${file.name}" is not a PDF file.`;
      }

      if (file.size === 0) {
        return `"${file.name}" is empty.`;
      }

      if (file.size > MAX_FILE_SIZE) {
        return `"${file.name}" is larger than the 50 MB per-file limit.`;
      }
    }

    const existingIds = new Set(
      files.map((item) => item.id)
    );

    const newIds = new Set<string>();

    for (const file of selectedFiles) {
      const id = createFileId(file);

      if (
        existingIds.has(id) ||
        newIds.has(id)
      ) {
        return `"${file.name}" has already been added.`;
      }

      newIds.add(id);
    }

    const newTotal =
      totalSize +
      selectedFiles.reduce(
        (sum, file) =>
          sum + file.size,
        0
      );

    if (newTotal > MAX_TOTAL_SIZE) {
      return "The total selected file size cannot exceed 200 MB.";
    }

    return "";
  };

  const addFiles = (
    selectedFiles: File[]
  ) => {
    setError("");
    setSuccess("");

    const validationError =
      validateFiles(selectedFiles);

    if (validationError) {
      setError(validationError);
      return;
    }

    const newFiles =
      selectedFiles.map((file) => ({
        id: createFileId(file),
        file,
      }));

    setFiles((current) => [
      ...current,
      ...newFiles,
    ]);
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles =
      Array.from(
        event.target.files || []
      );

    addFiles(selectedFiles);

    // Allows selecting the same file again later.
    event.target.value = "";
  };

  const handleDragOver = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    event.dataTransfer.dropEffect =
      "copy";

    setIsDragging(true);
  };

  const handleDragLeave = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    setIsDragging(false);

    const droppedFiles =
      Array.from(
        event.dataTransfer.files
      );

    addFiles(droppedFiles);
  };

  const removeFile = (
    id: string
  ) => {
    setFiles((current) =>
      current.filter(
        (item) => item.id !== id
      )
    );

    setError("");
    setSuccess("");
  };

  const clearFiles = () => {
    setFiles([]);
    setError("");
    setSuccess("");
    setDraggedIndex(null);
  };

  const moveFile = (
    fromIndex: number,
    toIndex: number
  ) => {
    if (
      fromIndex === toIndex ||
      toIndex < 0 ||
      toIndex >= files.length
    ) {
      return;
    }

    setFiles((current) => {
      const updated = [
        ...current,
      ];

      const [moved] =
        updated.splice(
          fromIndex,
          1
        );

      updated.splice(
        toIndex,
        0,
        moved
      );

      return updated;
    });
  };

  const handleDragStart = (
    index: number
  ) => {
    setDraggedIndex(index);
  };

  const handleFileReorderDrop = (
    targetIndex: number
  ) => {
    if (
      draggedIndex === null
    ) {
      return;
    }

    moveFile(
      draggedIndex,
      targetIndex
    );

    setDraggedIndex(null);
  };

  const handleMerge = async () => {
    setError("");
    setSuccess("");

    if (files.length < 2) {
      setError(
        "Please add at least two PDF files to merge."
      );
      return;
    }

    if (totalSize > MAX_TOTAL_SIZE) {
      setError(
        "The total file size exceeds the 200 MB limit."
      );
      return;
    }

    setIsMerging(true);

    try {
      const formData =
        new FormData();

      files.forEach(
        ({ file }) => {
          formData.append(
            "files",
            file
          );
        }
      );

      const response =
        await fetch(
          "/api/merge-pdf",
          {
            method: "POST",
            body: formData,
          }
        );

      if (!response.ok) {
        let message =
          "Unable to merge PDF files.";

        try {
          const data =
            await response.json();

          if (
            data?.error
          ) {
            message =
              data.error;
          }
        } catch {
          // Ignore invalid JSON response.
        }

        throw new Error(
          message
        );
      }

      const blob =
        await response.blob();

      if (
        blob.size === 0
      ) {
        throw new Error(
          "The server returned an empty PDF."
        );
      }

      const url =
        window.URL.createObjectURL(
          blob
        );

      const link =
        document.createElement(
          "a"
        );

      link.href = url;
      link.download =
        "merged.pdf";

      document.body.appendChild(
        link
      );

      link.click();

      link.remove();

      window.URL.revokeObjectURL(
        url
      );

      setSuccess(
        "Your PDFs were merged successfully. The merged file has been downloaded."
      );
    } catch (mergeError) {
      console.error(
        "Merge PDF error:",
        mergeError
      );

      setError(
        mergeError instanceof
          Error
          ? mergeError.message
          : "Something went wrong while merging the PDFs."
      );
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            <span>PDF TOOL</span>
            <span>•</span>
            <span>FAST & SECURE</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Merge PDF
          </h1>

          <p className="mt-3 max-w-2xl text-slate-400">
            Combine multiple PDF documents
            into a single PDF while
            preserving the page order.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
          >
            <span className="text-lg">
              ⚠️
            </span>

            <div>
              <p className="font-semibold">
                Unable to continue
              </p>

              <p className="mt-1">
                {error}
              </p>
            </div>
          </div>
        )}

        {/* Success */}
        {success && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"
          >
            <span className="text-lg">
              ✓
            </span>

            <div>
              <p className="font-semibold">
                Merge complete
              </p>

              <p className="mt-1">
                {success}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">

          {/* Main editor */}
          <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">

            <div className="border-b border-slate-800 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-semibold">
                    Your PDF files
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Add files and arrange
                    them in the order you
                    want.
                  </p>
                </div>

                {files.length > 0 && (
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
                    {files.length}{" "}
                    {files.length === 1
                      ? "file"
                      : "files"}
                  </span>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6">

              {/* Drop zone */}
              <div
                onDragOver={
                  handleDragOver
                }
                onDragLeave={
                  handleDragLeave
                }
                onDrop={
                  handleDrop
                }
                onClick={() =>
                  inputRef.current?.click()
                }
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition sm:p-10 ${
                  isDragging
                    ? "border-blue-400 bg-blue-500/10"
                    : "border-slate-700 bg-slate-950 hover:border-blue-500 hover:bg-slate-900"
                }`}
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-3xl">
                  📄
                </div>

                <h3 className="text-lg font-semibold">
                  {isDragging
                    ? "Drop your PDFs here"
                    : "Upload your PDF files"}
                </h3>

                <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                  Drag and drop PDFs here,
                  or click to browse your
                  computer.
                </p>

                <div className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold transition hover:bg-blue-500">
                  Choose PDF files
                </div>

                <p className="mt-4 text-xs text-slate-600">
                  Maximum {MAX_FILES} files
                  • 50 MB per file
                  • 200 MB total
                </p>

                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept="application/pdf,.pdf"
                  onChange={
                    handleFileChange
                  }
                  className="hidden"
                />
              </div>

              {/* File list */}
              {files.length > 0 && (
                <div className="mt-7">

                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">
                        Merge order
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        Drag files to
                        reorder them.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={
                        clearFiles
                      }
                      disabled={
                        isMerging
                      }
                      className="text-sm font-medium text-red-400 transition hover:text-red-300 disabled:opacity-50"
                    >
                      Clear all
                    </button>
                  </div>

                  <div className="space-y-2">
                    {files.map(
                      (item, index) => (
                        <div
                          key={
                            item.id
                          }
                          draggable={
                            !isMerging
                          }
                          onDragStart={() =>
                            handleDragStart(
                              index
                            )
                          }
                          onDragOver={(
                            event
                          ) =>
                            event.preventDefault()
                          }
                          onDrop={() =>
                            handleFileReorderDrop(
                              index
                            )
                          }
                          className={`group flex items-center gap-3 rounded-xl border p-3 transition ${
                            draggedIndex ===
                            index
                              ? "border-blue-500 bg-blue-500/10 opacity-60"
                              : "border-slate-800 bg-slate-950 hover:border-slate-700"
                          }`}
                        >
                          {/* Drag handle */}
                          <div
                            className="hidden cursor-grab text-slate-600 sm:block"
                            title="Drag to reorder"
                          >
                            ⋮⋮
                          </div>

                          {/* Number */}
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-400">
                            {index +
                              1}
                          </div>

                          {/* PDF icon */}
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-lg">
                            📄
                          </div>

                          {/* File details */}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-200">
                              {
                                item.file
                                  .name
                              }
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              {formatBytes(
                                item.file
                                  .size
                              )}
                            </p>
                          </div>

                          {/* Move buttons */}
                          <div className="hidden items-center gap-1 sm:flex">
                            <button
                              type="button"
                              aria-label={`Move ${item.file.name} up`}
                              disabled={
                                index ===
                                  0 ||
                                isMerging
                              }
                              onClick={() =>
                                moveFile(
                                  index,
                                  index -
                                    1
                                )
                              }
                              className="rounded-lg px-2 py-1 text-slate-500 transition hover:bg-slate-800 hover:text-white disabled:opacity-20"
                            >
                              ↑
                            </button>

                            <button
                              type="button"
                              aria-label={`Move ${item.file.name} down`}
                              disabled={
                                index ===
                                  files.length -
                                    1 ||
                                isMerging
                              }
                              onClick={() =>
                                moveFile(
                                  index,
                                  index +
                                    1
                                )
                              }
                              className="rounded-lg px-2 py-1 text-slate-500 transition hover:bg-slate-800 hover:text-white disabled:opacity-20"
                            >
                              ↓
                            </button>
                          </div>

                          {/* Remove */}
                          <button
                            type="button"
                            aria-label={`Remove ${item.file.name}`}
                            disabled={
                              isMerging
                            }
                            onClick={() =>
                              removeFile(
                                item.id
                              )
                            }
                            className="rounded-lg p-2 text-slate-600 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-30"
                          >
                            ×
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Empty state */}
              {files.length ===
                0 && (
                <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/50 p-5 text-center">
                  <p className="text-sm text-slate-500">
                    No PDF files selected
                    yet.
                  </p>
                </div>
              )}

              {/* Merge button */}
              <button
                type="button"
                onClick={
                  handleMerge
                }
                disabled={
                  files.length < 2 ||
                  isMerging
                }
                className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold shadow-lg shadow-blue-900/20 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
              >
                {isMerging ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Merging PDFs...
                  </>
                ) : (
                  <>
                    <span>Merge PDFs</span>
                    {files.length >=
                      2 && (
                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs">
                        {files.length}
                      </span>
                    )}
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Sidebar */}
          <aside className="space-y-5">

            {/* Summary */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="font-semibold">
                Merge summary
              </h2>

              <div className="mt-5 space-y-4">

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    PDF files
                  </span>

                  <span className="font-semibold">
                    {files.length}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Total size
                  </span>

                  <span className="font-semibold">
                    {formatBytes(
                      totalSize
                    )}
                  </span>
                </div>

                <div className="h-px bg-slate-800" />

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Status
                  </span>

                  <span
                    className={`text-sm font-medium ${
                      files.length >=
                      2
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }`}
                  >
                    {files.length >=
                    2
                      ? "Ready"
                      : "Add 2+ files"}
                  </span>
                </div>
              </div>
            </div>

            {/* Features */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="font-semibold">
                What you get
              </h2>

              <div className="mt-4 space-y-3 text-sm text-slate-400">

                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Preserve PDF page
                    quality
                  </span>
                </div>

                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Control the merge
                    order
                  </span>
                </div>

                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Download one
                    combined PDF
                  </span>
                </div>

                <div className="flex gap-3">
                  <span className="text-emerald-400">
                    ✓
                  </span>
                  <span>
                    Works directly from
                    your browser
                  </span>
                </div>
              </div>
            </div>

            {/* Limits */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="font-semibold">
                File limits
              </h2>

              <div className="mt-4 space-y-2 text-xs text-slate-500">
                <p>
                  Maximum files:{" "}
                  <span className="text-slate-300">
                    {MAX_FILES}
                  </span>
                </p>

                <p>
                  Maximum per file:{" "}
                  <span className="text-slate-300">
                    50 MB
                  </span>
                </p>

                <p>
                  Maximum total:{" "}
                  <span className="text-slate-300">
                    200 MB
                  </span>
                </p>
              </div>
            </div>
          </aside>
        </div>

        {/* Footer information */}
        <div className="mt-8 text-center text-xs text-slate-600">
          Your PDF files are processed by
          the DocAI Hub merge service and
          returned as a single PDF.
        </div>
      </div>
    </main>
  );
}