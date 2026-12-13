export interface SubtitleCue {
  id: number;
  start: number;
  end: number;
  text: string;
  highlight?: string;
}

export interface SceneDefinition {
  id: number;
  shortLabel: string;
  title: string;
  start: number;
  end: number;
  previewTime: number;
}

export const TOTAL_DURATION = 37.5;
export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;
export const TARGET_FPS = 60;

export const SCENES: SceneDefinition[] = [
  {
    id: 1,
    shortLabel: 'S1 Hook',
    title: 'Hook Kontras',
    start: 0.0,
    end: 3.5,
    previewTime: 2.35,
  },
  {
    id: 2,
    shortLabel: 'S2 Grafik',
    title: 'Grafik Kenaikan Como',
    start: 3.5,
    end: 11.0,
    previewTime: 9.75,
  },
  {
    id: 3,
    shortLabel: 'S3 Skor',
    title: '3 Kartu Skor',
    start: 11.0,
    end: 18.0,
    previewTime: 15.85,
  },
  {
    id: 4,
    shortLabel: 'S4 Tabel',
    title: 'Papan Klasemen UCL',
    start: 18.0,
    end: 29.8,
    previewTime: 21.85,
  },
  {
    id: 5,
    shortLabel: 'S5 CTA',
    title: 'Penutup & CTA',
    start: 29.8,
    end: 37.5,
    previewTime: 36.1,
  },
];

export const DEFAULT_SUBTITLES: SubtitleCue[] = [
  { id: 1, start: 0.1, end: 1.69, text: '7 TAHUN LALU DI KASTA 4 ITALIA', highlight: 'KASTA 4' },
  { id: 2, start: 1.7, end: 3.3, text: 'SEKARANG #3 LIGA CHAMPIONS!', highlight: '#3 LIGA CHAMPIONS!' },
  { id: 3, start: 3.51, end: 4.03, text: 'GILA!', highlight: 'GILA!' },
  { id: 4, start: 4.28, end: 5.41, text: 'COMO 1907', highlight: 'COMO 1907' },
  { id: 5, start: 5.42, end: 6.45, text: 'KLUB MILIK BOS DJARUM INI', highlight: 'BOS DJARUM' },
  { id: 6, start: 6.46, end: 8.06, text: 'BIKIN SATU EROPA MELONGO!', highlight: 'EROPA MELONGO!' },
  { id: 7, start: 8.27, end: 9.25, text: 'STATUSNYA TIM DEBUTAN,' },
  { id: 8, start: 9.26, end: 10.54, text: 'TAPI MAINNYA TANPA AMPUN!', highlight: 'TANPA AMPUN!' },
  { id: 9, start: 11.3, end: 12.68, text: 'LENS DIBANTAI 9-1!', highlight: '9-1!' },
  { id: 10, start: 12.94, end: 14.76, text: 'MANCHESTER UNITED DIHAJAR 4-1!', highlight: '4-1!' },
  { id: 11, start: 15.02, end: 17.24, text: 'AEK ATHENS DISIKAT 1-0!', highlight: '1-0!' },
  { id: 12, start: 18.01, end: 19.48, text: 'HASILNYA? 12 POIN!', highlight: '12 POIN!' },
  { id: 13, start: 19.49, end: 20.77, text: 'SELISIH GOL +14!', highlight: '+14!' },
  { id: 14, start: 21.01, end: 22.2, text: 'COMO DUDUK DI PERINGKAT 3!', highlight: 'PERINGKAT 3!' },
  { id: 15, start: 22.21, end: 24.15, text: 'DI BAWAH REAL MADRID & PSG', highlight: 'REAL MADRID & PSG' },
  { id: 16, start: 24.92, end: 27.75, text: 'BARCA, LIVERPOOL, MAN CITY...' },
  { id: 17, start: 27.97, end: 29.11, text: 'SEMUA DI BAWAH MEREKA!', highlight: 'DI BAWAH MEREKA!' },
  { id: 18, start: 29.87, end: 31.17, text: 'RACIKAN CESC FÀBREGAS INI', highlight: 'CESC FÀBREGAS' },
  { id: 19, start: 31.18, end: 32.35, text: 'BUKAN KALENG-KALENG!', highlight: 'BUKAN KALENG-KALENG!' },
  { id: 20, start: 32.6, end: 33.95, text: 'BAKALAN LOLOS MULUS...', highlight: 'LOLOS MULUS' },
  { id: 21, start: 33.96, end: 35.06, text: 'ATAU JUARA SEKALIAN?', highlight: 'JUARA SEKALIAN?' },
  { id: 22, start: 35.82, end: 36.9, text: 'TULIS DI KOMENTAR!', highlight: 'KOMENTAR!' },
];
