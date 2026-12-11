import Link from "next/link";

const popularTools = [
  {
    name: "Merge PDF",
    description: "Combine multiple PDF files into one document.",
    href: "/merge-pdf",
    icon: "📄",
    color: "blue",
  },
  {
    name: "Split PDF",
    description: "Separate PDF pages into individual documents.",
    href: "/split-pdf",
    icon: "✂️",
    color: "violet",
  },
  {
    name: "Compress PDF",
    description: "Reduce PDF file size while maintaining quality.",
    href: "/compress-pdf",
    icon: "📦",
    color: "emerald",
  },
  {
    name: "OCR",
    description: "Extract editable text from scanned documents.",
    href: "/ocr",
    icon: "🔍",
    color: "orange",
  },
  {
    name: "Image To Text",
    description: "Convert images into editable text.",
    href: "/image-to-text",
    icon: "🖼️",
    color: "cyan",
  },
  {
    name: "SnapEdit AI",
    description: "Edit and enhance screenshots with AI.",
    href: "/snapedit",
    icon: "✨",
    color: "rose",
  },
  {
    name: "JPG to PDF",
    description: "Convert JPG images into PDF documents.",
    href: "/jpg-to-pdf",
    icon: "🖼️",
    color: "pink",
  },
  {
    name: "PDF To Word",
    description: "Convert PDF documents into Word files.",
    href: "/pdf-to-word",
    icon: "📝",
    color: "indigo",
  },
  {
    name: "AI Summarizer",
    description: "Summarize lengthy documents using AI.",
    href: "/summarizer",
    icon: "🤖",
    color: "purple",
  },
  {
    name: "Chat With PDF",
    description: "Ask questions and interact with your PDF.",
    href: "/chat-pdf",
    icon: "💬",
    color: "sky",
  },
  {
    name: "Protect PDF",
    description: "Protect PDF files with password security.",
    href: "/protect-pdf",
    icon: "🔐",
    color: "green",
  },

  // NEW
  {
    name: "PDF Page Editor",
    description: "Crop, delete and swap PDF pages in one tool.",
    href: "/pdf-page-editor",
    icon: "🛠️",
    color: "pink",
  },

  {
    name: "Scan to PDF",
    description: "Turn images and scans into a PDF document.",
    href: "/scan-to-pdf",
    icon: "📷",
    color: "amber",
  },
];

