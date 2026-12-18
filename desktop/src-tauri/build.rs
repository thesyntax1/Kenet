fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&["panel"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Kenet uygulama yapılandırması derlenemedi");
}
