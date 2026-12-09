@echo off
title Dragon's Legacy - servidor (ADM)
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python nao encontrado. Instale o Python 3 em https://www.python.org/downloads/
  echo Ou abra o arquivo index.html direto no navegador para jogar sozinho.
  pause
  exit /b
)
start "" "http://localhost:3300/?adm=1"
python servidor.py 3300
pause
