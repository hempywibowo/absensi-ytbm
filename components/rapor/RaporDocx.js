"use client";

// Membuat file Word (.docx) rapor langsung di perangkat — bisa diedit guru di Word/WPS/Google Docs.
// Isinya sama dengan versi PDF/cetak (LembarRapor, RaporPdf). Dimuat hanya saat tombol unduh ditekan.
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalMergeType,
  WidthType,
} from "docx";
import { CP, DIMENSI, capaianLingkup } from "@/lib/rapor-cp";
import { KELOMPOK, tanggalIndo, kertasKelas } from "@/lib/rapor-client";

const MM = 56.6929; // twip per mm
const UKURAN = { F4: [215, 330], A4: [210, 297] };
const FONT = "Arial";
const garis = { style: BorderStyle.SINGLE, size: 6, color: "000000" };
const tanpaGaris = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const SEMUA_GARIS = { top: garis, bottom: garis, left: garis, right: garis };
const TANPA_GARIS = { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris, insideHorizontal: tanpaGaris, insideVertical: tanpaGaris };

const teks = (t, opsi = {}) => new TextRun({ text: String(t ?? ""), font: FONT, size: opsi.size ?? 20, bold: opsi.bold, underline: opsi.underline ? {} : undefined, allCaps: opsi.caps });
const par = (isi, opsi = {}) =>
  new Paragraph({
    children: (Array.isArray(isi) ? isi : [isi]).map((x) => (typeof x === "string" ? teks(x, opsi) : x)),
    alignment: opsi.align,
    spacing: { after: opsi.after ?? 60, before: opsi.before ?? 0 },
    indent: opsi.indent ? { firstLine: 360 } : undefined,
    keepNext: opsi.keepNext,
    keepLines: opsi.keepLines,
    border: opsi.border,
  });

const paragraf = (t) => {
  const p = String(t || "")
    .split(/\n+/)
    .filter((x) => x.trim());
  if (!p.length) return [par("-")];
  return p.map((x) => par(x, { align: AlignmentType.JUSTIFIED, indent: true, after: 80 }));
};

const sel = (children, opsi = {}) =>
  new TableCell({
    children: Array.isArray(children) ? children : [children],
    width: opsi.lebar ? { size: opsi.lebar, type: WidthType.PERCENTAGE } : undefined,
    borders: opsi.tanpaGaris ? { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris } : SEMUA_GARIS,
    shading: opsi.abu ? { fill: "EEEEEE", type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
    verticalMerge: opsi.gabung,
    columnSpan: opsi.span,
  });

const tabel = (rows, opsi = {}) =>
  new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE }, borders: opsi.tanpaGaris ? TANPA_GARIS : undefined });

const judulBagian = (t) => par(t, { bold: true, caps: true, keepNext: true, before: 160, after: 60 });

// Kotak berjudul (mis. elemen CP): tabel 1 kolom, baris judul abu-abu.
const kotak = (judul, isi) =>
  tabel([
    ...(judul ? [new TableRow({ children: [sel(par(judul, { bold: true, keepNext: true, after: 0 }), { abu: true })], cantSplit: true, tableHeader: false })] : []),
    new TableRow({ children: [sel(isi)] }),
  ]);

