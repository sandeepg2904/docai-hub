"use client";

import { useState } from "react";

export default function ChatPage() {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState("");

  const sendMessage = async () => {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message }),
    });

    const data = await res.json();
    setResponse(data.reply);
  };

  return (
    <main className="p-6 md:p-10">
      <h1 className="text-3xl font-bold">AI Chat</h1>

      <textarea
        className="border w-full p-3 mt-4 rounded"
        rows={4}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Ask anything..."
      />

      <button
        onClick={sendMessage}
        className="mt-4 border px-4 py-2 rounded"
      >
        Send
      </button>

      {response && (
        <div className="mt-6 border rounded p-4">
          <strong>AI:</strong>
          <p>{response}</p>
        </div>
      )}
    </main>
  );
}