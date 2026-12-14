"use client";

// Membuat file PDF rapor langsung di perangkat (tanpa jendela cetak), supaya bisa diunduh/dibagikan
// dari HP, aplikasi yang dipasang di layar utama, maupun browser bawaan WhatsApp. Isinya sama dengan
// LembarRapor (versi cetak). Modul ini dimuat hanya saat tombol unduh ditekan (import dinamis).
import { Document, Page, View, Text, Font, StyleSheet, pdf } from "@react-pdf/renderer";
import { CP, DIMENSI, capaianLingkup } from "@/lib/rapor-cp";
import { KELOMPOK, tanggalIndo, KERTAS, kertasKelas } from "@/lib/rapor-client";

// Jangan memenggal kata dengan aturan bahasa Inggris.
Font.registerHyphenationCallback((kata) => [kata]);

// Font bawaan PDF (Helvetica) hanya mengenal huruf Latin: buang emoji & simbol lain supaya tidak jadi kotak.
const bersih = (t) =>
  String(t ?? "")
    .normalize("NFC")
    .replace(/[‐-―]/g, "-")
    .replace(/[^\u0009\u000A\u000D -~ -ÿ‘’“”•…]/g, "");

const HITAM = "#000";
const s = StyleSheet.create({
  page: { paddingTop: 34, paddingBottom: 40, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.35 },
  kop: { borderBottomWidth: 3, borderBottomColor: HITAM, paddingBottom: 6, marginBottom: 10, textAlign: "center" },
  kopYayasan: { fontFamily: "Helvetica-Bold", fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5 },
  kopSekolah: { fontFamily: "Helvetica-Bold", fontSize: 15, textTransform: "uppercase", lineHeight: 1.2, marginBottom: 2 },
  kecil: { fontSize: 9 },
  judul: { fontFamily: "Helvetica-Bold", fontSize: 12.5, textAlign: "center", textTransform: "uppercase" },
  subjudul: { fontFamily: "Helvetica-Bold", fontSize: 10.5, textAlign: "center", marginBottom: 10 },
  baris: { flexDirection: "row" },
  bagian: { fontFamily: "Helvetica-Bold", textTransform: "uppercase", marginBottom: 3 },
  kotak: { borderWidth: 1, borderColor: HITAM, marginBottom: 9 },
  kotakJudul: { fontFamily: "Helvetica-Bold", backgroundColor: "#eeeeee", borderBottomWidth: 1, borderBottomColor: HITAM, paddingVertical: 3, paddingHorizontal: 6 },
  isi: { paddingVertical: 5, paddingHorizontal: 8 },
  para: { textAlign: "justify", marginBottom: 4, textIndent: 18 },
  sel: { borderWidth: 1, borderColor: HITAM, paddingVertical: 3, paddingHorizontal: 5 },
  bold: { fontFamily: "Helvetica-Bold" },
  // Diposisikan dari atas (top = tinggi kertas - 30pt, diisi per halaman): posisi "bottom" hilang di halaman lanjutan.
  nomorHal: { position: "absolute", left: 40, right: 40, fontSize: 8, textAlign: "center", color: "#555" },
});

function Paragraf({ teks }) {
  const p = bersih(teks)
    .split(/\n+/)
    .filter((x) => x.trim());
  if (!p.length) return <Text style={s.para}>-</Text>;
  return p.map((x, i) => (
    <Text key={i} style={s.para}>
      {x}
    </Text>
  ));
}

function TabelKecil({ judul, baris }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.bagian}>{judul}</Text>
      {baris.map(([a, b], i) => (
        <View key={a} style={s.baris}>
          <Text style={[s.sel, { flex: 3, borderTopWidth: i ? 0 : 1 }]}>{a}</Text>
          <Text style={[s.sel, { flex: 2, textAlign: "center", borderLeftWidth: 0, borderTopWidth: i ? 0 : 1 }]}>{b}</Text>
        </View>
      ))}
    </View>
  );
}

