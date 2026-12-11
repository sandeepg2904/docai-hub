"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

type ToolLink = {
  name: string;
  href: string;
  icon: string;
  keywords?: string[];
};

type ToolCategory = {
  title: string;
  color: string;
  tools: ToolLink[];
};

const toolCategories: ToolCategory[] = [
  {
    title: "Organize PDF",
    color: "bg-orange-400",
    tools: [
      { name: "Merge PDF", href: "/merge-pdf", icon: "↗" },
      { name: "Split PDF", href: "/split-pdf", icon: "↘" },
      { name: "Remove pages", href: "/remove-pages", icon: "×" },
      { name: "Extract pages", href: "/extract-pages", icon: "➜" },
      { name: "Organize PDF", href: "/organize-pdf", icon: "▦" },
      { name: "Scan to PDF", href: "/scan-to-pdf", icon: "▣" },
    ],
  },
  {
    title: "Optimize PDF",
    color: "bg-green-500",
    tools: [
      { name: "Compress PDF", href: "/compress-pdf", icon: "⌗" },
      { name: "Repair PDF", href: "/repair-pdf", icon: "⚒" },
      { name: "OCR PDF", href: "/ocr", icon: "OCR" },
    ],
  },
  {
    title: "Convert to PDF",
    color: "bg-yellow-400",
    tools: [
      { name: "JPG to PDF", href: "/jpg-to-pdf", icon: "▧" },
      { name: "Word to PDF", href: "/word-to-pdf", icon: "W" },
      { name: "PowerPoint to PDF", href: "/powerpoint-to-pdf", icon: "P" },
      { name: "Excel to PDF", href: "/excel-to-pdf", icon: "X" },
      { name: "HTML to PDF", href: "/html-to-pdf", icon: "◎" },
    ],
  },
  {
    title: "Convert from PDF",
    color: "bg-blue-500",
    tools: [
      { name: "PDF to JPG", href: "/pdf-to-jpg", icon: "▧" },
      { name: "PDF to Word", href: "/pdf-to-word", icon: "W" },
      { name: "PDF to PowerPoint", href: "/pdf-to-powerpoint", icon: "P" },
      { name: "PDF to Excel", href: "/pdf-to-excel", icon: "X" },
      { name: "PDF to PDF/A", href: "/pdf-to-pdfa", icon: "A" },
    ],
  },
  {
    title: "Edit PDF",
    color: "bg-purple-500",
    tools: [
      {
        name: "Rotate PDF",
        href: "/rotate-pdf",
        icon: "↻",
      },
      {
        name: "Add page numbers",
        href: "/page-numbers",
        icon: "123",
      },
      {
        name: "Add watermark",
        href: "/watermark",
        icon: "♟",
      },
      {
        name: "Crop PDF",
        href: "/crop-pdf",
        icon: "⌗",
      },
      {
        name: "PDF Page Editor",
        href: "/pdf-page-editor",
        icon: "🛠️",
        keywords: [
          "pdf page editor",
          "page editor",
          "edit pages",
          "crop page",
          "crop pages",
          "delete page",
          "delete pages",
          "remove page",
          "remove pages",
          "swap page",
          "swap pages",
          "reorder pages",
          "page tools",
        ],
      },
      {
        name: "Edit PDF",
        href: "/edit-pdf",
        icon: "✎",
      },
      {
        name: "PDF Forms",
        href: "/pdf-forms",
        icon: "▣",
      },
    ],
  },
  {
    title: "PDF Security",
    color: "bg-slate-500",
    tools: [
      { name: "Unlock PDF", href: "/unlock-pdf", icon: "▣" },
      { name: "Protect PDF", href: "/protect-pdf", icon: "♢" },
      { name: "Sign PDF", href: "/sign-pdf", icon: "✎" },
      { name: "Redact PDF", href: "/redact-pdf", icon: "▤" },
      { name: "Compare PDF", href: "/compare-pdf", icon: "▥" },
    ],
  },
  {
    title: "PDF Intelligence",
    color: "bg-violet-500",
    tools: [
      { name: "AI Summarizer", href: "/summarizer", icon: "☷" },
      { name: "Translate PDF", href: "/translate-pdf", icon: "文" },
      {
        name: "PDF to Markdown",
        href: "/pdf-to-markdown",
        icon: "✣",
      },
      {
        name: "SnapEdit AI",
        href: "/snapedit",
        icon: "✦",
      },
      {
        name: "Image To Text",
        href: "/image-to-text",
        icon: "▧",
      },
      {
        name: "Chat With PDF",
        href: "/chat-pdf",
        icon: "◌",
      },
    ],
  },
];

const accountLinks = [
  { name: "Dashboard", href: "/dashboard" },
  { name: "History", href: "/history" },
  { name: "Profile", href: "/profile" },
  { name: "About", href: "/about" },
  { name: "Contact", href: "/contact" },
];

