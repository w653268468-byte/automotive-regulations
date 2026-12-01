@echo off
chcp 65001>nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0法规检索桌面版.ps1"

