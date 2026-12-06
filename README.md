# Martabak Madura MANTAB — Web Katalog Menu & Order Notes

Web katalog menu F&B mobile-first (`max-w-[480px]`) berbasis Next.js 16 (Static Export), Tailwind CSS v4, Zustand, dan Supabase.

## Fitur Utama

### Sisi Pembeli (Visitor)
- **Split-Pane Scrollspy Katalog (`/`):** Daftar kategori vertikal di sisi kiri yang otomatis mengikuti scroll menu di sisi kanan, lengkap dengan sticky header & divider per kategori serta pencarian cepat.
- **Varian Menu & Stok:** Mendukung pilihan varian (single/multiple, wajib/opsional, tambahan harga), quick-add via bottom sheet, validasi batas stok, dan deskripsi lengkap di halaman detail (`/product?id=...`).
- **Checkout & Order Notes PNG (`/checkout`):** Merender struk pesanan bergambar PNG otomatis (`html-to-image`) dengan rincian varian, lalu mengirim ke WhatsApp Owner via Web Share API (mobile) atau auto-copy + auto-download + `wa.me` (desktop).
- **Riwayat Pesanan (`/orders` & `/orders/detail?id=...`):** Tersimpan lokal di perangkat pembeli untuk preview struk, kirim ulang WA, atau download PNG.

### Sisi Admin (`/admin`)
- **Login Admin (`/admin/login`):** Menggunakan Supabase Auth (atau Mode Demo Lokal otomatis jika `.env.local` belum diisi).
- **Template Varian Reusable:** Tambah/edit template varian sekali (dari Dashboard maupun langsung di Form Menu) dan perubahan otomatis berlaku di seluruh menu yang menggunakannya. Menambah varian baru dari form menu wajib tersimpan sebagai template reusable.
- **Form Menu Lengkap:** Multi-foto dengan crop 1:1 & kompresi WebP `<150KB`, kategori + auto-SKU (`MG-001`, dst), deskripsi menu, input stok angka + checkbox **Tandai Stok Habis**, serta pemilihan template varian.
- **Quick Toggle & Pengaturan WA Owner:** Ubah status Ready/Habis instan dan atur nomor WhatsApp tujuan checkout dari dashboard.

## Setup Lokal & Supabase

1. Install dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.local.example` menjadi `.env.local` dan isi kredensial Supabase (opsional; tanpa ini aplikasi tetap berjalan di **Mode Demo Lokal** menggunakan `localStorage`).
3. Jalankan `supabase/schema.sql` di SQL Editor proyek Supabase Anda untuk membuat tabel (`categories`, `products`, `variant_groups`, `product_variant_groups`, `store_settings`), trigger auto-SKU, RLS policies, dan bucket `product-images`.
4. Jalankan server development:
   ```bash
   npm run dev
   ```
5. Build static export:
   ```bash
   npm run build
   ```