const featureCategories = [
  {
    title: "Organize PDF",
    description: "Manage, arrange and extract pages from PDF files.",
    icon: "📂",
    color: "blue",
    tools: [
      {
        name: "Merge PDF",
        description: "Combine multiple PDFs into one file.",
        href: "/merge-pdf",
        icon: "📄",
      },
      {
        name: "Split PDF",
        description: "Split a PDF into separate documents.",
        href: "/split-pdf",
        icon: "✂️",
      },
      {
        name: "Remove Pages",
        description: "Remove unwanted pages from a PDF.",
        href: "/remove-pages",
        icon: "🗑️",
      },
      {
        name: "Extract Pages",
        description: "Extract selected pages from a PDF.",
        href: "/extract-pages",
        icon: "📑",
      },
      {
        name: "Organize PDF",
        description: "Reorder PDF pages easily.",
        href: "/organize-pdf",
        icon: "↕️",
      },
      {
        name: "Scan to PDF",
        description: "Create PDFs from scanned images.",
        href: "/scan-to-pdf",
        icon: "📷",
      },
    ],
  },

  {
    title: "Optimize PDF",
    description: "Improve PDF size, quality and text accessibility.",
    icon: "⚡",
    color: "emerald",
    tools: [
      {
        name: "Compress PDF",
        description: "Reduce PDF file size.",
        href: "/compress-pdf",
        icon: "📦",
      },
      {
        name: "Repair PDF",
        description: "Repair damaged or problematic PDF files.",
        href: "/repair-pdf",
        icon: "🛠️",
      },
      {
        name: "OCR PDF",
        description: "Make scanned PDF text searchable.",
        href: "/ocr",
        icon: "🔍",
      },
    ],
  },

  {
    title: "Convert to PDF",
    description: "Convert different file formats into PDF.",
    icon: "🔄",
    color: "purple",
    tools: [
      {
        name: "JPG to PDF",
        description: "Convert JPG images into PDF.",
        href: "/jpg-to-pdf",
        icon: "🖼️",
      },
      {
        name: "Word to PDF",
        description: "Convert Word documents to PDF.",
        href: "/word-to-pdf",
        icon: "📝",
      },
      {
        name: "PowerPoint to PDF",
        description: "Convert presentations to PDF.",
        href: "/powerpoint-to-pdf",
        icon: "📊",
      },
      {
        name: "Excel to PDF",
        description: "Convert spreadsheets to PDF.",
        href: "/excel-to-pdf",
        icon: "📈",
      },
      {
        name: "HTML to PDF",
        description: "Convert web pages and HTML to PDF.",
        href: "/html-to-pdf",
        icon: "🌐",
      },
    ],
  },

  {
    title: "Convert from PDF",
    description: "Convert PDF documents into popular formats.",
    icon: "📤",
    color: "orange",
    tools: [
      {
        name: "PDF to JPG",
        description: "Convert PDF pages into JPG images.",
        href: "/pdf-to-jpg",
        icon: "🖼️",
      },
      {
        name: "PDF to Word",
        description: "Convert PDFs into Word documents.",
        href: "/pdf-to-word",
        icon: "📝",
      },
      {
        name: "PDF to PowerPoint",
        description: "Convert PDFs into presentations.",
        href: "/pdf-to-powerpoint",
        icon: "📊",
      },
      {
        name: "PDF to Excel",
        description: "Convert PDFs into Excel spreadsheets.",
        href: "/pdf-to-excel",
        icon: "📈",
      },
      {
        name: "PDF/A",
        description: "Convert documents to archival PDF format.",
        href: "/pdf-a",
        icon: "🗄️",
      },
    ],
  },

  {
    title: "Edit PDF",
    description: "Edit and customize your PDF documents.",
    icon: "✏️",
    color: "pink",
    tools: [
      {
        name: "Rotate PDF",
        description: "Rotate PDF pages.",
        href: "/rotate-pdf",
        icon: "🔄",
      },
      {
        name: "Page Numbers",
        description: "Add page numbers to PDF files.",
        href: "/page-numbers",
        icon: "🔢",
      },
      {
        name: "Watermark",
        description: "Add text or image watermarks.",
        href: "/watermark",
        icon: "💧",
      },
      {
        name: "Crop PDF",
        description: "Crop PDF pages and margins.",
        href: "/crop-pdf",
        icon: "✂️",
      },

      // NEW
      {
        name: "PDF Page Editor",
        description: "Crop, delete and swap PDF pages in one tool.",
        href: "/pdf-page-editor",
        icon: "🛠️",
      },

      {
        name: "Edit PDF",
        description: "Edit PDF content and elements.",
        href: "/edit-pdf",
        icon: "✏️",
      },
      {
        name: "PDF Forms",
        description: "Create and work with PDF forms.",
        href: "/pdf-forms",
        icon: "📋",
      },
    ],
  },

  {
    title: "PDF Security",
    description: "Protect, secure and manage sensitive documents.",
    icon: "🔐",
    color: "red",
    tools: [
      {
        name: "Unlock PDF",
        description: "Remove PDF restrictions when permitted.",
        href: "/unlock-pdf",
        icon: "🔓",
      },
      {
        name: "Protect PDF",
        description: "Add password protection to PDFs.",
        href: "/protect-pdf",
        icon: "🔒",
      },
      {
        name: "Sign PDF",
        description: "Add electronic signatures to PDFs.",
        href: "/sign-pdf",
        icon: "✍️",
      },
      {
        name: "Redact PDF",
        description: "Permanently hide sensitive information.",
        href: "/redact-pdf",
        icon: "⬛",
      },
      {
        name: "Compare PDF",
        description: "Compare two PDF documents.",
        href: "/compare-pdf",
        icon: "⚖️",
      },
    ],
  },

  {
    title: "PDF Intelligence",
    description: "Use AI to understand, analyze and edit documents.",
    icon: "✨",
    color: "violet",
    tools: [
      {
        name: "AI Summarizer",
        description: "Summarize lengthy documents with AI.",
        href: "/summarizer",
        icon: "🤖",
      },
      {
        name: "Translate PDF",
        description: "Translate document content with AI.",
        href: "/translate-pdf",
        icon: "🌐",
      },
      {
        name: "PDF to Markdown",
        description: "Convert PDF content into Markdown.",
        href: "/pdf-to-markdown",
        icon: "📘",
      },
      {
        name: "SnapEdit AI",
        description: "Edit screenshots and images using AI.",
        href: "/snapedit",
        icon: "✨",
      },
      {
        name: "Image To Text",
        description: "Extract editable text from images.",
        href: "/image-to-text",
        icon: "🖼️",
      },
      {
        name: "Chat With PDF",
        description: "Ask questions about your PDF.",
        href: "/chat-pdf",
        icon: "💬",
      },
    ],
  },
];

