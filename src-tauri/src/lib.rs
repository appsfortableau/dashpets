use std::{thread, time::Duration};
use serde::Serialize;
use tauri::{Emitter, Manager};

#[derive(Clone, Serialize)]
struct Cursor {
    x: f64,
    y: f64,
}

// The window ignores the mouse while it is click-through, so the page can't see the cursor.
// Poll the global cursor position and hand it over in window-local logical pixels.
fn spawn_cursor_poll(app: tauri::AppHandle) {
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(16));
        let Some(window) = app.get_webview_window("main") else { continue };
        let (Ok(cursor), Ok(origin), Ok(scale)) =
            (app.cursor_position(), window.outer_position(), window.scale_factor())
        else {
            continue;
        };
        let _ = app.emit(
            "cursor",
            Cursor { x: (cursor.x - origin.x as f64) / scale, y: (cursor.y - origin.y as f64) / scale },
        );
    });
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.exit(0);
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![quit])
        .setup(|app| {
            // Menu bar app: no Dock icon. Quit lives in the pet/tray menu.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let window = app.get_webview_window("main").expect("main window");
            // Cover the usable area of the primary monitor (below the menu bar, above the Dock/taskbar)
            // and start click-through; the page opts in over a pet.
            if let Ok(Some(monitor)) = window.primary_monitor() {
                let area = monitor.work_area();
                let _ = window.set_position(area.position);
                let _ = window.set_size(area.size);
            }
            let _ = window.set_ignore_cursor_events(true);
            spawn_cursor_poll(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running DashPets desktop");
}
