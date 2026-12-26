//! Desktop shell of ABCScore - shows the exported web program in a window
//! and writes files where the web view is not allowed to.

use std::fs;
use std::path::Path;

use serde::Deserialize;
use tauri_plugin_dialog::DialogExt;

/// One file to write: its name and its content.
#[derive(Deserialize)]
struct NewFile {
    name: String,
    data: Vec<u8>,
}

/// Asks for a folder and writes the files into it.
///
/// The web view cannot do this itself: it refuses the folders people save
/// to (downloads, documents, desktop) and blocks several downloads in a row.
///
/// Returns the folder, or nothing if the user cancelled the dialog.
#[tauri::command]
async fn save_files(app: tauri::AppHandle, files: Vec<NewFile>) -> Result<Option<String>, String> {
    let Some(picked) = app.dialog().file().blocking_pick_folder() else {
        return Ok(None);
    };
    let folder = picked.into_path().map_err(|error| error.to_string())?;
    write_files(&folder, files)?;
    Ok(Some(folder.display().to_string()))
}

/// The program of the computer that opens a web page in its browser.
#[cfg(target_os = "windows")]
const OPENER: &str = "explorer";
#[cfg(target_os = "macos")]
const OPENER: &str = "open";
#[cfg(not(any(target_os = "windows", target_os = "macos")))]
const OPENER: &str = "xdg-open";

/// Opens a web page in the browser of the computer.
///
/// Only `https://` addresses are passed on, so nothing else can be started.
#[tauri::command]
fn open_link(url: String) -> Result<(), String> {
    if !is_web_page(&url) {
        return Err(format!("Keine Webseite: {url}"));
    }
    std::process::Command::new(OPENER)
        .arg(&url)
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

/// Whether a text is the address of a web page and nothing more.
fn is_web_page(url: &str) -> bool {
    url.starts_with("https://") && !url.chars().any(|sign| sign.is_whitespace() || sign == '"')
}

/// Writes files into a folder.
///
/// Only the last part of a name counts: nothing lands outside the folder.
fn write_files(folder: &Path, files: Vec<NewFile>) -> Result<(), String> {
    for file in files {
        let name = Path::new(&file.name)
            .file_name()
            .ok_or_else(|| format!("Kein Dateiname: {}", file.name))?;
        fs::write(folder.join(name), file.data).map_err(|error| error.to_string())?;
    }
    Ok(())
}

/// Starts the program and blocks until the last window is closed.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_files, open_link])
        .run(tauri::generate_context!())
        .expect("ABCScore konnte nicht gestartet werden");
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A fresh folder below the temporary folder of the computer.
    fn fresh_folder(name: &str) -> std::path::PathBuf {
        let folder = std::env::temp_dir().join(format!("abcscore-{name}-{}", std::process::id()));
        fs::create_dir_all(&folder).expect("folder");
        folder
    }

    #[test]
    fn writes_every_file_into_the_folder() {
        let folder = fresh_folder("write").join("inner");
        fs::create_dir_all(&folder).expect("folder");
        let files = vec![
            NewFile { name: "lied - Partitur.pdf".into(), data: vec![1, 2, 3] },
            NewFile { name: "..\\lied - Bass.pdf".into(), data: vec![4] },
        ];
        write_files(&folder, files).expect("written");
        assert_eq!(fs::read(folder.join("lied - Partitur.pdf")).expect("read"), vec![1, 2, 3]);
        // The way out of the folder is cut off the name.
        assert_eq!(fs::read(folder.join("lied - Bass.pdf")).expect("read"), vec![4]);
        assert!(!folder.parent().expect("parent").join("lied - Bass.pdf").exists());
    }

    #[test]
    fn opens_web_pages_only() {
        assert!(is_web_page("https://github.com/abcscore/abcscore.github.io/issues"));
        assert!(!is_web_page("C:\\Windows\\System32\\calc.exe"));
        assert!(!is_web_page("file:///C:/x.exe"));
        assert!(!is_web_page("https://example.org/ \"x\""));
    }

    #[test]
    fn refuses_a_name_without_a_file() {
        let folder = fresh_folder("refuse");
        let files = vec![NewFile { name: "..".into(), data: vec![] }];
        assert!(write_files(&folder, files).is_err());
    }
}
