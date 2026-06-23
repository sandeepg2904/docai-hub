export default function Home() {
  const tools = [
    { name: "Merge PDF", link: "/merge-pdf" },
    { name: "Split PDF", link: "/split-pdf" },
    { name: "Compress PDF", link: "/compress-pdf" },
    { name: "OCR Tool", link: "/ocr" },
    { name: "AI Summarizer", link: "/summarizer" },
    { name: "Chat With PDF", link: "/chat-pdf" },
    { name: "Image To Text", link: "/image-to-text" },
    { name: "PDF To Word", link: "/pdf-to-word" },
  ];

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      {/* Navbar */}
      <nav className="flex justify-between items-center px-8 py-6 border-b border-gray-800">
        <h1 className="text-2xl font-bold text-blue-500">
          🚀 DocAI Hub
        </h1>

        <a href="/login">
          <button className="bg-blue-600 px-4 py-2 rounded-lg hover:bg-blue-700">
            Login
          </button>
        </a>
      </nav>

      {/* Hero Section */}
      <section className="text-center py-20 px-6">
        <h1 className="text-6xl font-bold mb-6">
          All PDF & AI Tools
          <br />
          In One Place
        </h1>

        <p className="text-gray-400 text-xl mb-8">
          Merge, Split, Compress, OCR and Chat with PDFs using AI.
        </p>

        <a href="/dashboard">
           <button className="bg-green-600 px-4 py-2 rounded-lg">
             Dashboard
           </button>
        </a>

        <a href="/merge-pdf">
          <button className="bg-blue-600 px-8 py-4 rounded-xl text-lg hover:bg-blue-700">
            Get Started
          </button>
        </a>
      </section>

      {/* Tools Section */}
      <section className="max-w-6xl mx-auto px-6">
        <h2 className="text-3xl font-bold mb-8">
          Popular Tools
        </h2>

        <div className="grid md:grid-cols-3 gap-6">
          {tools.map((tool) => (
            <a
              key={tool.name}
              href={tool.link}
              className="bg-gray-900 border border-gray-800 rounded-xl p-6 hover:border-blue-500 transition"
            >
              <h3 className="text-xl font-semibold">
                {tool.name}
              </h3>

              <p className="text-gray-400 mt-2">
                Open Tool →
              </p>
            </a>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold mb-8">
          Why Choose DocAI Hub?
        </h2>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-gray-900 p-6 rounded-xl">
            ⚡ Fast PDF Processing
          </div>

          <div className="bg-gray-900 p-6 rounded-xl">
            🤖 AI Powered Tools
          </div>

          <div className="bg-gray-900 p-6 rounded-xl">
            🔒 Secure File Handling
          </div>

          <div className="bg-gray-900 p-6 rounded-xl">
            📚 Student Friendly
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="text-center py-8 border-t border-gray-800">
        <p className="text-gray-500">
          © 2026 DocAI Hub. All Rights Reserved.
        </p>
      </footer>
    </main>
  );
}