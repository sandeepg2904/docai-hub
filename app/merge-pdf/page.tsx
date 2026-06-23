"use client";

import { useState } from "react";

export default function MergePDF() {
  const [files, setFiles] = useState<FileList | null>(null);

  const handleMerge = async () => {
    if (!files) return;

    const formData = new FormData();

    [...files].forEach((file) => {
      formData.append("files", file);
    });

    const response = await fetch(
      "/api/merge-pdf",
      {
        method: "POST",
        body: formData,
      }
    );

    const blob = await response.blob();

    const url = window.URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "merged.pdf";
    a.click();

    window.URL.revokeObjectURL(url);
  };

  return (
    <main style={{ padding: "40px" }}>
      <h1>Merge PDF Tool</h1>

      <input
        type="file"
        multiple
        accept=".pdf"
        onChange={(e) => setFiles(e.target.files)}
      />

      <br />
      <br />

      <button onClick={handleMerge}>
        Merge PDFs
      </button>
    </main>
  );
}