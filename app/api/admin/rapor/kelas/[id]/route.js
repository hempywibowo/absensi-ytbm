import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getCurrentAdmin, canAccessSchool } from "@/lib/admin-auth";

// Detail satu kelas (salinan data terakhir yang dikirim guru), untuk dibaca kepala sekolah/admin.
export async function GET(req, { params }) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Belum terdaftar sebagai admin/kepsek." }, { status: 403 });
  }
  const { id } = await params;
  const supabase = getSupabaseAdmin();
  const { data: kelas, error } = await supabase.from("rapor_kelas").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!kelas) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
  if (!canAccessSchool(admin, kelas.school_id)) {
    return NextResponse.json({ error: "Tidak punya akses ke kelas ini." }, { status: 403 });
  }
  const { data: guru } = await supabase.from("teachers").select("name").eq("id", kelas.teacher_id).maybeSingle();
  const { data: guruSekolah } = await supabase
    .from("teachers")
    .select("id, name")
    .eq("school_id", kelas.school_id)
    .order("name");
  return NextResponse.json({
    kelas: { ...kelas, guru: guru?.name || "" },
    guruSekolah: (guruSekolah || []).map((g) => ({ id: g.id, nama: g.name })),
  });
}

// Serah terima kelas ke guru lain di sekolah yang sama (mis. mutasi guru). HANYA mengganti guru kelas:
// pemilik kelas (teacher_id) dan nama guru di data kelas. Murid, catatan, nilai, dan rapor tidak disentuh.
export async function PATCH(req, { params }) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Belum terdaftar sebagai admin/kepsek." }, { status: 403 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const guruId = String(body.guruId || "").slice(0, 100);
  if (!guruId) return NextResponse.json({ error: "Pilih guru pengganti." }, { status: 400 });

  const supabase = getSupabaseAdmin();
  const { data: kelas, error } = await supabase.from("rapor_kelas").select("id, school_id, teacher_id, data").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!kelas) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
  if (!canAccessSchool(admin, kelas.school_id)) {
    return NextResponse.json({ error: "Tidak punya akses ke kelas ini." }, { status: 403 });
  }
  const { data: guru } = await supabase.from("teachers").select("id, name, school_id").eq("id", guruId).maybeSingle();
  if (!guru) return NextResponse.json({ error: "Guru tidak ditemukan." }, { status: 404 });
  if (guru.school_id !== kelas.school_id) {
    return NextResponse.json(
      { error: "Guru ini tercatat di sekolah lain. Perbarui dulu sekolahnya di menu Data Guru." },
      { status: 400 },
    );
  }
  if (guru.id === kelas.teacher_id) return NextResponse.json({ ok: true, guru: guru.name });

  const data = kelas.data || {};
  const dataBaru = { ...data, kelas: { ...(data.kelas || {}), guruId: guru.id, guru: guru.name } };
  const { error: e1 } = await supabase.from("rapor_kelas").update({ teacher_id: guru.id, data: dataBaru }).eq("id", id);
  if (e1) return NextResponse.json({ error: e1.message }, { status: 500 });
  const { error: e2 } = await supabase.from("rapor_jurnal").update({ teacher_id: guru.id }).eq("kelas_id", id);
  if (e2) return NextResponse.json({ error: e2.message }, { status: 500 });
  const { error: e3 } = await supabase.from("rapor_rencana").update({ teacher_id: guru.id }).eq("kelas_id", id);
  if (e3) return NextResponse.json({ error: e3.message }, { status: 500 });
  return NextResponse.json({ ok: true, guru: guru.name });
}
