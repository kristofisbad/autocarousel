# Saves a PNG of the After Effects main window for scripts/render-presets.mjs.
# A minimized window is restored without activating it (PrintWindow of a
# minimized window captures only its frame); its size and focus are kept.
# -CropColor "r,g,b" crops to the area of that exact color (the comp
# background), so frames come out the same whatever the window size or DPI.
param([Parameter(Mandatory = $true)][string]$Out, [string]$CropColor = "")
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
# Right after start-up AE's main window can be minimized or still tiny;
# restore it without activating and wait until it has a real size.
$h = [IntPtr]::Zero; $w = 0; $ht = 0
for ($try = 0; $try -lt 15; $try++) {
    $ae = Get-Process AfterFX -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($ae) {
        $h = $ae.MainWindowHandle
        if ([AcShot]::IsIconic($h)) { [void][AcShot]::ShowWindow($h, 4) }
        $r = New-Object AcShot+RECT
        [void][AcShot]::GetWindowRect($h, [ref]$r)
        $w = $r.Right - $r.Left; $ht = $r.Bottom - $r.Top
        if ($w -ge 400 -and $ht -ge 300) { break }
    }
    Start-Sleep -Milliseconds 1000
}
if ($w -lt 400 -or $ht -lt 300) { [Console]::Error.WriteLine("After Effects window is too small: $w x $ht"); exit 1 }
Start-Sleep -Milliseconds 1200
$bmp = New-Object System.Drawing.Bitmap $w, $ht
$g = [System.Drawing.Graphics]::FromImage($bmp)
$dc = $g.GetHdc()
[void][AcShot]::PrintWindow($h, $dc, 2)
$g.ReleaseHdc($dc); $g.Dispose()
if ($CropColor) {
    $rgb = $CropColor.Split(",") | ForEach-Object { [int]$_ }
    $rect = New-Object System.Drawing.Rectangle 0, 0, $w, $ht
    $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $bytes = New-Object byte[] ($data.Stride * $ht)
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
    $bmp.UnlockBits($data)
    $minX = $w; $minY = $ht; $maxX = -1; $maxY = -1
    for ($y = 0; $y -lt $ht; $y += 2) {
        $row = $y * $data.Stride
        for ($x = 0; $x -lt $w; $x += 2) {
            $i = $row + $x * 4
            if ($bytes[$i + 2] -eq $rgb[0] -and $bytes[$i + 1] -eq $rgb[1] -and $bytes[$i] -eq $rgb[2]) {
                if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
                if ($y -lt $minY) { $minY = $y }; if ($y -gt $maxY) { $maxY = $y }
            }
        }
    }
    if ($maxX -lt 0) { [Console]::Error.WriteLine("No pixels of color $CropColor found."); exit 1 }
    $crop = New-Object System.Drawing.Rectangle $minX, $minY, ($maxX - $minX + 2), ($maxY - $minY + 2)
    $cropped = $bmp.Clone($crop, $bmp.PixelFormat)
    $bmp.Dispose()
    $bmp = $cropped
}
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
Write-Output $Out
