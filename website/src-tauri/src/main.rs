//! Entry point of the desktop program.

// Keeps Windows from opening a console window next to the program.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    abcscore_lib::run()
}
