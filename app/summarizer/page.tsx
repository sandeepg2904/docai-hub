"use client";

import { useState } from "react";

export default function Summarizer() {
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");

  const summarize = async () => {
    const response = await fetch("/api/summarize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });

    const data = await response.json();
    setSummary(data.summary);
  };

  return (
    <main style={{ padding: "40px" }}>
      <h1>AI Summarizer</h1>

      <textarea
        rows={10}
        cols={80}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <br />
      <br />

      <button onClick={summarize}>
        Summarize
      </button>

      <br />
      <br />

      <textarea
        rows={10}
        cols={80}
        value={summary}
        readOnly
      />
    </main>
  );
}