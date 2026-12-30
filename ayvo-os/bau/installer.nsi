; Installer für Ayvo OS. Richtet nur für den angemeldeten Benutzer ein, braucht keine Administrator-Rechte.
Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "Ayvo OS"
OutFile "${AUS}"
InstallDir "$LOCALAPPDATA\Programs\Ayvo OS"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
ManifestDPIAware true
VIProductVersion "${V}.0"
VIAddVersionKey /LANG=1031 "ProductName" "Ayvo OS"
VIAddVersionKey /LANG=1031 "FileDescription" "Ayvo OS Installer"
VIAddVersionKey /LANG=1031 "CompanyName" "Ayvo Team"
VIAddVersionKey /LANG=1031 "FileVersion" "${V}"
VIAddVersionKey /LANG=1031 "ProductVersion" "${V}"
VIAddVersionKey /LANG=1031 "LegalCopyright" "Ayvo Team"
!define MUI_ICON "${ICO}"
!define MUI_UNICON "${ICO}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Ayvo OS.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Ayvo OS starten"
!define MUI_WELCOMEPAGE_TITLE "Ayvo OS ${V}"
!define MUI_WELCOMEPAGE_TEXT "Gleich ist dein Zuhause auf diesem Computer.$\r$\n$\r$\nKlick auf Installieren. Das dauert etwa eine Minute."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"
!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\AyvoOS"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Ayvo OS braucht ein 64-Bit-Windows ab Version 10."
    Abort
  ${EndIf}
FunctionEnd
Section
  nsExec::Exec 'taskkill /F /IM "Ayvo OS.exe"'
  Pop $0
  Sleep 600
  RMDir /r "$INSTDIR\resources"
  SetOutPath "$INSTDIR"
  File /r "${QUELLE}/*"
  WriteUninstaller "$INSTDIR\Deinstallieren.exe"
  CreateShortCut "$DESKTOP\Ayvo OS.lnk" "$INSTDIR\Ayvo OS.exe"
  CreateShortCut "$SMPROGRAMS\Ayvo OS.lnk" "$INSTDIR\Ayvo OS.exe"
  WriteRegStr HKCU "${REG}" "DisplayName" "Ayvo OS"
  WriteRegStr HKCU "${REG}" "DisplayVersion" "${V}"
  WriteRegStr HKCU "${REG}" "Publisher" "Ayvo Team"
  WriteRegStr HKCU "${REG}" "DisplayIcon" "$INSTDIR\Ayvo OS.exe"
  WriteRegStr HKCU "${REG}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  WriteRegDWORD HKCU "${REG}" "NoModify" 1
  WriteRegDWORD HKCU "${REG}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM "Ayvo OS.exe"'
  Pop $0
  Sleep 600
  ; Nur löschen, wenn hier wirklich Ayvo OS liegt
  IfFileExists "$INSTDIR\Ayvo OS.exe" 0 fertig
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.*"
  RMDir "$INSTDIR"
  fertig:
  Delete "$DESKTOP\Ayvo OS.lnk"
  Delete "$SMPROGRAMS\Ayvo OS.lnk"
  DeleteRegKey HKCU "${REG}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "eu.ayvo-home.os"
SectionEnd
