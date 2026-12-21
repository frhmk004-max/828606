@echo off
chcp 65001 >nul
title Ma Boutique - Cloner le catalogue PC vers le Cloud
cd /d "%~dp0"
echo =========================================================
echo   Clonage de C:\MaBoutique\Donnees\boutique.json vers Cloud
echo =========================================================
set /p CLOUD_URL=Collez l'URL publique de votre serveur cloud : 
set /p ADMIN_SYNC_KEY=Entrez votre ADMIN_SYNC_KEY (laissez vide si non defini) : 
echo.
node push-catalog.js "%CLOUD_URL%" "%ADMIN_SYNC_KEY%"
echo.
pause