function HalamanRapor({ anak, kelas, rapor = {}, nilai = {}, koku = {} }) {
  const kelompok = KELOMPOK.find((g) => g.id === kelas.kelompok)?.label || kelas.kelompok || "-";
  const ukuran = KERTAS[kertasKelas(kelas)].pt;
  const nomorHal = [s.nomorHal, { top: ukuran[1] - 30 }];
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

  return (
    <>
      <Page size={ukuran} style={s.page}>
        <View style={s.kop}>
          <Text style={s.kopYayasan}>Yayasan Tunas Bangsa Mandiri</Text>
          <Text style={s.kopSekolah}>{bersih(kelas.sekolahNama || "Nama Sekolah")}</Text>
          {kelas.sekolahAlamat ? <Text style={s.kecil}>{bersih(kelas.sekolahAlamat)}</Text> : null}
          {kelas.npsn ? <Text style={s.kecil}>NPSN: {bersih(kelas.npsn)}</Text> : null}
        </View>

        <Text style={s.judul}>Laporan Hasil Belajar Murid</Text>
        <Text style={s.subjudul}>
          Fase Fondasi · Semester {kelas.semester} · Tahun Ajaran {bersih(kelas.ta)}
        </Text>

        <View style={{ marginBottom: 10 }}>
          {identitas.map((r) => (
            <View key={r[0]} style={[s.baris, { marginBottom: 1.5 }]}>
              <Text style={{ width: "19%" }}>{r[0]}</Text>
              <Text style={{ width: "36%", paddingRight: 6 }}>: {bersih(r[1])}</Text>
              <Text style={{ width: "15%" }}>{r[2]}</Text>
              <Text style={{ width: "30%" }}>: {bersih(r[3])}</Text>
            </View>
          ))}
        </View>

        <Text style={s.bagian}>A. Capaian Pembelajaran</Text>
        {CP.map((e) => (
          <View key={e.id} style={s.kotak}>
            <Text style={s.kotakJudul} minPresenceAhead={40}>
              {e.no}. {e.nama}
            </Text>
            <View style={s.isi}>
              <Paragraf teks={rapor[e.id]} />
            </View>
          </View>
        ))}

        {rapor.kokurikuler || koku?.tema ? (
          <View wrap={false} style={{ marginBottom: 9 }}>
            <Text style={s.bagian}>B. Kokurikuler</Text>
            <View style={[s.kotak, s.isi, { marginBottom: 0 }]}>
              {koku?.tema ? (
                <Text style={{ marginBottom: 3 }}>
                  <Text style={s.bold}>Tema: </Text>
                  {bersih(koku.tema)}
                  {dimensi.length ? (
                    <>
                      <Text> · </Text>
                      <Text style={s.bold}>Dimensi Profil Lulusan: </Text>
                      {bersih(dimensi.join(", "))}
                    </>
                  ) : null}
                </Text>
              ) : null}
              {rapor.kokurikuler ? <Paragraf teks={rapor.kokurikuler} /> : null}
            </View>
          </View>
        ) : null}

        <View wrap={false} style={[s.baris, { marginBottom: 9, gap: 10 }]}>
          <TabelKecil
            judul="C. Pertumbuhan"
            baris={[
              ["Tinggi badan", angka(rapor.tb, "cm")],
              ["Berat badan", angka(rapor.bb, "kg")],
              ["Lingkar kepala", angka(rapor.lk, "cm")],
            ]}
          />
          <TabelKecil
            judul="D. Kehadiran"
            baris={[
              ["Sakit", angka(rapor.sakit, "hari")],
              ["Izin", angka(rapor.izin, "hari")],
              ["Tanpa keterangan", angka(rapor.alfa, "hari")],
            ]}
          />
        </View>

        {rapor.saran ? (
          <View style={{ marginBottom: 9 }}>
            <Text style={s.bagian} minPresenceAhead={40}>
              E. Refleksi Guru untuk Orang Tua
            </Text>
            <View style={[s.kotak, s.isi, { marginBottom: 0 }]}>
              <Paragraf teks={rapor.saran} />
            </View>
          </View>
        ) : null}

        {/* Tanggapan orang tua + tanda tangan selalu dalam satu halaman */}
        <View wrap={false}>
          <Text style={s.bagian}>F. Tanggapan Orang Tua/Wali</Text>
          <View style={[s.kotak, { height: 42 }]} />
          <Text style={{ textAlign: "right", marginTop: 6, marginBottom: 3 }}>
            {bersih(kelas.tempat || "........")}, {tanggalIndo(kelas.tanggalRapor) || "...................."}
          </Text>
          <View style={[s.baris, { gap: 12 }]}>
            {ttd.map(([atas, jabatan, nama, nip]) => (
              <View key={jabatan} style={{ flex: 1, alignItems: "center", textAlign: "center" }}>
                <Text>{atas || " "}</Text>
                <Text>{jabatan}</Text>
                <View style={{ height: 40 }} />
                <Text style={nama ? [s.bold, { textDecoration: "underline" }] : undefined}>
                  {nama ? bersih(nama) : "(...............................)"}
                </Text>
                <Text style={s.kecil}>{nip ? `NIP/NUPTK ${bersih(nip)}` : " "}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text
          style={nomorHal}
          fixed
          render={({ subPageNumber }) => `${bersih(anak.nama)} · Semester ${kelas.semester} · hal. ${subPageNumber}`}
        />
      </Page>

      {kelas.lampiranTP ? (
        <Page size={ukuran} style={[s.page, { fontSize: 8.5 }]}>
          <Text style={[s.bagian, { fontSize: 10 }]}>Lampiran · Capaian Tujuan Pembelajaran</Text>
          <Text style={[s.kecil, { marginBottom: 6 }]}>
            {bersih(anak.nama)} · Semester {kelas.semester} · Mengacu CP Fase Fondasi (SK BSKAP 046/H/KR/2025)
          </Text>
          <View style={[s.baris, { backgroundColor: "#eeeeee" }]} fixed>
            {[
              ["Sub", "8%"],
              ["Lingkup", "23%"],
              ["Sudah dicapai", "34.5%"],
              ["Sedang dikembangkan", "34.5%"],
            ].map(([t, w], i) => (
              <Text key={t} style={[s.sel, s.bold, { width: w, borderLeftWidth: i ? 0 : 1, textAlign: "center" }]}>
                {t}
              </Text>
            ))}
          </View>
          {CP.flatMap((e) =>
            e.sub.flatMap((sub) =>
              sub.lingkup.map((l, i) => {
                const c = capaianLingkup(l, nilai?.[l.id]);
                const sel = (w, kiri) => [s.sel, { width: w, borderTopWidth: 0, borderLeftWidth: kiri ? 1 : 0 }];
                return (
                  <View key={l.id} style={s.baris} wrap={false}>
                    <Text style={[...sel("8%", true), s.bold, { textAlign: "center", borderBottomWidth: i === sub.lingkup.length - 1 ? 1 : 0 }]}>
                      {i === 0 ? sub.id : " "}
                    </Text>
                    <Text style={sel("23%")}>{bersih(l.nama)}</Text>
                    <Text style={sel("34.5%")}>
                      {bersih(!c ? "Belum dinilai" : c.tercapai ? c.tercapai.replace(/^Murid /, "") : "Belum muncul")}
                    </Text>
                    <Text style={sel("34.5%")}>{bersih(!c ? "-" : c.tuntas ? "Tuntas" : c.berikutnya.replace(/^Murid /, ""))}</Text>
                  </View>
                );
              }),
            ),
          )}
          <Text
            style={nomorHal}
            fixed
            render={({ subPageNumber }) => `${bersih(anak.nama)} · Lampiran · hal. ${subPageNumber}`}
          />
        </Page>
      ) : null}
    </>
  );
}

// daftar: [{ anak, kelas, rapor, nilai, koku }] → Blob PDF (satu anak, atau satu kelas dalam satu file).
export async function buatPdfRapor(daftar) {
  const doc = (
    <Document title={daftar.length === 1 ? `Rapor ${bersih(daftar[0].anak.nama)}` : "Rapor Kelas"} author="Yayasan Tunas Bangsa Mandiri">
      {daftar.map((x) => (
        <HalamanRapor key={x.anak.id} {...x} />
      ))}
    </Document>
  );
  return pdf(doc).toBlob();
}
