"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";

// Nama file tanpa ekstensi (.docx / .pdf ditambahkan sesuai format).
export const namaFileRapor = (teks) =>
  String(teks || "Rapor")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80) || "Rapor";

const FORMAT = {
  docx: {
    nama: "Word",
    ext: "docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buat: async (d) => (await import("./RaporDocx")).buatDocxRapor(d),
  },
  pdf: { nama: "PDF", ext: "pdf", mime: "application/pdf", buat: async (d) => (await import("./RaporPdf")).buatPdfRapor(d) },
};

// Tombol unduh rapor: bawaan Word (.docx, bisa diedit), pilihan kedua PDF. File dibuat langsung di perangkat.
// Bila unduhan tidak muncul (mis. di browser bawaan WhatsApp), tersedia "Bagikan" (WA/Drive/File) dan "Buka file".
// ambilDaftar(): [{ anak, kelas, rapor, nilai, koku }] atau null bila dibatalkan.
export default function TombolUnduhPdf({ ambilDaftar, namaFile, label = "rapor", disabled, variant, className = "" }) {
  const [sibuk, setSibuk] = useState("");
  const [hasil, setHasil] = useState(null); // { url, file }
  const [galat, setGalat] = useState("");

  useEffect(() => () => hasil && URL.revokeObjectURL(hasil.url), [hasil]);

  async function unduh(jenis) {
    const f = FORMAT[jenis];
    setSibuk(jenis);
    setGalat("");
    try {
      const daftar = ambilDaftar();
      if (!daftar) return; // dibatalkan (mis. data kelas belum dikonfirmasi)
      if (!daftar.length) throw new Error("Belum ada rapor yang siap diunduh.");
      const blob = await f.buat(daftar);
      const nama = `${namaFile}.${f.ext}`;
      const file = new File([blob], nama, { type: f.mime });
      const url = URL.createObjectURL(file);
      setHasil({ url, file });
      const a = document.createElement("a");
      a.href = url;
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      console.error(`[rapor] ${jenis}:`, e);
      setGalat(e.message || `Gagal membuat file ${f.nama}. Coba lagi.`);
    } finally {
      setSibuk("");
    }
  }

  const bisaBagikan = typeof navigator !== "undefined" && hasil && navigator.canShare?.({ files: [hasil.file] });

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="flex gap-2">
        <Button type="button" variant={variant} className="flex-1" onClick={() => unduh("docx")} disabled={disabled || Boolean(sibuk)}>
          {sibuk === "docx" ? "Membuat file Word…" : `⬇️ Unduh Word ${label}`}
        </Button>
        <Button type="button" variant="outline" className="shrink-0 px-3" onClick={() => unduh("pdf")} disabled={disabled || Boolean(sibuk)}>
          {sibuk === "pdf" ? "…" : "PDF"}
        </Button>
      </div>
      {hasil && (
        <div className="rounded-xl bg-primary-soft p-3 text-xs">
          <p>
            ✓ <b>{hasil.file.name}</b> sudah dibuat. Biasanya tersimpan di folder <b>Download</b>. Tidak muncul? Pakai tombol di bawah:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {bisaBagikan && (
              <button
                type="button"
                className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
                onClick={() => navigator.share({ files: [hasil.file], title: hasil.file.name }).catch(() => {})}
              >
                📤 Bagikan / simpan (WA, Drive, File)
              </button>
            )}
            <a
              href={hasil.url}
              download={hasil.file.name}
              target="_blank"
              rel="noopener"
              className="rounded-lg border border-primary px-3 py-1.5 font-semibold text-primary"
            >
              📄 Buka file
            </a>
          </div>
        </div>
      )}
      {galat && <p className="text-xs font-semibold text-danger">{galat}</p>}
    </div>
  );
}