const colorStyles: Record<string, string> = {
  blue: "bg-blue-50 text-blue-600 border-blue-100",
  violet: "bg-violet-50 text-violet-600 border-violet-100",
  emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
  orange: "bg-orange-50 text-orange-600 border-orange-100",
  pink: "bg-pink-50 text-pink-600 border-pink-100",
  cyan: "bg-cyan-50 text-cyan-600 border-cyan-100",
  indigo: "bg-indigo-50 text-indigo-600 border-indigo-100",
  teal: "bg-teal-50 text-teal-600 border-teal-100",
  rose: "bg-rose-50 text-rose-600 border-rose-100",
  purple: "bg-purple-50 text-purple-600 border-purple-100",
  sky: "bg-sky-50 text-sky-600 border-sky-100",
  green: "bg-green-50 text-green-600 border-green-100",
  amber: "bg-amber-50 text-amber-600 border-amber-100",
  red: "bg-red-50 text-red-600 border-red-100",
};

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-slate-900">

      {/* =========================
          HERO
      ========================== */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-white via-blue-50/70 to-indigo-50">
        <div className="absolute -left-32 top-20 h-72 w-72 rounded-full bg-blue-200/20 blur-3xl" />
        <div className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-indigo-200/30 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 sm:py-20 lg:grid-cols-2 lg:py-24">

          {/* Left */}
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm">
              ✨ AI-Powered Document Tools
            </div>

            <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              All Your PDF & AI Tools
              <span className="block text-blue-600">
                In One Place
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl">
              Edit, convert, organize, secure and understand your documents
              with powerful PDF and AI tools. Simple, fast and professional.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a
                href="#all-features"
                className="inline-flex items-center gap-3 rounded-xl bg-blue-600 px-7 py-4 font-bold text-white shadow-xl shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700"
              >
                <span className="text-lg">▦</span>
                All Features
                <span>→</span>
              </a>

              <Link
                href="/snapedit"
                className="inline-flex items-center gap-3 rounded-xl border border-blue-200 bg-white px-7 py-4 font-bold text-blue-700 shadow-sm transition hover:border-blue-400 hover:bg-blue-50"
              >
                ✨ Try SnapEdit AI
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium text-slate-500">
              <span className="flex items-center gap-2">
                <span className="text-emerald-500">✓</span>
                Easy to use
              </span>

              <span className="flex items-center gap-2">
                <span className="text-emerald-500">✓</span>
                AI-powered
              </span>

              <span className="flex items-center gap-2">
                <span className="text-emerald-500">✓</span>
                Works in your browser
              </span>
            </div>
          </div>

          {/* Right visual */}
          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-200/40 blur-3xl" />

            <div className="relative flex min-h-[420px] items-center justify-center">

              <div className="relative z-10 w-64 rotate-[-2deg] rounded-3xl border border-slate-200 bg-white p-7 shadow-2xl shadow-blue-900/10 sm:w-72">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-red-50 text-5xl">
                  📕
                </div>

                <div className="mt-6 h-3 rounded-full bg-slate-200" />
                <div className="mt-3 h-3 w-4/5 rounded-full bg-slate-100" />
                <div className="mt-3 h-3 w-3/5 rounded-full bg-slate-100" />

                <div className="mt-7 rounded-xl bg-blue-50 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    DocAI Hub
                  </div>

                  <div className="mt-1 text-sm font-semibold text-slate-700">
                    Smart document workspace
                  </div>
                </div>
              </div>

              <div className="absolute left-0 top-12 rounded-2xl border border-blue-100 bg-white p-4 shadow-xl">
                <div className="text-2xl">✏️</div>
                <div className="mt-1 text-sm font-bold text-slate-800">
                  Edit
                </div>
              </div>

              <div className="absolute right-0 top-16 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xl">
                <div className="text-2xl">🔄</div>
                <div className="mt-1 text-sm font-bold text-slate-800">
                  Convert
                </div>
              </div>

              <div className="absolute bottom-10 left-3 rounded-2xl border border-violet-100 bg-white p-4 shadow-xl">
                <div className="text-2xl">🤖</div>
                <div className="mt-1 text-sm font-bold text-slate-800">
                  AI Tools
                </div>
              </div>

              <div className="absolute bottom-8 right-3 rounded-2xl border border-cyan-100 bg-white p-4 shadow-xl">
                <div className="text-2xl">🔐</div>
                <div className="mt-1 text-sm font-bold text-slate-800">
                  Secure
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================
          BENEFITS
      ========================== */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-5 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: "⚡",
              title: "Fast & Easy",
              text: "Complete common document tasks in just a few clicks.",
            },
            {
              icon: "🔐",
              title: "Secure",
              text: "Work with your files using a clean and protected workflow.",
            },
            {
              icon: "✨",
              title: "AI Powered",
              text: "Use intelligent tools to understand and edit documents.",
            },
            {
              icon: "📱",
              title: "Works Everywhere",
              text: "Use DocAI Hub across desktop, tablet and mobile.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
                {item.icon}
              </div>

              <h3 className="mt-5 font-bold text-slate-900">
                {item.title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* =========================
          POPULAR TOOLS
      ========================== */}
      <section className="bg-slate-50 px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl">

          <div className="text-center">
            <span className="inline-flex rounded-full bg-blue-100 px-4 py-2 text-xs font-bold uppercase tracking-widest text-blue-700">
              Our Tools
            </span>

            <h2 className="mt-4 text-3xl font-extrabold text-slate-950 sm:text-4xl">
              Popular <span className="text-blue-600">PDF Tools</span>
            </h2>

            <p className="mx-auto mt-3 max-w-2xl text-slate-600">
              Start with one of our most popular document and AI tools.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {popularTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl"
              >
                <div className="flex items-start justify-between">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border text-2xl ${
                      colorStyles[tool.color]
                    }`}
                  >
                    {tool.icon}
                  </div>

                  <span className="text-xl text-slate-300 transition group-hover:text-blue-600">
                    →
                  </span>
                </div>

                <h3 className="mt-5 font-bold text-slate-900">
                  {tool.name}
                </h3>

                <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">
                  {tool.description}
                </p>

                <div className="mt-5 inline-flex rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition group-hover:bg-blue-600 group-hover:text-white">
                  Open Tool →
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-10 text-center">
            <a
              href="#all-features"
              className="inline-flex items-center gap-3 rounded-xl border-2 border-blue-600 bg-white px-6 py-3.5 font-bold text-blue-600 transition hover:bg-blue-600 hover:text-white"
            >
              ▦
              View All Features
              →
            </a>
          </div>
        </div>
      </section>

      {/* =========================
          ALL FEATURES
      ========================== */}
      <section
        id="all-features"
        className="scroll-mt-20 border-t border-slate-200 bg-white px-6 py-20"
      >
        <div className="mx-auto max-w-7xl">

          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex rounded-full bg-blue-100 px-4 py-2 text-xs font-bold uppercase tracking-widest text-blue-700">
              All Features
            </span>

            <h2 className="mt-4 text-3xl font-extrabold text-slate-950 sm:text-5xl">
              Everything in{" "}
              <span className="text-blue-600">DocAI Hub</span>
            </h2>

            <p className="mt-4 text-lg leading-8 text-slate-600">
              Explore all document, PDF, security, conversion and AI tools
              available in DocAI Hub.
            </p>
          </div>

          <div className="mt-14 space-y-10">
            {featureCategories.map((category) => (
              <div
                key={category.title}
                className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
              >

                {/* Category header */}
                <div className="border-b border-slate-200 bg-slate-50 p-6 sm:p-7">
                  <div className="flex items-start gap-4">

                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border text-2xl ${
                        colorStyles[category.color]
                      }`}
                    >
                      {category.icon}
                    </div>

                    <div>
                      <h3 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                        {category.title}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500 sm:text-base">
                        {category.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Category tools */}
                <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 sm:p-7">
                  {category.tools.map((tool) => (
                    <Link
                      key={tool.href}
                      href={tool.href}
                      className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:bg-blue-50/40 hover:shadow-md"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl transition group-hover:bg-blue-100">
                        {tool.icon}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-slate-900">
                          {tool.name}
                        </h4>

                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {tool.description}
                        </p>
                      </div>

                      <span className="text-lg text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-600">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================
          CTA
      ========================== */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 to-indigo-600 shadow-2xl shadow-blue-600/20">
          <div className="flex flex-col items-center justify-between gap-8 px-7 py-12 text-center sm:px-12 lg:flex-row lg:text-left">

            <div>
              <div className="text-4xl">🚀</div>

              <h2 className="mt-4 text-3xl font-extrabold text-white">
                Get Started with DocAI Hub
              </h2>

              <p className="mt-3 max-w-2xl text-blue-100">
                Everything you need to work with PDFs, documents, images and
                AI — all in one place.
              </p>
            </div>

            <a
              href="#all-features"
              className="shrink-0 rounded-xl bg-white px-7 py-4 font-bold text-blue-700 shadow-lg transition hover:bg-blue-50"
            >
              Explore All Features →
            </a>
          </div>
        </div>
      </section>

      {/* =========================
          FOOTER
      ========================== */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-10">

          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">

            <div>
              <Link
                href="/"
                className="text-2xl font-extrabold tracking-tight"
              >
                <span className="text-slate-900">DocAI</span>{" "}
                <span className="text-blue-600">Hub</span>
              </Link>

              <p className="mt-2 text-sm text-slate-500">
                Smarter documents. Greater possibilities.
              </p>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-500">
              <Link
                href="/"
                className="transition hover:text-blue-600"
              >
                Home
              </Link>

              <a
                href="#all-features"
                className="transition hover:text-blue-600"
              >
                All Features
              </a>

              <Link
                href="/pricing"
                className="transition hover:text-blue-600"
              >
                Pricing
              </Link>

              <Link
                href="/account"
                className="transition hover:text-blue-600"
              >
                Account
              </Link>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-6 text-sm text-slate-400">
            © {new Date().getFullYear()} DocAI Hub. All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
}