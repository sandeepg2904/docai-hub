"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function UnlockPdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectFile = (selected: File | null) => {
    setError("");
    setMessage("");

    if (!selected) return;

    if (selected.type !== "application/pdf" &&
        !selected.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF file.");
      return;
    }

    if (selected.size > MAX_FILE_SIZE) {
      setError("File is too large. Maximum size is 50 MB.");
      return;
    }

    setFile(selected);
  };

  const handleInput = (e: ChangeEvent<HTMLInputElement>) => {
    selectFile(e.target.files?.[0] ?? null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    selectFile(e.dataTransfer.files?.[0] ?? null);
  };

  const unlockPdf = async () => {
    if (!file) {
      setError("Please select a PDF first.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("Unlocking your PDF...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      if (password.trim()) {
        formData.append("password", password);
      }

      const response = await fetch("/api/unlock-pdf", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let errorMessage = "Unable to unlock the PDF.";

        try {
          const data = await response.json();
          if (data?.error) {
            errorMessage = data.error;
          }
        } catch {
          // Response wasn't JSON.
        }

        throw new Error(errorMessage);
      }

      const blob = await response.blob();

      if (blob.size === 0) {
        throw new Error("The unlocked PDF is empty.");
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const baseName = file.name.replace(/\.pdf$/i, "");

      link.href = url;
      link.download = `${baseName}-unlocked.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setMessage("PDF unlocked successfully.");
    } catch (err) {
      setMessage("");

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while unlocking the PDF."
      );
    } finally {
      setLoading(false);
    }
  };

  const removeFile = () => {
    setFile(null);
    setPassword("");
    setMessage("");
    setError("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <main className="min-h-screen bg-[#eef1f5] px-4 py-10 text-slate-800">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-[28px] bg-[#eef1f5] shadow-[8px_8px_18px_#cbd0d8,-8px_-8px_18px_#ffffff]">
            <span className="text-4xl">🔓</span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-800">
            Unlock PDF
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-slate-500">
            Remove password protection and PDF restrictions from your document.
          </p>
        </div>

        {/* Main Card */}
        <div className="rounded-[32px] bg-[#eef1f5] p-5 shadow-[12px_12px_28px_#cbd0d8,-12px_-12px_28px_#ffffff] sm:p-8">
          {!file ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer rounded-[26px] border-2 border-dashed p-12 text-center transition ${
                dragging
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-slate-300 hover:border-indigo-400"
              }`}
            >
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#eef1f5] text-3xl shadow-[6px_6px_12px_#cbd0d8,-6px_-6px_12px_#ffffff]">
                📄
              </div>

              <h2 className="text-xl font-semibold">
                Drop your PDF here
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                or click to browse your files
              </p>

              <div className="mt-5 inline-flex rounded-xl bg-[#eef1f5] px-4 py-2 text-xs font-medium text-slate-500 shadow-[inset_3px_3px_7px_#d2d6dc,inset_-3px_-3px_7px_#ffffff]">
                PDF • Maximum 50 MB
              </div>

              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={handleInput}
              />
            </div>
          ) : (
            <div className="space-y-6">
              {/* File */}
              <div className="flex flex-col gap-4 rounded-2xl bg-[#eef1f5] p-5 shadow-[inset_5px_5px_12px_#d1d5db,inset_-5px_-5px_12px_#ffffff] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-100 text-xl">
                    📕
                  </div>

                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {file.name}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={removeFile}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-red-500 shadow-[5px_5px_10px_#cbd0d8,-5px_-5px_10px_#ffffff] transition hover:text-red-600"
                >
                  Remove
                </button>
              </div>

              {/* Password */}
              <div className="rounded-2xl bg-[#eef1f5] p-5 shadow-[inset_4px_4px_10px_#d1d5db,inset_-4px_-4px_10px_#ffffff]">
                <label
                  htmlFor="pdf-password"
                  className="mb-2 block text-sm font-semibold"
                >
                  PDF Password
                </label>

                <input
                  id="pdf-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password if required"
                  className="w-full rounded-xl border-0 bg-[#eef1f5] px-4 py-3 text-slate-800 outline-none shadow-[inset_4px_4px_9px_#d1d5db,inset_-4px_-4px_9px_#ffffff] placeholder:text-slate-400"
                />

                <p className="mt-3 text-xs leading-5 text-slate-500">
                  If the PDF requires a password to open, enter it here.
                  If the PDF only has printing, copying, or editing
                  restrictions, you can leave this field empty.
                </p>
              </div>

              {/* Unlock */}
              <button
                type="button"
                onClick={unlockPdf}
                disabled={loading}
                className="w-full rounded-2xl bg-indigo-600 px-6 py-4 text-base font-bold text-white shadow-[8px_8px_16px_#cbd0d8,-8px_-8px_16px_#ffffff] transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Unlocking PDF..." : "🔓 Unlock PDF"}
              </button>
            </div>
          )}

          {/* Status */}
          {message && (
            <div className="mt-6 rounded-2xl bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-700">
              {message}
            </div>
          )}

          {error && (
            <div className="mt-6 rounded-2xl bg-red-50 px-5 py-4 text-sm font-medium text-red-600">
              {error}
            </div>
          )}
        </div>

        {/* Information */}
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <InfoCard
            icon="🔐"
            title="Password Protected"
            text="Enter the correct PDF password when the document requires one."
          />

          <InfoCard
            icon="🛡️"
            title="Remove Restrictions"
            text="Owner or permission restrictions can be removed without entering a password."
          />

          <InfoCard
            icon="⚡"
            title="Quick Download"
            text="Your unlocked PDF is returned directly to your browser."
          />
        </div>

        <p className="mt-8 text-center text-xs text-slate-400">
          Only unlock PDFs you are authorized to access or modify.
        </p>
      </div>
    </main>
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
    <div className="rounded-2xl bg-[#eef1f5] p-5 text-center shadow-[7px_7px_15px_#cbd0d8,-7px_-7px_15px_#ffffff]">
      <div className="text-2xl">{icon}</div>

      <h3 className="mt-3 font-bold">{title}</h3>

      <p className="mt-2 text-sm leading-6 text-slate-500">
        {text}
      </p>
    </div>
  );
}