export default function Dashboard() {
  return (
    <main className="p-4 md:p-10">
      <h1 className="text-3xl md:text-5xl font-bold">
        Dashboard
      </h1>

      <p className="mt-2 text-gray-500">
        Welcome to DocAI Hub
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
        <div className="border rounded-xl p-6 shadow">
          <h2 className="text-lg font-semibold">
            📄 Files Processed
          </h2>
          <p className="text-3xl font-bold mt-3">0</p>
        </div>

        <div className="border rounded-xl p-6 shadow">
          <h2 className="text-lg font-semibold">
            🔍 OCR Usage
          </h2>
          <p className="text-3xl font-bold mt-3">0</p>
        </div>

        <div className="border rounded-xl p-6 shadow">
          <h2 className="text-lg font-semibold">
            🤖 AI Summaries
          </h2>
          <p className="text-3xl font-bold mt-3">0</p>
        </div>
      </div>

      <div className="mt-8 border rounded-xl p-6 shadow">
        <h2 className="text-xl font-semibold mb-3">
          Recent Activity
        </h2>

        <p className="text-gray-500">
          No recent activity found.
        </p>
      </div>
    </main>
  );
}