export default function Dashboard() {
  return (
    <main className="p-10">
      <h1 className="text-4xl font-bold">
        Dashboard
      </h1>

      <div className="mt-8 grid md:grid-cols-3 gap-6">
        <div className="border rounded-xl p-6">
          Files Processed
        </div>

        <div className="border rounded-xl p-6">
          OCR Usage
        </div>

        <div className="border rounded-xl p-6">
          AI Summaries
        </div>
      </div>
    </main>
  );
}