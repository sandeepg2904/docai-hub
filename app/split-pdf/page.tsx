export default function SplitPDF() {
  return (
    <main style={{ padding: "40px" }}>
      <h1>Split PDF Tool</h1>

      <input type="file" accept=".pdf" />

      <br />
      <br />

      <input
        type="number"
        placeholder="Page Number"
      />

      <br />
      <br />

      <button>Split PDF</button>
    </main>
  );
}