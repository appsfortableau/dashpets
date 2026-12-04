use std::{sync::Mutex, thread, time::Duration};
use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::{Emitter, LogicalPosition, LogicalSize, Manager};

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

// ---------------------------------------------------------------- notch

// Where the MacBook notch is, in points. The "notch" window is laid out around it:
// `side` points of room either side, and `hang` points below the menu bar for things that dangle.
#[derive(Clone, Serialize)]
struct NotchInfo {
    side: f64,
    width: f64,
    height: f64,
    hang: f64,
}

struct NotchState(Mutex<Option<NotchInfo>>);

const NOTCH_SIDE: f64 = 150.0;
const NOTCH_HANG: f64 = 70.0;

// Returns (x of the notch's left edge, width, height) of the primary screen, None without a notch.
#[cfg(target_os = "macos")]
fn detect_notch() -> Option<(f64, f64, f64)> {
    use objc2_app_kit::NSScreen;
    use objc2_foundation::MainThreadMarker;

    let mtm = MainThreadMarker::new()?;
    let screen = NSScreen::screens(mtm).firstObject()?;
    let height = screen.safeAreaInsets().top;
    if height <= 0.0 {
        return None;
    }
    let left = screen.auxiliaryTopLeftArea();
    let right = screen.auxiliaryTopRightArea();
    let x = left.origin.x + left.size.width - screen.frame().origin.x;
    let width = right.origin.x - (left.origin.x + left.size.width);
    (width > 0.0).then_some((x, width, height))
}

#[cfg(not(target_os = "macos"))]
fn detect_notch() -> Option<(f64, f64, f64)> {
    None
}

// Borderless windows can sit over the menu bar once their level is above it.
#[cfg(target_os = "macos")]
fn raise_above_menu_bar(window: &tauri::WebviewWindow) {
    use objc2_app_kit::NSWindow;
    if let Ok(ptr) = window.ns_window() {
        let ns_window = unsafe { &*(ptr as *const NSWindow) };
        ns_window.setLevel(25); // NSStatusWindowLevel
    }
}

#[cfg(not(target_os = "macos"))]
fn raise_above_menu_bar(_window: &tauri::WebviewWindow) {}

fn place_notch_window(app: &tauri::App) -> Option<NotchInfo> {
    let (x, width, height) = detect_notch()?;
    let window = app.get_webview_window("notch")?;
    let _ = window.set_size(LogicalSize::new(width + 2.0 * NOTCH_SIDE, height + NOTCH_HANG));
    let _ = window.set_position(LogicalPosition::new(x - NOTCH_SIDE, 0.0));
    let _ = window.set_ignore_cursor_events(true);
    raise_above_menu_bar(&window);
    Some(NotchInfo { side: NOTCH_SIDE, width, height, hang: NOTCH_HANG })
}

#[tauri::command]
fn notch_info(state: tauri::State<NotchState>) -> Option<NotchInfo> {
    state.0.lock().ok()?.clone()
}

// ---------------------------------------------------------------- AI chat

#[derive(Deserialize, Serialize, Clone)]
struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChatRequest {
    provider: String,
    base_url: String,
    api_key: String,
    model: String,
    system: String,
    messages: Vec<ChatMessage>,
}

// The request is made here, not in the page, so there are no browser CORS limits and the key
// never sits in page code. Supports OpenAI-compatible endpoints and Anthropic.
#[tauri::command]
async fn ai_chat(req: ChatRequest) -> Result<String, String> {
    if req.api_key.trim().is_empty() {
        return Err("Add your API key in Settings first.".into());
    }
    let anthropic = req.provider == "anthropic";
    let base = match req.base_url.trim() {
        "" if anthropic => "https://api.anthropic.com",
        "" => "https://api.openai.com/v1",
        custom => custom,
    }
    .trim_end_matches('/')
    .to_string();
    let model = match req.model.trim() {
        "" if anthropic => "claude-sonnet-5-5",
        "" => "gpt-4o-mini",
        custom => custom,
    }
    .to_string();

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;
    let request = if anthropic {
        client
            .post(format!("{base}/v1/messages"))
            .header("x-api-key", req.api_key.trim())
            .header("anthropic-version", "2023-06-01")
            .json(&json!({ "model": model, "max_tokens": 512, "system": req.system, "messages": req.messages }))
    } else {
        let mut messages = vec![json!({ "role": "system", "content": req.system })];
        messages.extend(req.messages.iter().map(|m| json!({ "role": m.role, "content": m.content })));
        client
            .post(format!("{base}/chat/completions"))
            .bearer_auth(req.api_key.trim())
            .json(&json!({ "model": model, "messages": messages }))
    };

    let response = request.send().await.map_err(|e| format!("Couldn't reach the AI service: {e}"))?;
    let status = response.status();
    let body: serde_json::Value = response.json().await.map_err(|e| format!("Unexpected answer from the AI service: {e}"))?;
    if !status.is_success() {
        let message = body["error"]["message"].as_str().unwrap_or("the request failed");
        return Err(format!("{status}: {message}"));
    }
    let text = if anthropic { body["content"][0]["text"].as_str() } else { body["choices"][0]["message"]["content"].as_str() };
    text.map(|t| t.trim().to_string()).filter(|t| !t.is_empty()).ok_or_else(|| "The AI answered with nothing.".into())
}

// The NAME of the app in front, nothing more; macOS needs no permission for this.
#[tauri::command]
fn frontmost_app() -> Option<String> {
    #[cfg(target_os = "macos")]
    {
        use objc2_app_kit::NSWorkspace;
        let app = NSWorkspace::sharedWorkspace().frontmostApplication()?;
        let name = app.localizedName()?.to_string();
        // Ignore ourselves: clicking a pet brings DashPets to the front.
        return if name.to_lowercase().contains("dashpets") { None } else { Some(name) };
    }
    #[cfg(not(target_os = "macos"))]
    None
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.exit(0);
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![quit, notch_info, ai_chat, frontmost_app])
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

            let notch = place_notch_window(app);
            app.manage(NotchState(Mutex::new(notch)));

            spawn_cursor_poll(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running DashPets desktop");
}
