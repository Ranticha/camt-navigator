@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "JAVA=java"
where java >nul 2>nul
if errorlevel 1 (
  for /d %%D in ("%USERPROFILE%\.jdks\openjdk*") do if exist "%%D\bin\java.exe" set "JAVA=%%D\bin\java.exe"
)
"%JAVA%" -version >nul 2>nul
if errorlevel 1 (
  echo Java was not found. Install JDK 17 or newer, or set JAVA to your java.exe path.
  pause
  exit /b 1
)
echo Starting Budget Request prototype ...
start "" cmd /c "timeout /t 4 >nul & start http://localhost:8080"
"%JAVA%" -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 src\BudgetServer.java 8080
pause