const clay =
  "bg-[#eef3f8] shadow-[8px_8px_18px_rgba(163,177,198,0.55),-8px_-8px_18px_rgba(255,255,255,0.95)]";

const clayInset =
  "bg-[#eef3f8] shadow-[inset_6px_6px_12px_rgba(163,177,198,0.45),inset_-6px_-6px_12px_rgba(255,255,255,0.9)]";

function ToolIcon({
  tool,
  small = false,
}: {
  tool: ToolLink;
  small?: boolean;
}) {
  return (
    <span
      className={[
        "flex shrink-0 items-center justify-center rounded-xl font-extrabold text-slate-600",
        small ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm",
        clay,
      ].join(" ")}
    >
      {tool.icon}
    </span>
  );
}

function ToolItem({
  tool,
  category,
  onClick,
}: {
  tool: ToolLink;
  category: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href={tool.href}
      onClick={onClick}
      className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-all duration-200 hover:-translate-y-0.5"
    >
      <ToolIcon tool={tool} small />

      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-slate-700 transition-colors group-hover:text-blue-600">
          {tool.name}
        </p>

        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          {category}
        </p>
      </div>
    </Link>
  );
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const allTools = useMemo(
    () =>
      toolCategories.flatMap((category) =>
        category.tools.map((tool) => ({
          ...tool,
          category: category.title,
          categoryColor: category.color,
        })),
      ),
    [],
  );

  const filteredTools = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return allTools.slice(0, 8);
    }

    return allTools
      .filter((tool) => {
        const searchableText = [
          tool.name,
          tool.category,
          tool.href,
          ...(tool.keywords ?? []),
        ]
          .join(" ")
          .toLowerCase();

        return searchableText.includes(query);
      })
      .slice(0, 10);
  }, [allTools, searchQuery]);

  const closeMobileMenu = () => {
    setMenuOpen(false);
    setMobileToolsOpen(false);
    setMobileAccountOpen(false);
  };

  const openSearch = () => {
    setSearchOpen(true);
    setSelectedIndex(0);

    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
    setSelectedIndex(0);
  };

  useEffect(() => {
    const handleKeyboard = (event: KeyboardEvent) => {
      const isSearchShortcut =
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k";

      if (isSearchShortcut) {
        event.preventDefault();
        openSearch();
        return;
      }

      if (!searchOpen) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        closeSearch();
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();

        setSelectedIndex((current) =>
          filteredTools.length
            ? (current + 1) % filteredTools.length
            : 0,
        );

        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();

        setSelectedIndex((current) =>
          filteredTools.length
            ? (current - 1 + filteredTools.length) %
              filteredTools.length
            : 0,
        );

        return;
      }

      if (event.key === "Enter" && filteredTools[selectedIndex]) {
        event.preventDefault();

        window.location.href = filteredTools[selectedIndex].href;
      }
    };

    window.addEventListener("keydown", handleKeyboard);

    return () => {
      window.removeEventListener("keydown", handleKeyboard);
    };
  }, [searchOpen, filteredTools, selectedIndex]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [searchQuery]);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/70 bg-[#eef3f8]/90 backdrop-blur-2xl">
        <nav
          className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
          aria-label="Main navigation"
        >
          {/* Logo */}
          <Link
            href="/"
            onClick={closeMobileMenu}
            className={`shrink-0 rounded-2xl px-4 py-2.5 ${clay}`}
          >
            <span className="text-xl font-black tracking-tight text-slate-800">
              DocAI{" "}
              <span className="text-blue-600">
                Hub
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden items-center gap-3 lg:flex">
            <Link
              href="/"
              className="rounded-2xl px-4 py-3 text-sm font-bold text-slate-600 transition-all hover:-translate-y-0.5 hover:text-blue-600"
            >
              Home
            </Link>

            {/* All Tools */}
            <details className="group relative">
              <summary
                className={`flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-slate-600 transition-all hover:-translate-y-0.5 hover:text-blue-600 ${clay}`}
              >
                All Tools

                <span className="text-xs transition-transform group-open:rotate-180">
                  ▾
                </span>
              </summary>

              <div
                className={`invisible absolute left-1/2 top-full z-[60] mt-4 w-[min(1180px,calc(100vw-32px))] -translate-x-1/2 rounded-[30px] border border-white/80 p-6 opacity-0 transition-all duration-200 group-open:visible group-open:opacity-100 ${clay}`}
              >
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-black text-slate-800">
                      All PDF Tools
                    </h2>

                    <p className="mt-1 text-sm font-medium text-slate-500">
                      Everything you need for documents and PDFs
                    </p>
                  </div>

                  <Link
                    href="/tools"
                    className="rounded-2xl px-4 py-2.5 text-xs font-bold text-blue-600 transition-all hover:-translate-y-0.5 hover:text-blue-700"
                  >
                    View all →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
                  {toolCategories.map((category) => (
                    <section
                      key={category.title}
                      className="rounded-3xl p-4 shadow-[inset_4px_4px_9px_rgba(163,177,198,0.22),inset_-4px_-4px_9px_rgba(255,255,255,0.85)]"
                    >
                      <div className="mb-3 flex items-center gap-2 px-2">
                        <span
                          className={`h-3 w-3 rounded-full ${category.color} shadow-sm`}
                        />

                        <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          {category.title}
                        </h3>
                      </div>

                      <div className="space-y-1">
                        {category.tools.map((tool) => (
                          <ToolItem
                            key={tool.href}
                            tool={tool}
                            category={category.title}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            </details>

            {/* Search */}
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search DocAI Hub tools"
              className={`group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-slate-600 transition-all hover:-translate-y-0.5 hover:text-blue-600 ${clay}`}
            >
              <span className="text-lg">⌕</span>

              <span>Search</span>

              <kbd className="rounded-lg px-2 py-1 text-[10px] font-black text-slate-400 shadow-[inset_2px_2px_5px_rgba(163,177,198,0.3),inset_-2px_-2px_5px_rgba(255,255,255,0.8)]">
                Ctrl K
              </kbd>
            </button>

            <Link
              href="/pricing"
              className="rounded-2xl px-4 py-3 text-sm font-bold text-slate-600 transition-all hover:-translate-y-0.5 hover:text-blue-600"
            >
              Pricing
            </Link>

            {/* Account */}
            <details className="group relative">
              <summary
                className={`flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-slate-600 transition-all hover:-translate-y-0.5 hover:text-blue-600 ${clay}`}
              >
                Account

                <span className="text-xs transition-transform group-open:rotate-180">
                  ▾
                </span>
              </summary>

              <div
                className={`invisible absolute right-0 top-full z-50 mt-4 w-56 rounded-3xl p-3 opacity-0 transition-all group-open:visible group-open:opacity-100 ${clay}`}
              >
                {accountLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="block rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition-all hover:bg-white/60 hover:text-blue-600"
                  >
                    {link.name}
                  </Link>
                ))}
              </div>
            </details>

            <Link
              href="/login"
              className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-[6px_6px_14px_rgba(37,99,235,0.25),-4px_-4px_10px_rgba(255,255,255,0.7)] transition-all hover:-translate-y-0.5 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
            >
              Login
            </Link>
          </div>

          {/* Mobile actions */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search tools"
              className={`flex h-11 w-11 items-center justify-center rounded-2xl text-xl text-slate-600 ${clay}`}
            >
              ⌕
            </button>

            <button
              type="button"
              aria-label={
                menuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((current) => !current)}
              className={`flex h-11 w-11 items-center justify-center rounded-2xl text-lg font-bold text-slate-700 ${clay}`}
            >
              {menuOpen ? "✕" : "☰"}
            </button>
          </div>
        </nav>

        {/* Mobile Navigation */}
        {menuOpen && (
          <div className="max-h-[calc(100vh-76px)] overflow-y-auto border-t border-white/80 bg-[#eef3f8] px-4 py-5 lg:hidden">
            <div className="mx-auto flex max-w-7xl flex-col gap-3">
              <Link
                href="/"
                onClick={closeMobileMenu}
                className={`rounded-2xl px-4 py-4 text-sm font-bold text-slate-700 ${clay}`}
              >
                Home
              </Link>

              <button
                type="button"
                onClick={() =>
                  setMobileToolsOpen((current) => !current)
                }
                aria-expanded={mobileToolsOpen}
                className={`flex items-center justify-between rounded-2xl px-4 py-4 text-left text-sm font-bold text-slate-700 ${clay}`}
              >
                <span>All Tools</span>

                <span>
                  {mobileToolsOpen ? "−" : "+"}
                </span>
              </button>

              {mobileToolsOpen && (
                <div className={`rounded-3xl p-3 ${clayInset}`}>
                  {toolCategories.map((category) => (
                    <section
                      key={category.title}
                      className="mb-5 last:mb-0"
                    >
                      <div className="mb-2 flex items-center gap-2 px-2">
                        <span
                          className={`h-3 w-3 rounded-full ${category.color}`}
                        />

                        <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          {category.title}
                        </h3>
                      </div>

                      <div className="space-y-1">
                        {category.tools.map((tool) => (
                          <ToolItem
                            key={tool.href}
                            tool={tool}
                            category={category.title}
                            onClick={closeMobileMenu}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={openSearch}
                className={`flex items-center gap-3 rounded-2xl px-4 py-4 text-left text-sm font-bold text-slate-700 ${clay}`}
              >
                <span className="text-xl">⌕</span>

                <span>Search Tools</span>
              </button>

              <Link
                href="/pricing"
                onClick={closeMobileMenu}
                className={`rounded-2xl px-4 py-4 text-sm font-bold text-slate-700 ${clay}`}
              >
                Pricing
              </Link>

              <button
                type="button"
                onClick={() =>
                  setMobileAccountOpen((current) => !current)
                }
                aria-expanded={mobileAccountOpen}
                className={`flex items-center justify-between rounded-2xl px-4 py-4 text-left text-sm font-bold text-slate-700 ${clay}`}
              >
                <span>Account</span>

                <span>
                  {mobileAccountOpen ? "−" : "+"}
                </span>
              </button>

              {mobileAccountOpen && (
                <div className={`rounded-3xl p-3 ${clayInset}`}>
                  {accountLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={closeMobileMenu}
                      className="block rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-white/60 hover:text-blue-600"
                    >
                      {link.name}
                    </Link>
                  ))}
                </div>
              )}

              <Link
                href="/login"
                onClick={closeMobileMenu}
                className="mt-2 rounded-2xl bg-blue-600 px-4 py-4 text-center text-sm font-black text-white shadow-[6px_6px_14px_rgba(37,99,235,0.25)] hover:bg-blue-700"
              >
                Login
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-900/30 px-4 pt-[10vh] backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Search DocAI Hub"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeSearch();
            }
          }}
        >
          <div
            className={`w-full max-w-2xl rounded-[32px] border border-white/80 p-4 sm:p-5 ${clay}`}
          >
            {/* Search Header */}
            <div className="mb-4 flex items-center justify-between px-2">
              <div>
                <h2 className="text-xl font-black text-slate-800">
                  Search DocAI Hub
                </h2>

                <p className="mt-1 text-xs font-medium text-slate-500">
                  Find any PDF, document or AI tool
                </p>
              </div>

              <button
                type="button"
                onClick={closeSearch}
                aria-label="Close search"
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 ${clay}`}
              >
                ✕
              </button>
            </div>

            {/* Search Input */}
            <div
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${clayInset}`}
            >
              <span className="text-2xl text-slate-400">
                ⌕
              </span>

              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(event.target.value)
                }
                placeholder="Search tools..."
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-base font-semibold text-slate-800 outline-none placeholder:text-slate-400"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-sm font-bold text-slate-400 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}

              <kbd className="hidden rounded-lg px-2 py-1 text-[10px] font-black text-slate-400 shadow-[inset_2px_2px_5px_rgba(163,177,198,0.3),inset_-2px_-2px_5px_rgba(255,255,255,0.8)] sm:block">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="mt-4 max-h-[55vh] overflow-y-auto pr-1">
              {filteredTools.length > 0 ? (
                <div className="space-y-2">
                  {!searchQuery && (
                    <p className="px-3 pb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                      Popular tools
                    </p>
                  )}

                  {filteredTools.map((tool, index) => (
                    <Link
                      key={tool.href}
                      href={tool.href}
                      onClick={closeSearch}
                      onMouseEnter={() =>
                        setSelectedIndex(index)
                      }
                      className={[
                        "flex items-center gap-4 rounded-2xl p-3 transition-all",
                        index === selectedIndex
                          ? "bg-white/75 shadow-[4px_4px_10px_rgba(163,177,198,0.3),-4px_-4px_10px_rgba(255,255,255,0.8)]"
                          : "hover:bg-white/50",
                      ].join(" ")}
                    >
                      <ToolIcon tool={tool} />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-extrabold text-slate-800">
                            {tool.name}
                          </p>

                          {index === selectedIndex && (
                            <span className="hidden text-[10px] font-bold text-blue-500 sm:block">
                              Enter ↵
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${tool.categoryColor}`}
                          />

                          <p className="text-xs font-semibold text-slate-400">
                            {tool.category}
                          </p>
                        </div>
                      </div>

                      <span className="text-lg text-slate-300 transition-transform group-hover:translate-x-1">
                        →
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div
                  className={`rounded-3xl px-6 py-12 text-center ${clayInset}`}
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-3xl text-slate-400 shadow-[inset_5px_5px_10px_rgba(163,177,198,0.35),inset_-5px_-5px_10px_rgba(255,255,255,0.85)]">
                    ⌕
                  </div>

                  <h3 className="mt-5 font-black text-slate-700">
                    No tools found
                  </h3>

                  <p className="mt-2 text-sm font-medium text-slate-400">
                    Try searching for PDF, Word, Excel, OCR, AI or
                    another tool.
                  </p>
                </div>
              )}
            </div>

            {/* Keyboard Help */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/60 px-2 pt-4 text-[11px] font-semibold text-slate-400">
              <div className="flex gap-3">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
              </div>

              <span>Ctrl K to search anytime</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}