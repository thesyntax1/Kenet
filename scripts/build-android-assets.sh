#!/usr/bin/env bash
# Kutucuk — Android / PWA görsel varlıkları.
# Girdi: resources/icon-master.png (mağaza ikonu), resources/logo-source.png (siyah zeminli logo)
# Çıktı: android/app/src/main/res ve public/ altındaki ikonlar.
set -euo pipefail
cd "$(dirname "$0")/.."
RES="android/app/src/main/res"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

LOGO="$TMP/logo.png"
# Siyah zemin yerine yumuşak radyal alfa: kutunun çevresi şeffaflaşır, siyah iç zemin koyu arka planla kaynaşır.
convert -size 1024x1024 xc:black -fill white -draw "circle 512,512 512,44" -blur 0x46 "$TMP/alpha.png"
convert resources/logo-source.png -alpha off "$TMP/alpha.png" -compose CopyOpacity -composite "$LOGO"
convert "$LOGO" -trim +repage "$TMP/logo-tight.png"

# --- Uygulama ikonu (legacy) ---
convert -size 1024x1024 radial-gradient:'#33220f'-'#08060c' "$TMP/bg.png"
convert "$TMP/bg.png" \( "$LOGO" -resize 1024x1024 \) -gravity center -composite "$TMP/icon-raw.png"
convert -size 1024x1024 xc:none -fill white -draw "roundrectangle 0,0 1023,1023 230,230" "$TMP/mask.png"
convert "$TMP/icon-raw.png" "$TMP/mask.png" -alpha off -compose CopyOpacity -composite \
  -fill none -stroke 'rgba(255,255,255,0.13)' -strokewidth 3 -draw "roundrectangle 2,2 1021,1021 228,228" \
  "$TMP/icon.png"

for pair in "mdpi 48" "hdpi 72" "xhdpi 96" "xxhdpi 144" "xxxhdpi 192"; do
  set -- $pair
  convert "$TMP/icon.png" -resize "${2}x${2}" -strip -depth 8 "$RES/mipmap-$1/ic_launcher.png"
  cp "$RES/mipmap-$1/ic_launcher.png" "$RES/mipmap-$1/ic_launcher_round.png"
done

# --- Adaptive foreground (şeffaf, güvenli alan içinde) ---
convert -background none "$TMP/logo-tight.png" -resize 700x700 -gravity center -extent 1080x1080 "$TMP/fg-108.png"
for pair in "mdpi 108" "hdpi 162" "xhdpi 216" "xxhdpi 324" "xxxhdpi 432"; do
  set -- $pair
  convert "$TMP/fg-108.png" -resize "${2}x${2}" -strip -depth 8 "$RES/mipmap-$1/ic_launcher_foreground.png"
done

# --- Splash (portre + yatay) ---
make_splash() {
  local w=$1 h=$2 out=$3
  local logo=$((w / 3))
  local titleY=$((h / 2 + logo / 2 + 40))
  local tagY=$((titleY + 62))
  local point=$((w / 42))
  convert -size "${w}x${h}" radial-gradient:'#2b1d0e'-'#08060c' \
    \( "$TMP/icon.png" -resize "${logo}x${logo}" \) -gravity center -geometry "+0-$((h / 10))" -composite \
    -font DejaVu-Sans-Bold -pointsize "$point" -kerning "$((point / 2))" -fill '#b7b0c2' -gravity north -annotate "+$((point / 4))+$titleY" 'KUTUCUK' \
    -font DejaVu-Serif -pointsize "$((point + 4))" -kerning 0 -fill '#8d8697' -gravity north -annotate "+0+$tagY" 'her gün küçük bir cesaret' \
    "$out"
}

make_splash 1440 2560 "$TMP/splash-port.png"
make_splash 2560 1440 "$TMP/splash-land.png"

rm -f "$RES"/drawable*/splash.png
convert "$TMP/splash-port.png" -resize 1080x1920 -strip -depth 8 -quality 90 "$RES/drawable/splash.jpg"
for pair in "mdpi 320x480" "hdpi 480x800" "xhdpi 720x1280" "xxhdpi 960x1600" "xxxhdpi 1280x1920"; do
  set -- $pair
  convert "$TMP/splash-port.png" -resize "$2" -strip -depth 8 -quality 90 "$RES/drawable-port-$1/splash.jpg"
done
for pair in "mdpi 480x320" "hdpi 800x480" "xhdpi 1280x720" "xxhdpi 1600x960" "xxxhdpi 1920x1280"; do
  set -- $pair
  convert "$TMP/splash-land.png" -resize "$2" -strip -depth 8 -quality 90 "$RES/drawable-land-$1/splash.jpg"
done

# --- Bildirim ikonu (beyaz silüet) ---
convert -size 96x96 xc:none -fill white \
  -draw "roundrectangle 22,38 74,82 7,7" \
  -draw "roundrectangle 17,29 79,45 6,6" \
  -stroke white -strokewidth 5 -fill none \
  -draw "ellipse 36,24 11,7 0,360" \
  -draw "ellipse 60,24 11,7 0,360" \
  -fill white -stroke none -draw "circle 48,24 48,28" \
  "$TMP/notif.png"
for pair in "mdpi 24" "hdpi 36" "xhdpi 48" "xxhdpi 72" "xxxhdpi 96"; do
  set -- $pair
  mkdir -p "$RES/drawable-$1"
  convert "$TMP/notif.png" -resize "${2}x${2}" "$RES/drawable-$1/ic_stat_kutucuk.png"
done

# --- PWA ikonları ---
convert "$TMP/icon.png" -strip -depth 8 -define png:compression-level=9 public/icon-1024.png
convert "$TMP/icon.png" -resize 512x512 -strip -depth 8 -define png:compression-level=9 public/icon-512.png
convert "$TMP/icon.png" -resize 192x192 -strip -depth 8 -define png:compression-level=9 public/icon-192.png
# maskable: güvenli daire için içeriği küçült
convert -size 512x512 xc:'#08060c' \( "$TMP/icon.png" -resize 360x360 \) -gravity center -composite -strip -depth 8 public/icon-maskable.png
# sosyal paylaşım görseli
convert -size 1200x630 radial-gradient:'#2b1d0e'-'#08060c' \
  \( "$TMP/icon.png" -resize 300x300 \) -gravity west -geometry +80+0 -composite \
  -font DejaVu-Sans-Bold -pointsize 54 -fill '#F5B942' -gravity northwest -annotate +420+210 'Kutucuk' \
  -font DejaVu-Serif -pointsize 34 -fill '#EDE7DC' -gravity northwest -annotate +420+300 'Her gün küçük bir kutu.' \
  -font DejaVu-Sans -pointsize 24 -fill '#a9a3b8' -gravity northwest -annotate +420+360 'Küçük cesaretler, nazik alışkanlıklar.' \
  -strip -depth 8 -define png:compression-level=9 public/og.png

echo "✔ Android + PWA ikonları hazır."
