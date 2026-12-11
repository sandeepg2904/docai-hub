
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950">
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 md:grid-cols-3">
        <div>
          <Link
            href="/"
            className="text-xl font-bold text-gray-900 dark:text-white"
          >
            DocAI <span className="text-blue-600">Hub</span>
          </Link>

          <p className="mt-3 max-w-sm text-sm leading-6 text-gray-600 dark:text-gray-400">
            All-in-one PDF and AI tools for students, professionals,
            businesses, and researchers.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-gray-900 dark:text-white">
            Popular Tools
          </h3>

          <div className="mt-3 flex flex-col gap-2 text-sm">
            <Link
              href="/merge-pdf"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-400"
            >
              Merge PDF
            </Link>

            <Link
              href="/ocr"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-400"
            >
              OCR
            </Link>

            <Link
              href="/summarizer"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-400"
            >
              AI Summarizer
            </Link>

            <Link
              href="/snapedit"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-400"
            >
              SnapEdit AI
            </Link>
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-gray-900 dark:text-white">
            Company
          </h3>

          <div className="mt-3 flex flex-col gap-2 text-sm">
            <Link
              href="/about"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-400"
            >
              About Us
            </Link>

            <Link
              href="/contact"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-400"
            >
              Contact
            </Link>

            <Link
              href="/profile"
              className="text-gray-600 hover:text-blue-600 dark:text-gray-400"
            >
              Profile
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 px-6 py-5 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
        © 2026 DocAI Hub. All Rights Reserved.
      </div>
    </footer>
  );
}