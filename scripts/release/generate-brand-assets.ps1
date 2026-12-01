$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assetPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../mobile/assets'))
[IO.Directory]::CreateDirectory($assetPath) | Out-Null
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.FillMode = [System.Drawing.Drawing2D.FillMode]::Alternate
$path.StartFigure()
$path.AddLine(320,256,526,256)
$path.AddBezier(526,256,650,256,720,320,720,416)
$path.AddBezier(720,416,720,496,680,548,612,570)
$path.AddLines([System.Drawing.PointF[]]@([System.Drawing.PointF]::new(612,570),[System.Drawing.PointF]::new(736,768),[System.Drawing.PointF]::new(616,768),[System.Drawing.PointF]::new(506,584),[System.Drawing.PointF]::new(416,584),[System.Drawing.PointF]::new(416,768),[System.Drawing.PointF]::new(320,768),[System.Drawing.PointF]::new(320,256)))
$path.CloseFigure()
$path.StartFigure()
$path.AddLine(416,352,416,488)
$path.AddLine(416,488,520,488)
$path.AddBezier(520,488,588,488,620,466,620,420)
$path.AddBezier(620,420,620,374,590,352,520,352)
$path.AddLine(520,352,416,352)
$path.CloseFigure()
foreach ($asset in @(
  @{Name='icon.png';Background='#173B67';Foreground='#FFFFFF'},
  @{Name='adaptive-foreground.png';Background='Transparent';Foreground='#FFFFFF'},
  @{Name='splash-mark.png';Background='Transparent';Foreground='#173B67'}
)) {
  $bitmap = New-Object System.Drawing.Bitmap 1024,1024
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml($asset.Background))
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($asset.Foreground))
  $graphics.FillPath($brush,$path)
  $bitmap.Save((Join-Path $assetPath $asset.Name),[System.Drawing.Imaging.ImageFormat]::Png)
  $brush.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
$path.Dispose()
Write-Output 'Generated three 1024px brand assets.'
