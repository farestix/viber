// Point d'entrée bibliothèque requis par Tauri (Android/iOS).

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .run(tauri::generate_context!())
        .expect("erreur au lancement de PRECISION INDUSTRY");
}
