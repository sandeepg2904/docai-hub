"use client";

import { ChangeEvent, DragEvent, FormEvent, useRef, useState } from "react";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

type EncryptionAlgorithm = "Aes256Bit" | "Aes128Bit" | "Standard128Bit" | "Standard40Bit";

type PermissionKey =
  | "printDocument"
  | "copyContents"
  | "modifyContents"
  | "modifyAnnotations"
  | "fillFormFields"
  | "assembleDocument";

const permissions: Array<{ key: PermissionKey; label: string; description: string }> = [
  { key: "printDocument", label: "Printing", description: "Allow the protected PDF to be printed." },
  { key: "copyContents", label: "Copy text & graphics", description: "Allow copying or extracting content." },
  { key: "modifyContents", label: "Edit document", description: "Allow changes to document contents." },
  { key: "modifyAnnotations", label: "Annotations & form editing", description: "Allow annotations and editing interactive fields." },
  { key: "fillFormFields", label: "Fill existing forms", description: "Allow users to fill existing form fields." },
  { key: "assembleDocument", label: "Organize pages", description: "Allow inserting, rotating, deleting pages and bookmarks." },
];

export default function ProtectPdfPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [userPassword, setUserPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [encryptionAlgorithm, setEncryptionAlgorithm] = useState<EncryptionAlgorithm>("Aes256Bit");
  const [encryptMeta, setEncryptMeta] = useState(false);
  const [allowEverything, setAllowEverything] = useState(false);
  const [permissionState, setPermissionState] = useState<Record<PermissionKey, boolean>>({
    printDocument: false,
    copyContents: false,
    modifyContents: false,
    modifyAnnotations: false,
    fillFormFields: false,
    assembleDocument: false,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isProtecting, setIsProtecting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function selectFile(nextFile: File | null) {
    setError("");
    setSuccess("");

    if (!nextFile) return;
    if (nextFile.type !== "application/pdf" && !nextFile.name.toLowerCase().endsWith(".pdf")) {
      setError("Please choose a PDF file.");
      return;
    }
    if (nextFile.size > MAX_FILE_SIZE) {
      setError("PDF files must be 50 MB or smaller.");
      return;
    }
    if (nextFile.size === 0) {
      setError("The selected PDF is empty.");
      return;
    }

    setFile(nextFile);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0] ?? null);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0] ?? null);
  }

  function clearFile() {
    setFile(null);
    setError("");
    setSuccess("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function updatePermission(key: PermissionKey, checked: boolean) {
    setPermissionState((current) => ({ ...current, [key]: checked }));
  }

  async function protectPdf(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!file) {
      setError("Please upload a PDF first.");
      return;
    }
    if (!userPassword) {
      setError("Please enter a password.");
      return;
    }
    if (userPassword.length < 4) {
      setError("Password must be at least 4 characters long.");
      return;
    }
    if (userPassword !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    if (ownerPassword && ownerPassword.length < 4) {
      setError("Owner password must be at least 4 characters long.");
      return;
    }

    setIsProtecting(true);

    try {
      const body = new FormData();
      body.append("file", file);
      body.append("userPassword", userPassword);
      body.append("ownerPassword", ownerPassword);
      body.append("encryptionAlgorithm", encryptionAlgorithm);
      body.append("encryptMeta", String(encryptMeta));
      body.append("allowEverything", String(allowEverything));

      for (const permission of permissions) {
        body.append(permission.key, String(permissionState[permission.key]));
      }

      const response = await fetch("/api/protect-pdf", {
        method: "POST",
        body,
      });

      if (!response.ok) {
        let message = "Unable to protect the PDF.";
        try {
          const data = await response.json();
          if (data?.error) message = data.error;
        } catch {
          // Use the fallback message when the response is not JSON.
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `${file.name.replace(/\.pdf$/i, "")}-protected.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);

      setSuccess("Your protected PDF has been downloaded successfully.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Something went wrong while protecting the PDF.");
    } finally {
      setIsProtecting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(186,230,253,0.75),_transparent_35%),radial-gradient(circle_at_bottom_right,_rgba(221,214,254,0.75),_transparent_35%),linear-gradient(135deg,#f8fbff_0%,#eef4ff_45%,#f8f5ff_100%)] px-4 py-10 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] border border-white/80 bg-white/70 text-3xl shadow-[8px_8px_22px_rgba(148,163,184,0.22),-8px_-8px_22px_rgba(255,255,255,0.9)] backdrop-blur">
            🔐
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Protect PDF</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Add strong password protection to your PDF and control what recipients can print, copy, edit, or change.
          </p>
        </div>

        <form onSubmit={protectPdf} className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="rounded-[30px] border border-white/80 bg-white/65 p-5 shadow-[12px_12px_32px_rgba(148,163,184,0.2),-12px_-12px_32px_rgba(255,255,255,0.95)] backdrop-blur-xl sm:p-7">
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-[24px] border-2 border-dashed p-8 text-center transition sm:p-12 ${
                isDragging
                  ? "border-sky-400 bg-sky-50/80"
                  : "border-slate-200 bg-slate-50/70 hover:border-sky-300 hover:bg-white/80"
              }`}
            >
              <input ref={inputRef} type="file" accept="application/pdf,.pdf" onChange={handleInputChange} className="hidden" />

              {!file ? (
                <>
                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-3xl shadow-[6px_6px_16px_rgba(148,163,184,0.2),-6px_-6px_16px_rgba(255,255,255,0.9)]">
                    📄
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">Drop your PDF here</h2>
                  <p className="mt-2 text-sm text-slate-500">or choose a file from your computer</p>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="mt-6 rounded-2xl bg-slate-900 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-slate-800"
                  >
                    Choose PDF
                  </button>
                  <p className="mt-4 text-xs font-medium text-slate-400">PDF only · Maximum 50 MB</p>
                </>
              ) : (
                <div className="mx-auto max-w-xl">
                  <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white/90 p-4 text-left shadow-sm">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xl">📕</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-slate-800">{file.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB · PDF</p>
                    </div>
                    <button type="button" onClick={clearFile} className="rounded-xl px-3 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 hover:text-red-600">
                      Remove
                    </button>
                  </div>
                  <button type="button" onClick={() => inputRef.current?.click()} className="mt-4 text-sm font-bold text-sky-600 hover:text-sky-700">
                    Choose another PDF
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-bold text-slate-700">Open password</span>
                <input
                  type="password"
                  value={userPassword}
                  onChange={(event) => setUserPassword(event.target.value)}
                  placeholder="Enter password"
                  autoComplete="new-password"
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                />
                <span className="mt-1.5 block text-xs text-slate-400">At least 4 characters.</span>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-bold text-slate-700">Confirm password</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                />
              </label>
            </div>

            <label className="mt-4 block">
              <span className="mb-2 block text-sm font-bold text-slate-700">Owner password <span className="font-normal text-slate-400">(optional)</span></span>
              <input
                type="password"
                value={ownerPassword}
                onChange={(event) => setOwnerPassword(event.target.value)}
                placeholder="Needed to change permissions later"
                autoComplete="new-password"
                className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
              />
            </label>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-bold text-slate-700">Encryption</span>
                <select
                  value={encryptionAlgorithm}
                  onChange={(event) => setEncryptionAlgorithm(event.target.value as EncryptionAlgorithm)}
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3.5 text-sm font-semibold outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                >
                  <option value="Aes256Bit">AES-256 (recommended)</option>
                  <option value="Aes128Bit">AES-128</option>
                  <option value="Standard128Bit">Standard 128-bit</option>
                  <option value="Standard40Bit">Standard 40-bit</option>
                </select>
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3.5">
                <input type="checkbox" checked={encryptMeta} onChange={(event) => setEncryptMeta(event.target.checked)} className="h-5 w-5 accent-sky-600" />
                <span>
                  <span className="block text-sm font-bold text-slate-700">Encrypt metadata</span>
                  <span className="block text-xs text-slate-400">Also encrypt PDF metadata.</span>
                </span>
              </label>
            </div>
          </section>

          <section className="rounded-[30px] border border-white/80 bg-white/65 p-5 shadow-[12px_12px_32px_rgba(148,163,184,0.2),-12px_-12px_32px_rgba(255,255,255,0.95)] backdrop-blur-xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-slate-900">Permissions</h2>
                <p className="mt-1 text-sm leading-5 text-slate-500">Choose what recipients are allowed to do.</p>
              </div>
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-bold text-slate-600">
                <input
                  type="checkbox"
                  checked={allowEverything}
                  onChange={(event) => setAllowEverything(event.target.checked)}
                  className="h-4 w-4 accent-sky-600"
                />
                Allow all
              </label>
            </div>

            <div className="mt-5 space-y-3">
              {permissions.map((permission) => (
                <label key={permission.key} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${permissionState[permission.key] || allowEverything ? "border-sky-200 bg-sky-50/80" : "border-slate-200 bg-white/70 hover:border-slate-300"}`}>
                  <input
                    type="checkbox"
                    checked={permissionState[permission.key]}
                    disabled={allowEverything}
                    onChange={(event) => updatePermission(permission.key, event.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-sky-600"
                  />
                  <span>
                    <span className="block text-sm font-bold text-slate-800">{permission.label}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-slate-500">{permission.description}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-sky-100 bg-sky-50/70 p-4 text-xs leading-5 text-slate-600">
              <strong className="text-slate-800">How it works:</strong> your PDF is sent to ConvertAPI for encryption and returned as a protected PDF. This page does not store your password in the browser after the request.
            </div>

            {error && (
              <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {error}
              </div>
            )}

            {success && (
              <div role="status" className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={isProtecting || !file}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-slate-900 px-5 py-4 text-sm font-black text-white shadow-[0_12px_24px_rgba(15,23,42,0.2)] transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
            >
              {isProtecting ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Protecting PDF…
                </>
              ) : (
                <>🔐 Protect & Download PDF</>
              )}
            </button>
          </section>
        </form>

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {[
            ["🔒", "Password protected", "Require a password before the PDF can be opened."],
            ["🛡️", "AES-256 encryption", "Use strong PDF encryption for sensitive documents."],
            ["⚙️", "Permission controls", "Control printing, copying, editing and page changes."],
          ].map(([icon, title, description]) => (
            <div key={title} className="rounded-2xl border border-white/80 bg-white/55 p-5 text-center shadow-[8px_8px_20px_rgba(148,163,184,0.14),-8px_-8px_20px_rgba(255,255,255,0.9)] backdrop-blur">
              <div className="text-2xl">{icon}</div>
              <h3 className="mt-2 text-sm font-black text-slate-800">{title}</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
