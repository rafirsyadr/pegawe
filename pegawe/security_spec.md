# Spesifikasi Keamanan Firestore HadirCloud (Phase 0 Security TDD)

## 1. Data Invariants
1. **Kepemilikan Tunggal Terverifikasi**: Setiap dokumen pada `/employees/{employeeDocId}` wajib memiliki `ownerId == request.auth.uid` saat pembuatan dan tidak boleh diubah (`incoming().ownerId == existing().ownerId`).
2. **Pengguna Terverifikasi**: Operasi tulis (`create`, `update`, `delete`) hanya diizinkan bagi pengguna dengan `request.auth != null` dan `request.auth.token.email_verified == true`.
3. **Skema Ketat Dataset Kaggle + Absensi**: Seluruh 15 field wajib (`employeeId`, `employeeName`, `Education`, `JoiningYear`, `City`, `PaymentTier`, `Age`, `Gender`, `EverBenched`, `ExperienceInCurrentDomain`, `LeaveOrNot`, `attendanceStatus`, `ownerId`, `createdAt`, `updatedAt`) wajib hadir tanpa field bayangan (`hasAll` + `hasOnly`).
4. **Integritas Temporal**: `createdAt` dan `updatedAt` harus sama dengan `request.time` saat pembuatan; `createdAt` bersifat imutabel dan `updatedAt == request.time` saat pembaruan.
5. **Batasan Ukuran & Tipe**: Setiap string wajib memiliki batas `.size()`, ID dokumen harus cocok dengan `^[a-zA-Z0-9_\\-]+$`, dan nilai numerik berada dalam rentang domain yang valid (`PaymentTier` 1..3, `LeaveOrNot` 0..1, `JoiningYear` 2000..2030, `Age` 18..80, `ExperienceInCurrentDomain` 0..50).

## 2. The "Dirty Dozen" Payloads (Harus Menghasilkan `PERMISSION_DENIED`)
1. **Unauthenticated Create**: Mengirim dokumen karyawan valid tanpa `request.auth`.
2. **Unverified Email Write**: Pengguna masuk dengan `email_verified: false` mencoba menulis ke `/employees/emp_1`.
3. **Identity Spoofing**: Pengguna `uid_A` mencoba membuat dokumen dengan `ownerId: "uid_B"`.
4. **Shadow / Ghost Field**: Menyertakan field tambahan `{ ..., isAdmin: true }` saat `create`.
5. **Invalid Document ID Poisoning**: Membuat dokumen pada `/employees/bad$id!with.special.chars`.
6. **Oversized String (Denial of Wallet)**: Mengirim `employeeName` sepanjang 5.000 karakter (> 100).
7. **Invalid Enum Education**: Mengirim `Education: "SMP"` (di luar `["Bachelors", "Masters", "PHD"]`).
8. **Out-of-Range PaymentTier**: Mengirim `PaymentTier: 99` (di luar `[1, 2, 3]`).
9. **Spoofed Timestamp on Create**: Mengirim `createdAt` manual dari klien alih-alih `serverTimestamp()`.
10. **Immutable Field Mutation on Update**: Mencoba mengubah `ownerId` atau `createdAt` saat `update`.
11. **Cross-Tenant Read/List**: Pengguna `uid_A` mencoba membaca (`get`/`list`) dokumen milik `uid_B`.
12. **Admin Email Spoofing**: Pengguna dengan email admin tetapi `email_verified: false` mencoba membaca dokumen pengguna lain.
