"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";

export const namaFileRapor = (teks) =>
  `${String(teks || "Rapor")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80) || "Rapor"}.pdf`;

// Tombol "Unduh PDF": membuat file PDF rapor langsung di perangkat lalu mengunduhnya. Bila unduhan
// tidak muncul (mis. di browser bawaan WhatsApp), tersedia "Bagikan" (simpan ke WA/Drive/File) dan "Buka PDF".
// ambilDaftar(): [{ anak, kelas, rapor, nilai, koku }]
export default function TombolUnduhPdf({ ambilDaftar, namaFile, label = "⬇️ Unduh PDF", disabled, variant, className = "" }) {
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState(null); // { url, file }
  const [galat, setGalat] = useState("");

  useEffect(() => () => hasil && URL.revokeObjectURL(hasil.url), [hasil]);

  async function unduh() {
    setSibuk(true);
    setGalat("");
    try {
      const daftar = ambilDaftar();
      if (!daftar) return; // dibatalkan (mis. data kelas belum dikonfirmasi)
      if (!daftar.length) throw new Error("Belum ada rapor yang siap diunduh.");
      const { buatPdfRapor } = await import("./RaporPdf");
      const blob = await buatPdfRapor(daftar);
      const file = new File([blob], namaFile, { type: "application/pdf" });
      const url = URL.createObjectURL(file);
      setHasil((lama) => {
        if (lama) URL.revokeObjectURL(lama.url);
        return { url, file };
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = namaFile;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      console.error("[rapor] pdf:", e);
      setGalat(e.message || "Gagal membuat PDF. Coba lagi.");
    } finally {
      setSibuk(false);
    }
  }

  const bisaBagikan = typeof navigator !== "undefined" && hasil && navigator.canShare?.({ files: [hasil.file] });

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <Button type="button" variant={variant} onClick={unduh} disabled={disabled || sibuk}>
        {sibuk ? "Membuat PDF…" : label}
      </Button>
      {hasil && (
        <div className="rounded-xl bg-primary-soft p-3 text-xs">
          <p>
            ✓ <b>{namaFile}</b> sudah dibuat. Biasanya tersimpan di folder <b>Download</b>. Tidak muncul? Pakai tombol di bawah:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {bisaBagikan && (
              <button
                type="button"
                className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
                onClick={() => navigator.share({ files: [hasil.file], title: namaFile }).catch(() => {})}
              >
                📤 Bagikan / simpan (WA, Drive, File)
              </button>
            )}
            <a href={hasil.url} target="_blank" rel="noopener" className="rounded-lg border border-primary px-3 py-1.5 font-semibold text-primary">
              📄 Buka PDF
            </a>
          </div>
        </div>
      )}
      {galat && <p className="text-xs font-semibold text-danger">{galat}</p>}
    </div>
  );
}
