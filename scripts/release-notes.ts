import { COPI_VERSION } from '../src/version';

export function buildBilingualReleaseNotes(tag = `v${COPI_VERSION}`): string {
  return `## Bahasa Indonesia (${tag})

### Fitur Baru & Peningkatan Utama
- **100% Inline SVG Icons**: Seluruh indikator dan tombol aksi menggunakan ikon SVG terukur (tanpa emoji atau simbol Unicode).
- **Pin / Star Key Favorit**: Sematkan cookie dan key \`localStorage\` / \`sessionStorage\` penting agar selalu tampil di urutan teratas per domain.
- **Rename & Clone Key Storage**: Ganti nama key secara langsung (otomatis membersihkan key lama) atau duplikasi key dalam satu klik di tab Storage.
- **Compact Share String (\`copi1:\` / \`copi1e:\`)**: Kompresi bundle sesi satu baris dengan \`CompressionStream('gzip')\` dan enkripsi opsional \`AES-256-GCM\` untuk kirim cepat lewat chat atau clipboard, langsung terbaca di Cookies, Storage, Vault, dan Command Palette (\`Ctrl+K\`).
- **Format ke-11 \`Set-Cookie:\` Import & Export**: Ekspor dan impor multi-baris header response \`Set-Cookie:\` lengkap dengan atribut \`HttpOnly\`, \`Secure\`, \`SameSite\`, \`Domain\`, \`Path\`, dan \`Expires\`/\`Max-Age\`.
- **Panel Detail \`Show\` / \`Hide\` Resizable & Responsif**: Panel inspektor kini dapat di-drag besar-kecil (vertikal di layar sempit/HP, horizontal di layar lebar) maupun lewat tombol \`-\`/\`+\`, \`Full\`, dan \`Hide\`, tersimpan otomatis di \`localStorage\`.
- **Auto-Open Overlay per Domain**: Pengaturan satu klik di tab Tools (mode Extension) untuk membuka overlay Copi otomatis di domain kerja pilihan.
- **Persistensi Tema \`light\` / \`dark\` Instan**: Pilihan tema langsung tersimpan ke \`localStorage\` (\`copi_theme\`) tanpa kedipan gelap saat reload, baik di aplikasi Copi maupun halaman GitHub Pages dua bahasa (ID / EN).

### Perbaikan Bug
- Memperbaiki error \`window.__COPI__.toggle is not a function\` saat Bookmarklet Loader dijalankan setelah userscript Via/Tampermonkey.
- Klik \`+ Add\`, \`Edit\`, \`Clone\`, \`Inspect\`, atau \`Paste cURL\` otomatis membuka panel detail yang sedang ter-minimize.
- Mencegah terbuatnya cookie palsu bernama \`Path\`/\`SameSite\` saat menempel baris \`Set-Cookie\` beratribut tanpa awalan header.
- Mempertahankan \`storeId\` (Incognito / Firefox Container) dan menghapus cookie lama saat mengganti \`Name\`, \`Domain\`, atau \`Path\`.

---

## English (${tag})

### New Features & Highlights
- **100% Inline SVG Icons**: Every indicator and control uses crisp authored inline SVGs (zero emojis or Unicode symbol glyphs).
- **Pin / Star Favorite Keys**: Pin important cookies and \`localStorage\` / \`sessionStorage\` keys so they always sort to the top per domain.
- **Storage Key Rename & Clone**: Rename any \`localStorage\` or \`sessionStorage\` key in place (automatically removing the old key) or clone it in one click.
- **Compact Share String (\`copi1:\` / \`copi1e:\`)**: Single-line \`CompressionStream('gzip')\` session share strings with optional \`AES-256-GCM\` passphrase encryption, ready to copy and import across Cookies, Storage, Vault, and Command Palette (\`Ctrl+K\`).
- **11th Format \`Set-Cookie:\` Multi-Line Import & Export**: Export and import full \`Set-Cookie:\` response headers preserving \`HttpOnly\`, \`Secure\`, \`SameSite\`, \`Domain\`, \`Path\`, and \`Expires\`/\`Max-Age\`.
- **Draggable Resizable \`Show\` / \`Hide\` Detail Pane & Dock**: Smoothly drag-resize the detail inspector vertically (on mobile/narrow panels) or horizontally (on wide panels), or adjust via \`-\`/\`+\`, \`Full\`, and \`Hide\` controls persisted in \`localStorage\`.
- **Auto-Open Overlay per Domain**: Toggle automatic overlay launch for selected work domains directly from the Tools tab in Extension mode.
- **Instant \`localStorage\` Light / Dark Persistence**: Theme selection persists synchronously in \`localStorage\` (\`copi_theme\`) with zero dark flash on reload across both Copi and the bilingual (ID / EN) GitHub Pages site.

### Bug Fixes
- Fixed \`window.__COPI__.toggle is not a function\` when running Bookmarklet Loader alongside Via/Tampermonkey userscripts.
- Clicking \`+ Add\`, \`Edit\`, \`Clone\`, \`Inspect\`, or \`Paste cURL\` now automatically expands a minimized detail pane.
- Fixed pasting raw \`Set-Cookie\` lines with attributes creating spurious \`Path\`/\`SameSite\` cookies.
- Preserved \`storeId\` (Incognito / Firefox Containers) and cleaned up the previous cookie when renaming \`Name\`, \`Domain\`, or \`Path\`.
`;
}
