export type ProofreadCategory = 'spelling' | 'grammar' | 'punctuation' | 'repetition';
export type ProofreadLanguagePref = 'auto' | 'en' | 'id';
export type ResolvedProofLanguage = 'en' | 'id';

export interface ProofreadSuggestion {
  id: string;
  category: ProofreadCategory;
  language: ResolvedProofLanguage;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  canApply: boolean;
  reasonEn: string;
  reasonId: string;
}

const ENGLISH_ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'rev',
  'gen',
  'col',
  'lt',
  'sgt',
  'capt',
  'vs',
  'etc',
  'eg',
  'e.g',
  'ie',
  'i.e',
  'vol',
  'ch',
  'fig',
  'approx',
  'dept',
  'est',
  'inc',
  'ltd',
  'p.s',
  'a.m',
  'p.m',
  'u.s',
  'u.k',
]);

const INDONESIAN_ABBREVIATIONS = new Set([
  'dr',
  'drs',
  'dra',
  'drg',
  'drh',
  'ir',
  'prof',
  'hj',
  'h',
  'kh',
  'k.h',
  'sdr',
  'sdri',
  'bpk',
  'bp',
  'ny',
  'nn',
  'tn',
  'pdt',
  'rm',
  'ust',
  'kol',
  'jend',
  'letjen',
  'mayjen',
  'brigjen',
  'kpt',
  'dkk',
  'dll',
  'dsb',
  'dst',
  'hlm',
  'hal',
  'tgl',
  'thn',
  'bln',
  'jl',
  'jln',
  'gg',
  'kab',
  'kec',
  'kel',
  'rt',
  'rw',
  'yth',
  'a.n',
  'u.b',
  'u.p',
  's.d',
  'd.p.p',
  's.h',
  'm.h',
  's.pd',
  'm.pd',
  's.e',
  'm.m',
  's.t',
  'm.t',
  's.si',
  'm.si',
  's.kom',
  'm.kom',
  's.ked',
  'sp.a',
  'ph.d',
  'yg',
  'dgn',
  'tsb',
  'mis',
  'cth',
  'pt',
  'cv',
  'tbk',
  'rp',
  'ps',
  'ay',
  'lamp',
  'cet',
  'ed',
  'gbr',
  'kpd',
  'ttg',
  'utk',
  'sdg',
  'dlm',
  'pd',
  'krn',
  'blm',
  'sdh',
  'tdk',
  'w.i.b',
  'w.i.t.a',
  'w.i.t',
]);

const INDONESIAN_STOPWORDS = new Set([
  'yang',
  'dan',
  'di',
  'ke',
  'dari',
  'ini',
  'itu',
  'untuk',
  'dengan',
  'tidak',
  'adalah',
  'pada',
  'saya',
  'aku',
  'kamu',
  'engkau',
  'dia',
  'ia',
  'mereka',
  'kami',
  'kita',
  'ada',
  'sudah',
  'belum',
  'sedang',
  'akan',
  'mau',
  'ingin',
  'bisa',
  'dapat',
  'harus',
  'oleh',
  'atau',
  'karena',
  'sebab',
  'tetapi',
  'tapi',
  'namun',
  'lalu',
  'kemudian',
  'saat',
  'ketika',
  'dalam',
  'luar',
  'atas',
  'bawah',
  'depan',
  'belakang',
  'samping',
  'sebuah',
  'para',
  'bahwa',
  'juga',
  'telah',
  'masih',
  'lagi',
  'saja',
  'hanya',
  'sangat',
  'sekali',
  'besok',
  'kemarin',
  'hari',
  'pagi',
  'siang',
  'malam',
  'rumah',
  'rumahnya',
  'pergi',
  'datang',
  'pulang',
  'tinggal',
  'bertemu',
  'bekerja',
  'makan',
  'minum',
  'tidur',
  'berkata',
  'bertanya',
  'menjawab',
  'tahu',
  'kenal',
  'apa',
  'apakah',
  'siapa',
  'kapan',
  'mana',
  'dimana',
  'bagaimana',
  'mengapa',
  'kenapa',
  'huruf',
  'kata',
  'kalimat',
  'bab',
  'pasal',
  'ayat',
  'ibu',
  'bapak',
  'adik',
  'kakak',
  'orang',
  'anak',
  'dr',
  'dkk',
  'dll',
  'dsb',
  'dst',
  'yth',
  'bpk',
  'sdr',
  'sdri',
  'jl',
  'jln',
  'hlm',
  'tgl',
  'thn',
  'yg',
  'dgn',
  'tsb',
]);

const ENGLISH_STOPWORDS = new Set([
  'the',
  'and',
  'to',
  'of',
  'in',
  'is',
  'that',
  'it',
  'for',
  'was',
  'on',
  'are',
  'with',
  'as',
  'he',
  'she',
  'they',
  'we',
  'you',
  'had',
  'have',
  'not',
  'but',
  'from',
  'or',
  'by',
  'this',
  'when',
  'were',
  'been',
  'into',
  'could',
  'would',
  'should',
  'their',
  'there',
  'his',
  'her',
]);

