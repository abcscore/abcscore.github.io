@echo off
setlocal
title ABCScore Setup bauen

REM === Node.js und Rust zur PATH hinzufuegen, falls noetig ===
where node >nul 2>&1
if errorlevel 1 (
    set "PATH=C:\Program Files\nodejs;%PATH%"
)
where cargo >nul 2>&1
if errorlevel 1 (
    set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
)

REM === In den website-Ordner wechseln (liegt unter diesem Repo-Root) ===
cd /d "%~dp0website"

echo.
echo ============================================
echo   ABCScore - Setup fuer Windows bauen
echo ============================================
echo.

REM === Rust wird fuer die Programmhuelle (Tauri) gebraucht ===
where cargo >nul 2>&1
if errorlevel 1 (
    echo FEHLER: Rust fehlt. Einmalig installieren mit:
    echo   winget install Rustlang.Rustup
    pause
    exit /b 1
)

REM === Falls node_modules fehlt, installieren ===
if not exist "node_modules" (
    echo node_modules fehlt - installiere Dependencies ...
    call npm install --no-audit --no-fund
    if errorlevel 1 (
        echo FEHLER: npm install fehlgeschlagen
        pause
        exit /b 1
    )
    echo.
)

REM === Die Seite darf im Programm nicht unter einem Unterpfad liegen ===
set "NEXT_PUBLIC_BASE_PATH="

REM === Webseite exportieren, Programm uebersetzen, Setup packen ===
REM === (der erste Lauf dauert einige Minuten, spaetere sind schneller) ===
echo Baue Programm und Setup ...
call npm run desktop:build
if errorlevel 1 (
    echo.
    echo FEHLER: Build fehlgeschlagen
    pause
    exit /b 1
)

set "TARGET=%CD%\src-tauri\target\release"

echo.
echo ============================================
echo   Fertig.
echo.
echo   Setup:    %TARGET%\bundle\nsis
echo   Programm: %TARGET%\abcscore.exe
echo ============================================
echo.

REM === Ordner mit dem Setup zeigen, ausser bei Parameter "still" ===
if /i not "%~1"=="still" start "" "%TARGET%\bundle\nsis"

endlocal
