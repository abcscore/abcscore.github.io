@echo off
setlocal
title ABCScore pruefen

REM === Prueft dasselbe wie die CI auf GitHub: am besten vor jedem Push ===

REM === Node.js zur PATH hinzufuegen, falls noetig ===
where node >nul 2>&1
if errorlevel 1 (
    set "PATH=C:\Program Files\nodejs;%PATH%"
)

REM === In den website-Ordner wechseln (liegt unter diesem Repo-Root) ===
cd /d "%~dp0website"

REM === Alle Schritte laufen, auch wenn einer fehlschlaegt ===
set "FAILED="

call :step "Lint" npm run lint
call :step "Formatierung" npm run format:check
call :step "Typen" npm run typecheck
REM === Mit derselben Version von Node.js wie die CI ===
call :step "Tests" npx -y node@24 node_modules/vitest/vitest.mjs run
call :step "Sicherheitsluecken" npm run audit
call :step "Build" npm run build
REM === Laedt beim ersten Mal die Browser herunter (einige hundert MB) ===
call :step "Browser-Download" npx playwright install chromium firefox webkit
call :step "Browser-Tests" npm run test:browser

echo.
echo ============================================
if defined FAILED (
    echo   FEHLER bei:%FAILED%
) else (
    echo   Alles in Ordnung.
)
echo ============================================
echo.

REM === Offen lassen, ausser bei Parameter "still" ===
if /i not "%~1"=="still" pause
if defined FAILED exit /b 1
exit /b 0

:step
echo.
echo === %~1 ===
call %2 %3 %4 %5 %6 %7
if errorlevel 1 set "FAILED=%FAILED% %~1"
exit /b 0
