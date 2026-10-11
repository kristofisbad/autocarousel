# Saves a PNG of the After Effects main window for tools/render-presets.mjs.
# A minimized window is restored without activating it (PrintWindow of a
# minimized window captures only its frame); its size and focus are kept.
param([Parameter(Mandatory = $true)][string]$Out)
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class AcShot {
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[void][AcShot]::SetProcessDPIAware()
$ae = Get-Process AfterFX -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $ae) { [Console]::Error.WriteLine("After Effects has no main window."); exit 1 }
$h = $ae.MainWindowHandle
if ([AcShot]::IsIconic($h)) { [void][AcShot]::ShowWindow($h, 4); Start-Sleep -Milliseconds 2500 } else { Start-Sleep -Milliseconds 800 }
$r = New-Object AcShot+RECT
[void][AcShot]::GetWindowRect($h, [ref]$r)
$w = $r.Right - $r.Left; $ht = $r.Bottom - $r.Top
if ($w -lt 400 -or $ht -lt 300) { [Console]::Error.WriteLine("After Effects window is too small: $w x $ht"); exit 1 }
$bmp = New-Object System.Drawing.Bitmap $w, $ht
$g = [System.Drawing.Graphics]::FromImage($bmp)
$dc = $g.GetHdc()
[void][AcShot]::PrintWindow($h, $dc, 2)
$g.ReleaseHdc($dc); $g.Dispose()
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
Write-Output $Out