// High-confidence Indonesian KBBI/EYD spelling & preposition slips
const ID_TYPO_DICTIONARY: Record<string, { fix: string; noteId: string; noteEn: string }> = {
  karna: { fix: 'karena', noteId: 'Bentuk baku KBBI adalah "karena".', noteEn: 'Standard Indonesian spelling is "karena".' },
  sekedar: { fix: 'sekadar', noteId: 'Bentuk baku KBBI adalah "sekadar".', noteEn: 'Standard Indonesian spelling is "sekadar".' },
  resiko: { fix: 'risiko', noteId: 'Bentuk baku KBBI adalah "risiko".', noteEn: 'Standard Indonesian spelling is "risiko".' },
  praktek: { fix: 'praktik', noteId: 'Bentuk baku KBBI adalah "praktik".', noteEn: 'Standard Indonesian spelling is "praktik".' },
  analisa: { fix: 'analisis', noteId: 'Bentuk baku KBBI adalah "analisis".', noteEn: 'Standard Indonesian spelling is "analisis".' },
  tehnik: { fix: 'teknik', noteId: 'Bentuk baku KBBI adalah "teknik".', noteEn: 'Standard Indonesian spelling is "teknik".' },
  ijin: { fix: 'izin', noteId: 'Bentuk baku KBBI adalah "izin".', noteEn: 'Standard Indonesian spelling is "izin".' },
  nasehat: { fix: 'nasihat', noteId: 'Bentuk baku KBBI adalah "nasihat".', noteEn: 'Standard Indonesian spelling is "nasihat".' },
  aktifitas: { fix: 'aktivitas', noteId: 'Bentuk baku KBBI adalah "aktivitas".', noteEn: 'Standard Indonesian spelling is "aktivitas".' },
  kreatifitas: { fix: 'kreativitas', noteId: 'Bentuk baku KBBI adalah "kreativitas".', noteEn: 'Standard Indonesian spelling is "kreativitas".' },
  efektifitas: { fix: 'efektivitas', noteId: 'Bentuk baku KBBI adalah "efektivitas".', noteEn: 'Standard Indonesian spelling is "efektivitas".' },
  apotik: { fix: 'apotek', noteId: 'Bentuk baku KBBI adalah "apotek".', noteEn: 'Standard Indonesian spelling is "apotek".' },
  atlit: { fix: 'atlet', noteId: 'Bentuk baku KBBI adalah "atlet".', noteEn: 'Standard Indonesian spelling is "atlet".' },
  cabe: { fix: 'cabai', noteId: 'Bentuk baku KBBI adalah "cabai".', noteEn: 'Standard Indonesian spelling is "cabai".' },
  cidera: { fix: 'cedera', noteId: 'Bentuk baku KBBI adalah "cedera".', noteEn: 'Standard Indonesian spelling is "cedera".' },
  diagnosa: { fix: 'diagnosis', noteId: 'Bentuk baku KBBI adalah "diagnosis".', noteEn: 'Standard Indonesian spelling is "diagnosis".' },
  febuari: { fix: 'Februari', noteId: 'Ejaan baku nama bulan adalah "Februari".', noteEn: 'Standard Indonesian spelling is "Februari".' },
  hakekat: { fix: 'hakikat', noteId: 'Bentuk baku KBBI adalah "hakikat".', noteEn: 'Standard Indonesian spelling is "hakikat".' },
  hembus: { fix: 'embus', noteId: 'Kata dasar baku KBBI adalah "embus".', noteEn: 'Standard Indonesian root word is "embus".' },
  hirarki: { fix: 'hierarki', noteId: 'Bentuk baku KBBI adalah "hierarki".', noteEn: 'Standard Indonesian spelling is "hierarki".' },
  hisap: { fix: 'isap', noteId: 'Kata dasar baku KBBI adalah "isap".', noteEn: 'Standard Indonesian root word is "isap".' },
  jadual: { fix: 'jadwal', noteId: 'Bentuk baku KBBI adalah "jadwal".', noteEn: 'Standard Indonesian spelling is "jadwal".' },
  jendral: { fix: 'jenderal', noteId: 'Bentuk baku KBBI adalah "jenderal".', noteEn: 'Standard Indonesian spelling is "jenderal".' },
  karir: { fix: 'karier', noteId: 'Bentuk baku KBBI adalah "karier".', noteEn: 'Standard Indonesian spelling is "karier".' },
  katagori: { fix: 'kategori', noteId: 'Bentuk baku KBBI adalah "kategori".', noteEn: 'Standard Indonesian spelling is "kategori".' },
  kawatir: { fix: 'khawatir', noteId: 'Bentuk baku KBBI adalah "khawatir".', noteEn: 'Standard Indonesian spelling is "khawatir".' },
  komplit: { fix: 'komplet', noteId: 'Bentuk baku KBBI adalah "komplet".', noteEn: 'Standard Indonesian spelling is "komplet".' },
  konkrit: { fix: 'konkret', noteId: 'Bentuk baku KBBI adalah "konkret".', noteEn: 'Standard Indonesian spelling is "konkret".' },
  kwalitas: { fix: 'kualitas', noteId: 'Bentuk baku KBBI adalah "kualitas".', noteEn: 'Standard Indonesian spelling is "kualitas".' },
  kwantitas: { fix: 'kuantitas', noteId: 'Bentuk baku KBBI adalah "kuantitas".', noteEn: 'Standard Indonesian spelling is "kuantitas".' },
  lembab: { fix: 'lembap', noteId: 'Bentuk baku KBBI adalah "lembap".', noteEn: 'Standard Indonesian spelling is "lembap".' },
  lobang: { fix: 'lubang', noteId: 'Bentuk baku KBBI adalah "lubang".', noteEn: 'Standard Indonesian spelling is "lubang".' },
  mahluk: { fix: 'makhluk', noteId: 'Bentuk baku KBBI adalah "makhluk".', noteEn: 'Standard Indonesian spelling is "makhluk".' },
  mahkluk: { fix: 'makhluk', noteId: 'Bentuk baku KBBI adalah "makhluk".', noteEn: 'Standard Indonesian spelling is "makhluk".' },
  merubah: { fix: 'mengubah', noteId: 'Imbuhan meN- + ubah membentuk kata baku "mengubah".', noteEn: 'Standard affixed form is "mengubah".' },
  mesjid: { fix: 'masjid', noteId: 'Bentuk baku KBBI adalah "masjid".', noteEn: 'Standard Indonesian spelling is "masjid".' },
  metoda: { fix: 'metode', noteId: 'Bentuk baku KBBI adalah "metode".', noteEn: 'Standard Indonesian spelling is "metode".' },
  milyar: { fix: 'miliar', noteId: 'Bentuk baku KBBI adalah "miliar".', noteEn: 'Standard Indonesian spelling is "miliar".' },
  nampak: { fix: 'tampak', noteId: 'Bentuk baku KBBI adalah "tampak".', noteEn: 'Standard Indonesian spelling is "tampak".' },
  nafas: { fix: 'napas', noteId: 'Bentuk baku KBBI adalah "napas".', noteEn: 'Standard Indonesian spelling is "napas".' },
  obyek: { fix: 'objek', noteId: 'Bentuk baku KBBI adalah "objek".', noteEn: 'Standard Indonesian spelling is "objek".' },
  fikir: { fix: 'pikir', noteId: 'Bentuk baku KBBI adalah "pikir".', noteEn: 'Standard Indonesian spelling is "pikir".' },
  pondasi: { fix: 'fondasi', noteId: 'Bentuk baku KBBI adalah "fondasi".', noteEn: 'Standard Indonesian spelling is "fondasi".' },
  propinsi: { fix: 'provinsi', noteId: 'Bentuk baku KBBI adalah "provinsi".', noteEn: 'Standard Indonesian spelling is "provinsi".' },
  seksama: { fix: 'saksama', noteId: 'Bentuk baku KBBI adalah "saksama".', noteEn: 'Standard Indonesian spelling is "saksama".' },
  silahturahmi: { fix: 'silaturahmi', noteId: 'Bentuk baku KBBI adalah "silaturahmi".', noteEn: 'Standard Indonesian spelling is "silaturahmi".' },
  sistim: { fix: 'sistem', noteId: 'Bentuk baku KBBI adalah "sistem".', noteEn: 'Standard Indonesian spelling is "sistem".' },
  standart: { fix: 'standar', noteId: 'Bentuk baku KBBI adalah "standar".', noteEn: 'Standard Indonesian spelling is "standar".' },
  subyek: { fix: 'subjek', noteId: 'Bentuk baku KBBI adalah "subjek".', noteEn: 'Standard Indonesian spelling is "subjek".' },
  sutera: { fix: 'sutra', noteId: 'Bentuk baku KBBI adalah "sutra".', noteEn: 'Standard Indonesian spelling is "sutra".' },
  taubat: { fix: 'tobat', noteId: 'Bentuk baku KBBI adalah "tobat".', noteEn: 'Standard Indonesian spelling is "tobat".' },
  terlanjur: { fix: 'telanjur', noteId: 'Bentuk baku KBBI adalah "telanjur".', noteEn: 'Standard Indonesian spelling is "telanjur".' },
  terlentang: { fix: 'telentang', noteId: 'Bentuk baku KBBI adalah "telentang".', noteEn: 'Standard Indonesian spelling is "telentang".' },
  terimakasih: { fix: 'terima kasih', noteId: 'Penulisan baku dipisah: "terima kasih".', noteEn: 'Written as two words: "terima kasih".' },
  disana: { fix: 'di sana', noteId: 'Kata depan "di" penunjuk tempat ditulis terpisah: "di sana".', noteEn: 'Locative preposition "di" is written separately: "di sana".' },
  disini: { fix: 'di sini', noteId: 'Kata depan "di" penunjuk tempat ditulis terpisah: "di sini".', noteEn: 'Locative preposition "di" is written separately: "di sini".' },
  disitu: { fix: 'di situ', noteId: 'Kata depan "di" penunjuk tempat ditulis terpisah: "di situ".', noteEn: 'Locative preposition "di" is written separately: "di situ".' },
  dimana: { fix: 'di mana', noteId: 'Kata depan "di" ditulis terpisah: "di mana".', noteEn: 'Written separately: "di mana".' },
  kemana: { fix: 'ke mana', noteId: 'Kata depan "ke" ditulis terpisah: "ke mana".', noteEn: 'Written separately: "ke mana".' },
  darimana: { fix: 'dari mana', noteId: 'Kata depan "dari" ditulis terpisah: "dari mana".', noteEn: 'Written separately: "dari mana".' },
  diatas: { fix: 'di atas', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di atas".', noteEn: 'Locative preposition "di" is written separately: "di atas".' },
  dibawah: { fix: 'di bawah', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di bawah".', noteEn: 'Locative preposition "di" is written separately: "di bawah".' },
  didalam: { fix: 'di dalam', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di dalam".', noteEn: 'Locative preposition "di" is written separately: "di dalam".' },
  diluar: { fix: 'di luar', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di luar".', noteEn: 'Locative preposition "di" is written separately: "di luar".' },
  didepan: { fix: 'di depan', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di depan".', noteEn: 'Locative preposition "di" is written separately: "di depan".' },
  dibelakang: { fix: 'di belakang', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di belakang".', noteEn: 'Locative preposition "di" is written separately: "di belakang".' },
  disamping: { fix: 'di samping', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di samping".', noteEn: 'Locative preposition "di" is written separately: "di samping".' },
  diantara: { fix: 'di antara', noteId: 'Kata depan "di" penunjuk posisi ditulis terpisah: "di antara".', noteEn: 'Locative preposition "di" is written separately: "di antara".' },
  dirumah: { fix: 'di rumah', noteId: 'Kata depan "di" penunjuk tempat ditulis terpisah: "di rumah".', noteEn: 'Locative preposition "di" is written separately: "di rumah".' },
  dikota: { fix: 'di kota', noteId: 'Kata depan "di" penunjuk tempat ditulis terpisah: "di kota".', noteEn: 'Locative preposition "di" is written separately: "di kota".' },
  dikamar: { fix: 'di kamar', noteId: 'Kata depan "di" penunjuk tempat ditulis terpisah: "di kamar".', noteEn: 'Locative preposition "di" is written separately: "di kamar".' },
  dihutan: { fix: 'di hutan', noteId: 'Kata depan "di" penunjuk tempat ditulis terpisah: "di hutan".', noteEn: 'Locative preposition "di" is written separately: "di hutan".' },
  siapapun: { fix: 'siapa pun', noteId: 'Partikel "pun" pada kata ganti ditulis terpisah: "siapa pun".', noteEn: 'Written separately according to EYD: "siapa pun".' },
  apapun: { fix: 'apa pun', noteId: 'Partikel "pun" pada kata ganti ditulis terpisah: "apa pun".', noteEn: 'Written separately according to EYD: "apa pun".' },
  kapanpun: { fix: 'kapan pun', noteId: 'Partikel "pun" ditulis terpisah: "kapan pun".', noteEn: 'Written separately according to EYD: "kapan pun".' },
  tidka: { fix: 'tidak', noteId: 'Kemungkinan salah ketik dari "tidak".', noteEn: 'Likely typo for "tidak".' },
  yagn: { fix: 'yang', noteId: 'Kemungkinan salah ketik dari "yang".', noteEn: 'Likely typo for "yang".' },
  denagn: { fix: 'dengan', noteId: 'Kemungkinan salah ketik dari "dengan".', noteEn: 'Likely typo for "dengan".' },
  sebenernya: { fix: 'sebenarnya', noteId: 'Bentuk baku KBBI adalah "sebenarnya".', noteEn: 'Standard Indonesian spelling is "sebenarnya".' },
};

// Optional EYD V capitalization suggestions (applied ONLY when user explicitly accepts in Proofreading)
const ID_EYD_PROPER_CAPS: Record<string, { fix: string; noteId: string; noteEn: string }> = {
  senin: { fix: 'Senin', noteId: 'Menurut EYD V, nama hari diawali huruf kapital: "Senin".', noteEn: 'Days of the week are capitalized in EYD V: "Senin".' },
  selasa: { fix: 'Selasa', noteId: 'Menurut EYD V, nama hari diawali huruf kapital: "Selasa".', noteEn: 'Days of the week are capitalized in EYD V: "Selasa".' },
  rabu: { fix: 'Rabu', noteId: 'Menurut EYD V, nama hari diawali huruf kapital: "Rabu".', noteEn: 'Days of the week are capitalized in EYD V: "Rabu".' },
  kamis: { fix: 'Kamis', noteId: 'Menurut EYD V, nama hari diawali huruf kapital: "Kamis".', noteEn: 'Days of the week are capitalized in EYD V: "Kamis".' },
  jumat: { fix: 'Jumat', noteId: 'Menurut EYD V, nama hari diawali huruf kapital: "Jumat".', noteEn: 'Days of the week are capitalized in EYD V: "Jumat".' },
  sabtu: { fix: 'Sabtu', noteId: 'Menurut EYD V, nama hari diawali huruf kapital: "Sabtu".', noteEn: 'Days of the week are capitalized in EYD V: "Sabtu".' },
  januari: { fix: 'Januari', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Januari".', noteEn: 'Month names are capitalized in EYD V: "Januari".' },
  februari: { fix: 'Februari', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Februari".', noteEn: 'Month names are capitalized in EYD V: "Februari".' },
  maret: { fix: 'Maret', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Maret".', noteEn: 'Month names are capitalized in EYD V: "Maret".' },
  april: { fix: 'April', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "April".', noteEn: 'Month names are capitalized in EYD V: "April".' },
  mei: { fix: 'Mei', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Mei".', noteEn: 'Month names are capitalized in EYD V: "Mei".' },
  juni: { fix: 'Juni', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Juni".', noteEn: 'Month names are capitalized in EYD V: "Juni".' },
  juli: { fix: 'Juli', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Juli".', noteEn: 'Month names are capitalized in EYD V: "Juli".' },
  agustus: { fix: 'Agustus', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Agustus".', noteEn: 'Month names are capitalized in EYD V: "Agustus".' },
  september: { fix: 'September', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "September".', noteEn: 'Month names are capitalized in EYD V: "September".' },
  oktober: { fix: 'Oktober', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Oktober".', noteEn: 'Month names are capitalized in EYD V: "Oktober".' },
  november: { fix: 'November', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "November".', noteEn: 'Month names are capitalized in EYD V: "November".' },
  desember: { fix: 'Desember', noteId: 'Menurut EYD V, nama bulan diawali huruf kapital: "Desember".', noteEn: 'Month names are capitalized in EYD V: "Desember".' },
  islam: { fix: 'Islam', noteId: 'Menurut EYD V, nama agama diawali huruf kapital: "Islam".', noteEn: 'Names of religions are capitalized in EYD V: "Islam".' },
  kristen: { fix: 'Kristen', noteId: 'Menurut EYD V, nama agama diawali huruf kapital: "Kristen".', noteEn: 'Names of religions are capitalized in EYD V: "Kristen".' },
  katolik: { fix: 'Katolik', noteId: 'Menurut EYD V, nama agama diawali huruf kapital: "Katolik".', noteEn: 'Names of religions are capitalized in EYD V: "Katolik".' },
  hindu: { fix: 'Hindu', noteId: 'Menurut EYD V, nama agama diawali huruf kapital: "Hindu".', noteEn: 'Names of religions are capitalized in EYD V: "Hindu".' },
  buddha: { fix: 'Buddha', noteId: 'Menurut EYD V, nama agama diawali huruf kapital: "Buddha".', noteEn: 'Names of religions are capitalized in EYD V: "Buddha".' },
  konghucu: { fix: 'Konghucu', noteId: 'Menurut EYD V, nama agama diawali huruf kapital: "Konghucu".', noteEn: 'Names of religions are capitalized in EYD V: "Konghucu".' },
  natal: { fix: 'Natal', noteId: 'Menurut EYD V, nama hari raya diawali huruf kapital: "Natal".', noteEn: 'Holiday names are capitalized in EYD V: "Natal".' },
  waisak: { fix: 'Waisak', noteId: 'Menurut EYD V, nama hari raya diawali huruf kapital: "Waisak".', noteEn: 'Holiday names are capitalized in EYD V: "Waisak".' },
  nyepi: { fix: 'Nyepi', noteId: 'Menurut EYD V, nama hari raya diawali huruf kapital: "Nyepi".', noteEn: 'Holiday names are capitalized in EYD V: "Nyepi".' },
  imlek: { fix: 'Imlek', noteId: 'Menurut EYD V, nama hari raya diawali huruf kapital: "Imlek".', noteEn: 'Holiday names are capitalized in EYD V: "Imlek".' },
  idulfitri: { fix: 'Idulfitri', noteId: 'Menurut EYD V, nama hari raya ditulis kapital: "Idulfitri".', noteEn: 'Holiday names are capitalized in EYD V: "Idulfitri".' },
  iduladha: { fix: 'Iduladha', noteId: 'Menurut EYD V, nama hari raya ditulis kapital: "Iduladha".', noteEn: 'Holiday names are capitalized in EYD V: "Iduladha".' },
  indonesia: { fix: 'Indonesia', noteId: 'Menurut EYD V, nama geografis/negara diawali huruf kapital: "Indonesia".', noteEn: 'Geographical names are capitalized in EYD V: "Indonesia".' },
  jakarta: { fix: 'Jakarta', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Jakarta".', noteEn: 'Place names are capitalized in EYD V: "Jakarta".' },
  yogyakarta: { fix: 'Yogyakarta', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Yogyakarta".', noteEn: 'Place names are capitalized in EYD V: "Yogyakarta".' },
  bandung: { fix: 'Bandung', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Bandung".', noteEn: 'Place names are capitalized in EYD V: "Bandung".' },
  surabaya: { fix: 'Surabaya', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Surabaya".', noteEn: 'Place names are capitalized in EYD V: "Surabaya".' },
  medan: { fix: 'Medan', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Medan".', noteEn: 'Place names are capitalized in EYD V: "Medan".' },
  semarang: { fix: 'Semarang', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Semarang".', noteEn: 'Place names are capitalized in EYD V: "Semarang".' },
  makassar: { fix: 'Makassar', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Makassar".', noteEn: 'Place names are capitalized in EYD V: "Makassar".' },
  palembang: { fix: 'Palembang', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Palembang".', noteEn: 'Place names are capitalized in EYD V: "Palembang".' },
  denpasar: { fix: 'Denpasar', noteId: 'Menurut EYD V, nama kota/geografis diawali huruf kapital: "Denpasar".', noteEn: 'Place names are capitalized in EYD V: "Denpasar".' },
  bali: { fix: 'Bali', noteId: 'Menurut EYD V, nama geografis diawali huruf kapital: "Bali".', noteEn: 'Geographical names are capitalized in EYD V: "Bali".' },
  jawa: { fix: 'Jawa', noteId: 'Menurut EYD V, nama geografis diawali huruf kapital: "Jawa".', noteEn: 'Geographical names are capitalized in EYD V: "Jawa".' },
  sumatra: { fix: 'Sumatra', noteId: 'Menurut EYD V, nama geografis diawali huruf kapital: "Sumatra".', noteEn: 'Geographical names are capitalized in EYD V: "Sumatra".' },
  kalimantan: { fix: 'Kalimantan', noteId: 'Menurut EYD V, nama geografis diawali huruf kapital: "Kalimantan".', noteEn: 'Geographical names are capitalized in EYD V: "Kalimantan".' },
  sulawesi: { fix: 'Sulawesi', noteId: 'Menurut EYD V, nama geografis diawali huruf kapital: "Sulawesi".', noteEn: 'Geographical names are capitalized in EYD V: "Sulawesi".' },
  papua: { fix: 'Papua', noteId: 'Menurut EYD V, nama geografis diawali huruf kapital: "Papua".', noteEn: 'Geographical names are capitalized in EYD V: "Papua".' },
};

// High-confidence English typo dictionary
const EN_TYPO_DICTIONARY: Record<string, string> = {
  teh: 'the',
  hte: 'the',
  adn: 'and',
  taht: 'that',
  waht: 'what',
  wiht: 'with',
  fomr: 'from',
  jsut: 'just',
  knwo: 'know',
  shoudl: 'should',
  woudl: 'would',
  coudl: 'could',
  recieve: 'receive',
  percieve: 'perceive',
  beleive: 'believe',
  acheive: 'achieve',
  seperate: 'separate',
  occured: 'occurred',
  occassion: 'occasion',
  definately: 'definitely',
  untill: 'until',
  wierd: 'weird',
  freind: 'friend',
  tommorow: 'tomorrow',
  tomorow: 'tomorrow',
  becuase: 'because',
  beacuse: 'because',
  wich: 'which',
  whcih: 'which',
  thier: 'their',
  alot: 'a lot',
  goverment: 'government',
  enviroment: 'environment',
  accomodate: 'accommodate',
  embarass: 'embarrass',
  neccessary: 'necessary',
  necesary: 'necessary',
  priviledge: 'privilege',
  refered: 'referred',
  rythm: 'rhythm',
  sucessful: 'successful',
  truely: 'truly',
  writting: 'writing',
  begining: 'beginning',
  comming: 'coming',
  stoped: 'stopped',
  planed: 'planned',
  persuit: 'pursuit',
  maintainance: 'maintenance',
  independant: 'independent',
  existance: 'existence',
  calender: 'calendar',
  concious: 'conscious',
  grammer: 'grammar',
  knowlege: 'knowledge',
  liason: 'liaison',
  millenium: 'millennium',
  noticable: 'noticeable',
  posession: 'possession',
  recomend: 'recommend',
  speach: 'speech',
};

const AN_SILENT_H_EXCEPTIONS = new Set(['hour', 'hours', 'honest', 'honesty', 'honor', 'honour', 'honorable', 'heir', 'heiress', 'herb', 'herbal']);
const A_CONSONANT_SOUND_VOWEL_EXCEPTIONS = [
  'uni',
  'use',
  'user',
  'usual',
  'eu',
  'uk',
  'one',
  'once',
  'utensil',
  'util',
  'u.s',
  'u.k',
];

function matchOriginalCase(original: string, replacement: string): string {
  if (!original || !replacement) return replacement;
  if (original === original.toUpperCase() && original.length > 1) {
    return replacement.toUpperCase();
  }
  const first = original.charAt(0);
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export function resolveProofreadingLanguage(
  text: string,
  preference: ProofreadLanguagePref | undefined,
  uiLanguage: ResolvedProofLanguage = 'en'
): ResolvedProofLanguage {
  if (preference === 'id' || preference === 'en') {
    return preference;
  }
  if (!text || !text.trim()) {
    return uiLanguage;
  }
  const tokens = text.toLowerCase().match(/[a-zà-öø-ÿ]+/g) || [];
  let idScore = 0;
  let enScore = 0;
  for (const token of tokens) {
    if (INDONESIAN_STOPWORDS.has(token)) idScore += 1;
    if (ENGLISH_STOPWORDS.has(token)) enScore += 1;
  }
  if (idScore > enScore) return 'id';
  if (enScore > idScore) return 'en';
  return uiLanguage;
}

export interface AutoCapOptions {
  language?: ProofreadLanguagePref;
  uiLanguage?: ResolvedProofLanguage;
}

function isAbbreviationToken(rawToken: string, resolvedLang: ResolvedProofLanguage): boolean {
  const normalized = rawToken.toLowerCase().replace(/^\.+/, '');
  if (!normalized) return false;
  const abbrSet =
    resolvedLang === 'id' ? INDONESIAN_ABBREVIATIONS : ENGLISH_ABBREVIATIONS;
  if (abbrSet.has(normalized)) {
    return true;
  }
  // Single-letter initials like "A." or "J. R."
  if (/^[a-z]$/.test(normalized)) {
    return true;
  }
  // Multi-part dotted abbreviations / degrees / domains like "S.H.", "M.Pd.", "a.n.", "e.g."
  if (/^[a-z]{1,4}(\.[a-z]{1,4})+$/.test(normalized)) {
    return true;
  }
  return false;
}

/**
 * Determines whether a newly typed single lowercase letter immediately following `textBeforeTypedChar`
 * begins a new document/paragraph, a new sentence (EYD V or English), or a direct quotation.
 * Skips ordinary words after spaces, abbreviations, initials, decimals, ellipses, and poetic soft line breaks.
 */
export function shouldAutoCapitalizeBeforeCaret(
  textBeforeTypedChar: string,
  options: AutoCapOptions = {}
): boolean {
  if (!textBeforeTypedChar) return true;

  const resolvedLang = resolveProofreadingLanguage(
    textBeforeTypedChar,
    options.language,
    options.uiLanguage || 'en'
  );

  // 1. Document start or explicit blank-line paragraph break (optional opening quote/bracket/em-dash)
  if (/(?:^|\n[ \t\u00A0]*\n)[ \t\u00A0"“'‘(\[—]*$/.test(textBeforeTypedChar)) {
    return true;
  }

  // 2. Direct quotation opening introduced by comma or colon (e.g. `Dia berkata, 'aku...` or `Dia bertanya: "apa...`)
  if (/[,:][\s\u00A0]+["“'‘]$/.test(textBeforeTypedChar)) {
    return true;
  }

  // 3. Sentence boundary [.!?] + optional closing quote/paren + whitespace/line break + optional opening quote/paren
  const match = textBeforeTypedChar.match(/([.!?…])(["”'’)\]]*)[\s\u00A0]+(["“'‘(\[]*)$/);
  if (!match) return false;

  const punctuation = match[1];
  if (punctuation === '…') return false;

  const beforePunctuationIdx = match.index ?? 0;
  const beforePunctuation = textBeforeTypedChar.slice(0, beforePunctuationIdx);

  // Skip ellipsis "..."
  if (punctuation === '.' && beforePunctuation.endsWith('..')) {
    return false;
  }

  // Skip decimal/number/list prefixes like "2.5" or "1."
  if (punctuation === '.' && /\d$/.test(beforePunctuation)) {
    return false;
  }

  // Extract immediate token before '.' to skip language-appropriate abbreviations, initials, and URLs
  if (punctuation === '.') {
    const tokenMatch = beforePunctuation.match(/([A-Za-zÀ-ÖØ-öø-ÿ.]+)$/);
    if (tokenMatch && isAbbreviationToken(tokenMatch[1], resolvedLang)) {
      return false;
    }
  }

  return true;
}

/**
 * In English writing mode only, safely detects a completed standalone lowercase pronoun "i"
 * right when a trailing word separator (space/punctuation) is typed. Never triggers in Indonesian mode.
 */
export function shouldAutoCapitalizeEnglishPronounI(
  textBeforeTypedSeparator: string,
  typedSeparator: string,
  options: AutoCapOptions = {}
): boolean {
  if (!textBeforeTypedSeparator || !/^[\s\u00A0.,!?;:'"”’]$/.test(typedSeparator)) {
    return false;
  }
  const resolvedLang = resolveProofreadingLanguage(
    textBeforeTypedSeparator,
    options.language,
    options.uiLanguage || 'en'
  );
  if (resolvedLang !== 'en') {
    return false;
  }
  return /(?:^|[\s\u00A0"“(\[])i$/.test(textBeforeTypedSeparator);
}

function buildQuoteRanges(text: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  const regex = /"[^"\n]*"|“[^”\n]*”/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    ranges.push([m.index, m.index + m[0].length]);
  }
  return ranges;
}

function isInsideRanges(pos: number, ranges: Array<[number, number]>): boolean {
  for (const [start, end] of ranges) {
    if (pos >= start && pos < end) return true;
  }
  return false;
}

export interface ProofreadOptions {
  language?: ProofreadLanguagePref;
  uiLanguage?: ResolvedProofLanguage;
  ignoredWords?: string[];
  protectedProperNouns?: string[];
  maxSuggestions?: number;
}

export function analyzeTextProofreading(
  text: string,
  options: ProofreadOptions = {}
): ProofreadSuggestion[] {
  if (!text || !text.trim()) return [];

  const resolvedLang = resolveProofreadingLanguage(
    text,
    options.language,
    options.uiLanguage || 'en'
  );
  const ignoredSet = new Set<string>(
    (options.ignoredWords || []).map((w) => w.trim().toLowerCase()).filter(Boolean)
  );
  const protectedSet = new Set<string>();
  for (const rawNoun of options.protectedProperNouns || []) {
    const clean = rawNoun.trim();
    if (!clean) continue;
    protectedSet.add(clean.toLowerCase());
    for (const part of clean.split(/[\s,/()-]+/)) {
      if (part.trim().length >= 2) {
        protectedSet.add(part.trim().toLowerCase());
      }
    }
  }

  const maxSuggestions = options.maxSuggestions ?? 60;
  const suggestions: ProofreadSuggestion[] = [];
  const occupiedRanges: Array<[number, number]> = [];
  const quoteRanges = buildQuoteRanges(text);

  const pushSuggestion = (item: Omit<ProofreadSuggestion, 'id'>) => {
    if (suggestions.length >= maxSuggestions) return;
    // Avoid overlapping edits at the exact same token span
    const overlaps = occupiedRanges.some(
      ([s, e]) => item.start < e && item.end > s
    );
    if (overlaps) return;
    occupiedRanges.push([item.start, item.end]);
    suggestions.push({
      ...item,
      id: `pf-${item.category}-${item.start}-${item.end}`,
    });
  };

  // 1. Word-level checks (typos, Indonesian di-/ke-, English i & a/an, repetitions)
  const wordRegex = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:[-'][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g;
  let match: RegExpExecArray | null;
  let prevWord: { text: string; lower: string; start: number; end: number } | null = null;

  while ((match = wordRegex.exec(text)) !== null) {
    const word = match[0];
    const start = match.index;
    const end = start + word.length;
    const lower = word.toLowerCase();

    // Check URL/email attachment (e.g. ".com" or "@domain")
    const charBefore = start > 0 ? text[start - 1] : '';
    const charAfter = end < text.length ? text[end] : '';
    const isUrlOrEmailPart = charBefore === '@' || charAfter === '@' || (charBefore === '/' && text[start - 2] === '/');

    if (!isUrlOrEmailPart) {
      // Check repeated consecutive word separated ONLY by whitespace (not punctuation or hyphens like kata-kata)
      if (prevWord) {
        const gap = text.slice(prevWord.end, start);
        if (
          /^[ \t]+$/.test(gap) &&
          prevWord.lower === lower &&
          word.length >= 2 &&
          !ignoredSet.has(lower) &&
          !protectedSet.has(lower)
        ) {
          pushSuggestion({
            category: 'repetition',
            language: resolvedLang,
            start: prevWord.start,
            end,
            original: text.slice(prevWord.start, end),
            suggestion: prevWord.text,
            canApply: true,
            reasonEn: `Repeated word "${prevWord.text}"`,
            reasonId: `Kata berulang "${prevWord.text}"`,
          });
        }
      }

      const isProtected = ignoredSet.has(lower) || protectedSet.has(lower);
      const isCapitalizedProperNoun =
        word.length > 1 &&
        word[0] === word[0].toUpperCase() &&
        word[0] !== word[0].toLowerCase() &&
        word.slice(1) === word.slice(1).toLowerCase() &&
        start > 0 &&
        !/[.!?]\s+$/.test(text.slice(Math.max(0, start - 6), start));

      if (!isProtected && !word.includes('-')) {
        if (resolvedLang === 'id') {
          const entry = ID_TYPO_DICTIONARY[lower];
          if (entry && !isCapitalizedProperNoun) {
            pushSuggestion({
              category: 'spelling',
              language: 'id',
              start,
              end,
              original: word,
              suggestion: matchOriginalCase(word, entry.fix),
              canApply: true,
              reasonId: entry.noteId,
              reasonEn: entry.noteEn,
            });
          } else if (word === lower) {
            const eydCap = ID_EYD_PROPER_CAPS[lower];
            if (eydCap) {
              pushSuggestion({
                category: 'grammar',
                language: 'id',
                start,
                end,
                original: word,
                suggestion: eydCap.fix,
                canApply: true,
                reasonId: eydCap.noteId,
                reasonEn: eydCap.noteEn,
              });
            } else if (
              lower === 'minggu' &&
              prevWord &&
              prevWord.lower === 'hari'
            ) {
              pushSuggestion({
                category: 'grammar',
                language: 'id',
                start,
                end,
                original: word,
                suggestion: 'Minggu',
                canApply: true,
                reasonId: 'Menurut EYD V, nama hari diawali huruf kapital: "hari Minggu".',
                reasonEn: 'Day name "Minggu" should be capitalized after "hari".',
              });
            }
          }
        } else {
          // English standalone lowercase "i" and contractions
          if (word === 'i') {
            pushSuggestion({
              category: 'grammar',
              language: 'en',
              start,
              end,
              original: word,
              suggestion: 'I',
              canApply: true,
              reasonEn: 'Pronoun "I" should be capitalized in English.',
              reasonId: 'Kata ganti "I" dalam bahasa Inggris ditulis huruf kapital.',
            });
          } else if (/^i'(m|ve|ll|d)$/.test(lower) && word[0] === 'i') {
            pushSuggestion({
              category: 'grammar',
              language: 'en',
              start,
              end,
              original: word,
              suggestion: `I${word.slice(1)}`,
              canApply: true,
              reasonEn: 'Capitalize pronoun "I" in contraction.',
              reasonId: 'Gunakan huruf kapital pada "I".',
            });
          } else if (EN_TYPO_DICTIONARY[lower] && !isCapitalizedProperNoun) {
            const fix = EN_TYPO_DICTIONARY[lower];
            pushSuggestion({
              category: 'spelling',
              language: 'en',
              start,
              end,
              original: word,
              suggestion: matchOriginalCase(word, fix),
              canApply: true,
              reasonEn: `Possible spelling typo; did you mean "${matchOriginalCase(word, fix)}"?`,
              reasonId: `Kemungkinan salah eja; apakah maksud Anda "${matchOriginalCase(word, fix)}"?`,
            });
          }
        }
      }
    }

    prevWord = { text: word, lower, start, end };
  }

  // 2. English indefinite article checks (high-confidence only)
  if (resolvedLang === 'en') {
    const articleRegex = /\b(a|an|A|An)\s+([A-Za-z][A-Za-z'-]{1,})/g;
    let am: RegExpExecArray | null;
    while ((am = articleRegex.exec(text)) !== null) {
      const article = am[1];
      const nextWord = am[2];
      const nextLower = nextWord.toLowerCase();
      if (ignoredSet.has(nextLower) || protectedSet.has(nextLower)) continue;
      // Skip all-caps acronyms (e.g. "an FBI", "a URL")
      if (nextWord === nextWord.toUpperCase() && nextWord.length >= 2) continue;

      const articleStart = am.index;
      const articleEnd = articleStart + article.length;
      const isVowelStart = /^[aeiou]/i.test(nextWord);
      const isConsonantVowelException = A_CONSONANT_SOUND_VOWEL_EXCEPTIONS.some((prefix) =>
        nextLower.startsWith(prefix)
      );
      const isSilentH = AN_SILENT_H_EXCEPTIONS.has(nextLower);

      if (article.toLowerCase() === 'a' && isVowelStart && !isConsonantVowelException) {
        pushSuggestion({
          category: 'grammar',
          language: 'en',
          start: articleStart,
          end: articleEnd,
          original: article,
          suggestion: article === 'A' ? 'An' : 'an',
          canApply: true,
          reasonEn: `Use "${article === 'A' ? 'An' : 'an'}" before "${nextWord}".`,
          reasonId: `Gunakan "${article === 'A' ? 'An' : 'an'}" sebelum "${nextWord}".`,
        });
      } else if (article.toLowerCase() === 'an' && !isVowelStart && !isSilentH) {
        pushSuggestion({
          category: 'grammar',
          language: 'en',
          start: articleStart,
          end: articleEnd,
          original: article,
          suggestion: article === 'An' ? 'A' : 'a',
          canApply: true,
          reasonEn: `Use "${article === 'An' ? 'A' : 'a'}" before consonant-sound "${nextWord}".`,
          reasonId: `Gunakan "${article === 'An' ? 'A' : 'a'}" sebelum "${nextWord}".`,
        });
      }
    }
  }

  // 3. Sentence, paragraph, & direct-quotation capitalization checks (EYD V & English)
  const capRegex =
    /(^|\n[ \t]*\n|[.!?]["”'’)\]]*[\s\u00A0]+|[,:][ \t]+(?=["“'‘]))["“'‘(\[]*([a-zà-öø-ÿ])/g;
  let cm: RegExpExecArray | null;
  while ((cm = capRegex.exec(text)) !== null) {
    const lowerLetter = cm[2];
    const letterIndex = cm.index + cm[0].length - lowerLetter.length;
    const textUpToLetter = text.slice(0, letterIndex);
    if (
      !shouldAutoCapitalizeBeforeCaret(textUpToLetter, {
        language: resolvedLang,
        uiLanguage: resolvedLang,
      })
    ) {
      continue;
    }
    // Extract full token to make sure it isn't in ignored words / URL
    const tokenAfter = text.slice(letterIndex).match(/^[A-Za-zÀ-ÖØ-öø-ÿ.]+/);
    if (tokenAfter && (ignoredSet.has(tokenAfter[0].toLowerCase()) || tokenAfter[0].includes('.'))) {
      continue;
    }
    pushSuggestion({
      category: 'grammar',
      language: resolvedLang,
      start: letterIndex,
      end: letterIndex + lowerLetter.length,
      original: lowerLetter,
      suggestion: lowerLetter.toLocaleUpperCase(),
      canApply: true,
      reasonEn: 'Sentence, paragraph, or direct quotation should start with a capital letter.',
      reasonId: 'Awal kalimat, paragraf, atau petikan langsung sebaiknya diawali huruf kapital.',
    });
  }

  // 4. Double spaces & space before punctuation
  const doubleSpaceRegex = /([^\s\n])[ \t]{2,}([^\s\n])/g;
  let dsm: RegExpExecArray | null;
  while ((dsm = doubleSpaceRegex.exec(text)) !== null) {
    const gapStart = dsm.index + 1;
    const gapEnd = dsm.index + dsm[0].length - 1;
    pushSuggestion({
      category: 'punctuation',
      language: resolvedLang,
      start: gapStart,
      end: gapEnd,
      original: text.slice(gapStart, gapEnd),
      suggestion: ' ',
      canApply: true,
      reasonEn: 'Extra spacing between words.',
      reasonId: 'Terdapat spasi ganda di antara kata.',
    });
  }

  const spaceBeforePunctRegex = /(\S)[ \t]+([,.;!?])(?=\s|$)/g;
  let spm: RegExpExecArray | null;
  while ((spm = spaceBeforePunctRegex.exec(text)) !== null) {
    const start = spm.index + 1;
    const end = spm.index + spm[0].length;
    const punct = spm[2];
    if (punct === '.' && text.slice(end - 1, end + 2) === '...') continue;
    pushSuggestion({
      category: 'punctuation',
      language: resolvedLang,
      start,
      end,
      original: text.slice(start, end),
      suggestion: punct,
      canApply: true,
      reasonEn: `Remove extra space before "${punct}".`,
      reasonId: `Hapus spasi berlebih sebelum tanda "${punct}".`,
    });
  }

  // 5. Unpaired straight quotes / parentheses per paragraph (non-destructive review note)
  const paragraphs = text.split('\n');
  let offset = 0;
  for (const para of paragraphs) {
    const doubleQuotes = (para.match(/"/g) || []).length;
    if (doubleQuotes % 2 !== 0 && !isInsideRanges(offset, quoteRanges)) {
      const qIdx = para.lastIndexOf('"');
      if (qIdx >= 0) {
        pushSuggestion({
          category: 'punctuation',
          language: resolvedLang,
          start: offset + qIdx,
          end: offset + qIdx + 1,
          original: '"',
          suggestion: '"',
          canApply: false,
          reasonEn: 'Unpaired quotation mark (") detected in this paragraph.',
          reasonId: 'Tanda kutip (") belum berpasangan pada paragraf ini.',
        });
      }
    }
    offset += para.length + 1;
  }

  return suggestions.sort((a, b) => a.start - b.start);
}
