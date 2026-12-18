// Public names, not paths supplied by a client. The catalog also drives the UI.
export const tools = [
  { id: 'boyut', name: 'kenet_arayuz_boyutu', title: 'Arayüz boyutu',
    description: 'Kenet Faz 0 arayüz dosyalarının boyutlarını ve dosya başına gzip tahminini ölçer.' },
  { id: 'modul', name: 'kenet_modul_haritasi', title: 'Modül haritası',
    description: 'Tarayıcı modüllerini çalıştırmadan statik bağlantılarını listeler.' },
  { id: 'kilit', name: 'kenet_kilit_kontrolu', title: 'Bağımlılık kilidi',
    description: 'Kök proje paketlerini ve npm kilit kaydını indirme yapmadan karşılaştırır.' }
];
export const entries = ['link.js', 'once.js'];
export const scripts = [...entries, 'choices.js', 'session.js', 'app.js', 'samples.js', 'transport.js'];
export const fonts = ['manrope', 'space-grotesk', 'plex'].flatMap(family =>
  ['latin', 'latin-ext'].map(part => `fonts/${family}-${part}.woff2`));
export const groups = [
  { title: 'Yazı tipleri', files: fonts },
  { title: 'JavaScript', files: scripts },
  { title: 'Stil dosyası', files: ['style.css'] },
  { title: 'HTML ve SVG', files: ['index.html', 'mark.svg'] }
];
export const assets = groups.flatMap(group => group.files);
export const packages = ['@modelcontextprotocol/client', '@modelcontextprotocol/server', 'zod'];
export const inputs = [...assets.map(file => 'site/' + file), 'package.json', 'package-lock.json'];
export const fileLimit = 512 * 1024;
export const versionPattern = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
export const findTool = id => tools.find(tool => tool.id === id);
