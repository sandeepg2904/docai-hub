"use client";

import { useState } from "react";
import Tesseract from "tesseract.js";

export default function OCRPage() {
  const [image, setImage] = useState<File | null>(null);
  const [text, setText] = useState("");

  const extractText = async () => {
    if (!image) return;

    const result = await Tesseract.recognize(
      image,
      "eng"
    );

    setText(result.data.text);
  };

  return (
    <main style={{ padding: "40px" }}>
      <h1>OCR Tool</h1>

      <input
        type="file"
        accept="image/*"
        onChange={(e) =>
          setImage(e.target.files?.[0] || null)
        }
      />

      <br />
      <br />

      <button onClick={extractText}>
        Extract Text
      </button>

      <br />
      <br />

      <textarea
        value={text}
        readOnly
        rows={15}
        cols={80}
      />
    </main>
  );
}