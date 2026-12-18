#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;

use bridge::Bridge;
use std::sync::Arc;
use tauri::{Manager, State, WebviewWindowBuilder, WindowEvent};

struct Desktop(Option<Arc<Bridge>>);

#[tauri::command]
async fn panel(state: State<'_, Desktop>, message: String) -> Result<String, &'static str> {
    let core = state.inner().0.clone().ok_or("offline")?;
    tauri::async_runtime::spawn_blocking(move || core.request(&message))
        .await
        .map_err(|_| "offline")?
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let runtime = app.path().resource_dir()?.join("runtime");
            let data = app.path().app_local_data_dir()?.join("catalog");
            // Even if the runtime was removed, open the UI to show the local error.
            app.manage(Desktop(Bridge::start(&runtime, &data).ok().map(Arc::new)));
            WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?
                .on_navigation(|url| {
                    matches!(
                        url.as_str(),
                        "https://tauri.localhost/" | "tauri://localhost/"
                    )
                })
                .on_document_title_changed(|window, title| {
                    if matches!(
                        title.as_str(),
                        "Kenet · Araç merkezi" | "Kenet · İzin açık" | "Kenet · Bağlantı kesildi"
                    ) {
                        let _ = window.set_title(&title);
                    }
                })
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![panel])
        .on_window_event(|window, event| {
            if matches!(event, WindowEvent::Destroyed) {
                if let Some(core) = &window.state::<Desktop>().inner().0 {
                    core.stop();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("Kenet penceresi açılamadı");
}