function bagianAnak({ anak, kelas, rapor = {}, nilai = {}, koku = {} }) {
  const kelompok = KELOMPOK.find((g) => g.id === kelas.kelompok)?.label || kelas.kelompok || "-";
  const angka = (v, sat) => (String(v ?? "").trim() ? `${v} ${sat}` : "-");
  const ttl = [anak.tempatLahir, tanggalIndo(anak.tanggalLahir)].filter(Boolean).join(", ") || "-";
  const dimensi = (koku?.dimensi || []).map((i) => DIMENSI[i]).filter(Boolean);
  const ortu = [anak.ayah && `${anak.ayah} (ayah)`, anak.ibu && `${anak.ibu} (ibu)`].filter(Boolean).join(", ") || "-";
  const identitas = [
    ["Nama Murid", anak.nama, "Kelas", kelas.namaKelas || "-"],
    ["Nama Panggilan", anak.panggilan || "-", "Kelompok", kelompok],
    ["NIS / NISN", [anak.nis, anak.nisn].filter(Boolean).join(" / ") || "-", "Jenis Kelamin", anak.jk === "L" ? "Laki-laki" : anak.jk === "P" ? "Perempuan" : "-"],
    ["Tempat, Tgl Lahir", ttl, "Agama", anak.agama || "-"],
    ["Orang Tua", ortu, "Guru Kelas", kelas.guru || "-"],
  ];
  const ttd = [
    ["", "Orang Tua/Wali", "", ""],
    ["Mengetahui,", "Kepala Sekolah", kelas.kepsek, kelas.nipKepsek],
    ["", "Guru Kelas", kelas.guru, kelas.nipGuru],
  ];
  const [w, h] = UKURAN[kertasKelas(kelas)];
  const halaman = {
    size: { width: Math.round(w * MM), height: Math.round(h * MM) },
    margin: { top: Math.round(12 * MM), bottom: Math.round(14 * MM), left: Math.round(14 * MM), right: Math.round(14 * MM), footer: Math.round(6 * MM) },
    pageNumbers: { start: 1 },
  };
  const footer = (ket) =>
    new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ children: [`${anak.nama} · ${ket} · hal. `, PageNumber.CURRENT], font: FONT, size: 16, color: "555555" })],
        }),
      ],
    });

  const isi = [
    // Kop
    par("Yayasan Tunas Bangsa Mandiri", { bold: true, caps: true, align: AlignmentType.CENTER, after: 0 }),
    par(kelas.sekolahNama || "Nama Sekolah", { bold: true, caps: true, size: 30, align: AlignmentType.CENTER, after: 0 }),
    ...(kelas.sekolahAlamat ? [par(kelas.sekolahAlamat, { size: 18, align: AlignmentType.CENTER, after: 0 })] : []),
    ...(kelas.npsn ? [par(`NPSN: ${kelas.npsn}`, { size: 18, align: AlignmentType.CENTER, after: 0 })] : []),
    par("", { after: 160, border: { bottom: { style: BorderStyle.DOUBLE, size: 6, color: "000000", space: 1 } } }),
    par("Laporan Hasil Belajar Murid", { bold: true, caps: true, size: 25, align: AlignmentType.CENTER, after: 0 }),
    par(`Fase Fondasi · Semester ${kelas.semester} · Tahun Ajaran ${kelas.ta || ""}`, { bold: true, size: 21, align: AlignmentType.CENTER, after: 200 }),
    tabel(
      identitas.map(
        (r) =>
          new TableRow({
            children: [
              sel(par(r[0], { after: 0 }), { tanpaGaris: true, lebar: 19 }),
              sel(par(`: ${r[1]}`, { after: 0 }), { tanpaGaris: true, lebar: 36 }),
              sel(par(r[2], { after: 0 }), { tanpaGaris: true, lebar: 15 }),
              sel(par(`: ${r[3]}`, { after: 0 }), { tanpaGaris: true, lebar: 30 }),
            ],
          }),
      ),
      { tanpaGaris: true },
    ),

    judulBagian("A. Capaian Pembelajaran"),
    ...CP.flatMap((e) => [kotak(`${e.no}. ${e.nama}`, paragraf(rapor[e.id])), par("", { after: 80 })]),
  ];

  if (rapor.kokurikuler || koku?.tema) {
    const baris = [];
    if (koku?.tema) {
      baris.push(
        par([
          teks("Tema: ", { bold: true }),
          teks(koku.tema),
          ...(dimensi.length ? [teks(" · "), teks("Dimensi Profil Lulusan: ", { bold: true }), teks(dimensi.join(", "))] : []),
        ]),
      );
    }
    if (rapor.kokurikuler) baris.push(...paragraf(rapor.kokurikuler));
    isi.push(judulBagian("B. Kokurikuler"), kotak(null, baris));
  }

  const kecil = (judul, rows) => [
    par(judul, { bold: true, caps: true, after: 60, keepNext: true }),
    tabel(rows.map(([a, b]) => new TableRow({ children: [sel(par(a, { after: 0 }), { lebar: 60 }), sel(par(b, { align: AlignmentType.CENTER, after: 0 }), { lebar: 40 })] }))),
  ];
  isi.push(
    par("", { after: 60 }),
    tabel(
      [
        new TableRow({
          cantSplit: true,
          children: [
            sel(kecil("C. Pertumbuhan", [["Tinggi badan", angka(rapor.tb, "cm")], ["Berat badan", angka(rapor.bb, "kg")], ["Lingkar kepala", angka(rapor.lk, "cm")]]), { tanpaGaris: true, lebar: 50 }),
            sel(kecil("D. Kehadiran", [["Sakit", angka(rapor.sakit, "hari")], ["Izin", angka(rapor.izin, "hari")], ["Tanpa keterangan", angka(rapor.alfa, "hari")]]), { tanpaGaris: true, lebar: 50 }),
          ],
        }),
      ],
      { tanpaGaris: true },
    ),
  );

  if (rapor.saran) isi.push(judulBagian("E. Refleksi Guru untuk Orang Tua"), kotak(null, paragraf(rapor.saran)));

  // Tanggapan orang tua + tanda tangan selalu dalam satu halaman: dibungkus satu baris tabel yang tidak boleh terpotong.
  const tandaTangan = tabel(
    [
      new TableRow({
        cantSplit: true,
        children: ttd.map(([atas, jabatan, nama, nip]) =>
          sel(
            [
              par(atas || " ", { align: AlignmentType.CENTER, after: 0 }),
              par(jabatan, { align: AlignmentType.CENTER, after: 0 }),
              par("", { after: 0 }),
              par("", { after: 0 }),
              par("", { after: 0 }),
              par(nama || "(...............................)", { align: AlignmentType.CENTER, bold: Boolean(nama), underline: Boolean(nama), after: 0 }),
              par(nip ? `NIP/NUPTK ${nip}` : " ", { align: AlignmentType.CENTER, size: 18, after: 0 }),
            ],
            { tanpaGaris: true, lebar: 33 },
          ),
        ),
      }),
    ],
    { tanpaGaris: true },
  );
  isi.push(
    tabel(
      [
        new TableRow({
          cantSplit: true,
          children: [
            sel(
              [
                par("F. Tanggapan Orang Tua/Wali", { bold: true, caps: true, before: 160, after: 60 }),
                kotak(null, [par(""), par(""), par("")]),
                par(`${kelas.tempat || "........"}, ${tanggalIndo(kelas.tanggalRapor) || "...................."}`, {
                  align: AlignmentType.RIGHT,
                  before: 160,
                  after: 60,
                }),
                tandaTangan,
              ],
              { tanpaGaris: true },
            ),
          ],
        }),
      ],
      { tanpaGaris: true },
    ),
  );

  const bagian = [{ properties: { page: halaman }, footers: { default: footer(`Semester ${kelas.semester}`) }, children: isi }];

  if (kelas.lampiranTP) {
    const kepala = new TableRow({
      tableHeader: true,
      children: [
        ["Sub", 8],
        ["Lingkup", 23],
        ["Sudah dicapai", 34.5],
        ["Sedang dikembangkan", 34.5],
      ].map(([t, l]) => sel(par(t, { bold: true, size: 17, align: AlignmentType.CENTER, after: 0 }), { abu: true, lebar: l })),
    });
    const baris = CP.flatMap((e) =>
      e.sub.flatMap((sub) =>
        sub.lingkup.map((l, i) => {
          const c = capaianLingkup(l, nilai?.[l.id]);
          const k = (t, opsi = {}) => sel(par(t, { size: 17, after: 0, ...opsi }), opsi);
          return new TableRow({
            cantSplit: true,
            children: [
              k(i === 0 ? sub.id : "", { bold: true, align: AlignmentType.CENTER, gabung: i === 0 ? VerticalMergeType.RESTART : VerticalMergeType.CONTINUE }),
              k(l.nama),
              k(!c ? "Belum dinilai" : c.tercapai ? c.tercapai.replace(/^Murid /, "") : "Belum muncul"),
              k(!c ? "-" : c.tuntas ? "Tuntas" : c.berikutnya.replace(/^Murid /, "")),
            ],
          });
        }),
      ),
    );
    bagian.push({
      properties: { page: halaman },
      footers: { default: footer("Lampiran") },
      children: [
        par("Lampiran · Capaian Tujuan Pembelajaran", { bold: true, caps: true, after: 40 }),
        par(`${anak.nama} · Semester ${kelas.semester} · Mengacu CP Fase Fondasi (SK BSKAP 046/H/KR/2025)`, { size: 18, after: 120 }),
        tabel([kepala, ...baris]),
      ],
    });
  }
  return bagian;
}

// daftar: [{ anak, kelas, rapor, nilai, koku }] → Blob .docx (satu anak, atau satu kelas dalam satu file;
// tiap anak mulai di halaman baru dengan nomor halaman sendiri).
export async function buatDocxRapor(daftar) {
  const doc = new Document({
    creator: "Yayasan Tunas Bangsa Mandiri",
    title: daftar.length === 1 ? `Rapor ${daftar[0].anak.nama}` : "Rapor Kelas",
    styles: { default: { document: { run: { font: FONT, size: 20 } } } },
    sections: daftar.flatMap(bagianAnak),
  });
  return Packer.toBlob(doc);
}
