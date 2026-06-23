"use client";

import { useState } from "react";

export default function ChatPDF() {
  const [question, setQuestion] = useState("");

  return (
    <main style={{ padding: "40px" }}>
      <h1>Chat With PDF</h1>

      <input type="file" accept=".pdf" />

      <br /><br />

      <textarea
        rows={4}
        cols={60}
        placeholder="Ask a question about the PDF..."
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />

      <br /><br />

      <button>Ask AI</button>
    </main>
  );
}