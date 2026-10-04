param(
  [Parameter(Mandatory=$true)][string]$HtmlPath,
  [Parameter(Mandatory=$true)][string]$OutputPrefix
)

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Web

$script:Ink = [System.Drawing.Color]::FromArgb(35, 61, 88)
$script:SoftInk = [System.Drawing.Color]::FromArgb(101, 127, 148)
$script:Coral = [System.Drawing.Color]::FromArgb(194, 109, 119)
$script:BlueLine = [System.Drawing.Color]::FromArgb(212, 226, 236)
$script:Paper = [System.Drawing.Color]::FromArgb(255, 253, 244)
$script:HandFontFamily = [System.Drawing.FontFamily]::new('Segoe Print')
$script:BoldFontFamily = [System.Drawing.FontFamily]::new('Segoe Print')
$script:Format = [System.Drawing.StringFormat]::new()
$script:Format.Trimming = [System.Drawing.StringTrimming]::Word
$script:Format.LineAlignment = [System.Drawing.StringAlignment]::Near
$script:Format.Alignment = [System.Drawing.StringAlignment]::Near

function Get-Text([string]$Html) {
  $value = [regex]::Replace($Html, '(?is)<br\s*/?>', "`n")
  $value = [regex]::Replace($value, '(?is)</(p|li|tr|h[1-6])\s*>', "`n")
  $value = [regex]::Replace($value, '(?is)</t[dh]\s*>', '  |  ')
  $value = [regex]::Replace($value, '(?is)<[^>]+>', ' ')
  $value = [System.Net.WebUtility]::HtmlDecode($value)
  $value = [regex]::Replace($value, '[ \t]+', ' ')
  $value = [regex]::Replace($value, ' *\r?\n *', "`n")
  return $value.Trim()
}

function Get-Blocks([string]$Html) {
  $items = [System.Collections.Generic.List[object]]::new()
  $tagPattern = [regex]::new('(?is)<(/?)([a-z0-9]+)\b([^>]*)>')
  $depth = 0; $start = -1; $rootTag = ''; $rootAttrs = ''
  foreach ($match in $tagPattern.Matches($Html)) {
    $closing = $match.Groups[1].Value -eq '/'
    $tag = $match.Groups[2].Value.ToLowerInvariant()
    if (-not $closing) {
      if ($depth -eq 0) { $start = $match.Index; $rootTag = $tag; $rootAttrs = $match.Groups[3].Value }
      $depth++
    } else {
      $depth--
      if ($depth -eq 0 -and $start -ge 0) {
        $outer = $Html.Substring($start, ($match.Index + $match.Length) - $start)
        $classMatch = [regex]::Match($rootAttrs, '(?is)class\s*=\s*"([^"]+)"')
        $className = if ($classMatch.Success) { $classMatch.Groups[1].Value } else { '' }
        $type = switch ($className) {
          'equation' { 'equation'; break }
          'callout' { 'callout'; break }
          'question' { 'question'; break }
          'hand-list' { 'list'; break }
          'grid-table' { 'table'; break }
          'graph' { 'graph'; break }
          'mini-label' { 'label'; break }
          'source' { 'source'; break }
          'circuit' { 'circuit'; break }
          'workspace' { 'workspace'; break }
          default { $rootTag }
        }
        $items.Add([pscustomobject]@{ Type=$type; Html=$outer })
        $start = -1; $rootTag = ''; $rootAttrs = ''
      }
    }
  }
  return ,$items.ToArray()
}

function Get-BlocksHtml([string]$Sheet) {
  $opening = [regex]::Match($Sheet, '(?is)<div\s+class="blocks"\s*>')
  if (-not $opening.Success) { throw 'Could not locate page content.' }
  $start = $opening.Index + $opening.Length
  $tail = $Sheet.Substring($start)
  $tokens = [regex]::Matches($tail, '(?is)<(/?)([a-z0-9]+)\b([^>]*)>')
  $depth = 1
  foreach ($token in $tokens) {
    $tag = $token.Groups[2].Value.ToLowerInvariant()
    if ($tag -ne 'div') { continue }
    if ($token.Groups[1].Value -eq '/') { $depth-- } else { $depth++ }
    if ($depth -eq 0) { return $tail.Substring(0, $token.Index) }
  }
  throw 'Could not close page content block.'
}

function New-Font([float]$Size, [bool]$Bold=$false) {
  $style = if ($Bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
  return [System.Drawing.Font]::new($script:HandFontFamily, $Size, $style, [System.Drawing.GraphicsUnit]::Pixel)
}

function Draw-Wrapped($Graphics, [string]$Text, [float]$X, [float]$Y, [float]$Width, $Font, $Brush, [float]$Gap=6) {
  if ([string]::IsNullOrWhiteSpace($Text)) { return 0.0 }
  $rect = [System.Drawing.RectangleF]::new($X, $Y, $Width, 1000)
  $size = $Graphics.MeasureString($Text, $Font, [System.Drawing.SizeF]::new($Width, 1000), $script:Format)
  $Graphics.DrawString($Text, $Font, $Brush, $rect, $script:Format)
  return [Math]::Ceiling($size.Height) + $Gap
}

function Draw-NotebookPage([string]$Sheet, [int]$Index, [int]$Total, [string]$OutputPrefix) {
  $width = 1275; $height = 1650
  $bitmap = [System.Drawing.Bitmap]::new($width, $height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $graphics.Clear($script:Paper)

  $rulePen = [System.Drawing.Pen]::new($script:BlueLine, 1.2)
  for ($lineY = 222; $lineY -lt 1570; $lineY += 43) { $graphics.DrawLine($rulePen, 0, $lineY, $width, $lineY) }
  $marginPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(175, 223, 146, 148), 1.6)
  $graphics.DrawLine($marginPen, 127, 0, 127, $height)
  $holeBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(225, 220, 207))
  foreach ($holeY in @(93, 405, 717, 1029, 1341)) { $graphics.FillEllipse($holeBrush, 31, $holeY, 22, 22) }

  $headerFont = New-Font 15 $true; $smallFont = New-Font 15 $false; $titleFont = New-Font 37 $true
  $subtitleFont = New-Font 18 $false; $bodyFont = New-Font 20 $false; $bodyBoldFont = New-Font 21 $true
  $noteFont = New-Font 15 $false; $footerFont = New-Font 12 $false
  $inkBrush = [System.Drawing.SolidBrush]::new($script:Ink)
  $softBrush = [System.Drawing.SolidBrush]::new($script:SoftInk)
  $coralBrush = [System.Drawing.SolidBrush]::new($script:Coral)
  $x = 166; $right = 1193; $contentWidth = $right - $x

  $subjectMatch = [regex]::Match($Sheet, '(?is)<div class="identity">(.*?)</div>')
  $unitMatch = [regex]::Match($Sheet, '(?is)<div class="unit">(.*?)</div>')
  $titleMatch = [regex]::Match($Sheet, '(?is)<h1 class="title">(.*?)</h1>')
  $subtitleMatch = [regex]::Match($Sheet, '(?is)<p class="subtitle">(.*?)</p>')
  $noteMatch = [regex]::Match($Sheet, '(?is)<div class="page-note">(.*?)</div>')
  $footerMatch = [regex]::Match($Sheet, '(?is)<footer class="footer">(.*?)</footer>')

  $graphics.DrawString('STUDYNOUS / FIELD BOOK', $headerFont, $softBrush, 166, 39)
  $graphics.DrawString('DEMO SAMPLE', $smallFont, $coralBrush, 1000, 40)
  $identity = if ($subjectMatch.Success) { Get-Text $subjectMatch.Groups[1].Value } else { 'Study notes' }
  $graphics.DrawString($identity, $smallFont, $softBrush, 166, 68)
  $unitText = if ($unitMatch.Success) { (Get-Text $unitMatch.Groups[1].Value).ToUpperInvariant() } else { 'SAMPLE MATERIAL' }
  $graphics.DrawString($unitText, $smallFont, $coralBrush, 166, 96)
  $title = if ($titleMatch.Success) { Get-Text $titleMatch.Groups[1].Value } else { 'Study page' }
  $titleHeight = Draw-Wrapped $graphics $title 166 126 $contentWidth $titleFont $inkBrush 0
  $subtitle = if ($subtitleMatch.Success) { Get-Text $subtitleMatch.Groups[1].Value } else { '' }
  $subtitleY = 130 + [Math]::Max(46, $titleHeight)
  [void](Draw-Wrapped $graphics $subtitle 166 $subtitleY $contentWidth $subtitleFont $softBrush 5)
  $y = $subtitleY + 42

  $blocksHtml = Get-BlocksHtml $Sheet
  $blocks = Get-Blocks $blocksHtml
  foreach ($block in $blocks) {
    $text = Get-Text $block.Html
    switch ($block.Type) {
      'h3' {
        $y += 4
        $h = Draw-Wrapped $graphics $text $x $y $contentWidth $bodyBoldFont ([System.Drawing.Color]::FromArgb(49, 95, 126)) 3
        $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(218, 150, 155), 2), $x, $y + $h - 3, [Math]::Min($right, $x + 480), $y + $h - 3)
        $y += $h + 1
      }
      'equation' {
        $font = New-Font 21 $false
        $size = $graphics.MeasureString($text, $font, [System.Drawing.SizeF]::new($contentWidth - 28, 180), $script:Format)
        $boxH = [Math]::Max(44, [Math]::Ceiling($size.Height) + 15)
        $box = [System.Drawing.RectangleF]::new($x + 8, $y, $contentWidth - 16, $boxH)
        $fill = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(245, 237, 211))
        $graphics.FillRectangle($fill, $box)
        $graphics.DrawRectangle([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(202, 175, 115), 1), $box.X, $box.Y, $box.Width, $box.Height)
        $graphics.DrawString($text, $font, $inkBrush, [System.Drawing.RectangleF]::new($box.X + 12, $box.Y + 5, $box.Width - 24, $box.Height - 8), $script:Format)
        $font.Dispose(); $fill.Dispose(); $y += $boxH + 9
      }
      'callout' {
        $font = New-Font 19 $false
        $size = $graphics.MeasureString($text, $font, [System.Drawing.SizeF]::new($contentWidth - 42, 300), $script:Format)
        $boxH = [Math]::Max(62, [Math]::Ceiling($size.Height) + 25)
        $box = [System.Drawing.RectangleF]::new($x + 5, $y, $contentWidth - 10, $boxH)
        $fill = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 249, 224))
        $graphics.FillRectangle($fill, $box)
        $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(224, 148, 154), 5), $box.X, $box.Y, $box.X, $box.Bottom)
        $graphics.DrawString('REMEMBER', $noteFont, $coralBrush, $box.X + 16, $box.Y + 4)
        [void](Draw-Wrapped $graphics $text ($box.X + 16) ($box.Y + 23) ($box.Width - 28) $font $inkBrush 0)
        $font.Dispose(); $fill.Dispose(); $y += $boxH + 9
      }
      'list' {
        $items = [regex]::Matches($block.Html, '(?is)<li\b[^>]*>(.*?)</li>')
        foreach ($item in $items) {
          $line = Get-Text $item.Groups[1].Value
          $graphics.DrawEllipse([System.Drawing.Pen]::new($script:Coral, 2), $x + 5, $y + 8, 11, 11)
          $h = Draw-Wrapped $graphics $line ($x + 28) $y ($contentWidth - 28) $bodyFont $inkBrush 2
          $y += [Math]::Max(29, $h)
        }
        $y += 4
      }
      'table' {
        $rows = [regex]::Matches($block.Html, '(?is)<tr\b[^>]*>(.*?)</tr>')
        $cellRows = @()
        foreach ($row in $rows) {
          $cells = [regex]::Matches($row.Groups[1].Value, '(?is)<t[dh]\b[^>]*>(.*?)</t[dh]>')
          $cellRows += ,@($cells | ForEach-Object { Get-Text $_.Groups[1].Value })
        }
        if ($cellRows.Count -gt 0) {
          $columns = $cellRows[0].Count; $tableX = $x + 18; $tableW = $contentWidth - 36; $cellW = $tableW / [Math]::Max(1, $columns); $rowH = 41
          for ($r=0; $r -lt $cellRows.Count; $r++) {
            for ($c=0; $c -lt $columns; $c++) {
              $rectX = $tableX + $c * $cellW; $rectY = $y + $r * $rowH
              $graphics.DrawRectangle([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(113, 155, 179), 1), $rectX, $rectY, $cellW, $rowH)
              if ($c -lt $cellRows[$r].Count) { $graphics.DrawString($cellRows[$r][$c], $smallFont, $inkBrush, [System.Drawing.RectangleF]::new($rectX + 4, $rectY + 8, $cellW - 8, $rowH - 10), $script:Format) }
            }
          }
          $y += $cellRows.Count * $rowH + 12
        }
      }
      'question' {
        $number = [regex]::Match($block.Html, '(?is)<span class="qnum">(.*?)</span>')
        $numberText = if ($number.Success) { Get-Text $number.Groups[1].Value } else { '?' }
        $cleanHtml = [regex]::Replace($block.Html, '(?is)<span class="qnum">.*?</span>', '')
        $qText = Get-Text $cleanHtml
        $qFont = New-Font 19 $false
        $measure = $graphics.MeasureString($qText, $qFont, [System.Drawing.SizeF]::new($contentWidth - 56, 400), $script:Format)
        $qH = [Math]::Max(38, [Math]::Ceiling($measure.Height) + 4)
        $graphics.DrawEllipse([System.Drawing.Pen]::new($script:Coral, 2), $x, $y + 3, 31, 31)
        $graphics.DrawString($numberText, $smallFont, $coralBrush, $x + 8, $y + 7)
        [void](Draw-Wrapped $graphics $qText ($x + 45) $y ($contentWidth - 45) $qFont $inkBrush 0)
        $qFont.Dispose(); $y += $qH + 12
      }
      'graph' {
        $gx = $x + 300; $gy = $y + 3; $gw = 430; $gh = 180
        for ($i=0; $i -le 10; $i++) { $xx = $gx + $i * $gw / 10; $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(215, 229, 238), 1), $xx, $gy, $xx, $gy + $gh) }
        for ($i=0; $i -le 5; $i++) { $yy = $gy + $i * $gh / 5; $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(215, 229, 238), 1), $gx, $yy, $gx + $gw, $yy) }
        $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(115, 137, 151), 2), $gx + $gw/2, $gy, $gx + $gw/2, $gy + $gh)
        $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(115, 137, 151), 2), $gx, $gy + $gh/2, $gx + $gw, $gy + $gh/2)
        $y += $gh + 22
      }
      'label' { $y += 4 }
      'source' {
        $font = New-Font 18 $false
        $h = Draw-Wrapped $graphics $text ($x + 14) ($y + 9) ($contentWidth - 28) $font $inkBrush 0
        $boxH = $h + 18
        $graphics.DrawRectangle([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(201, 145, 147), 1.4), $x + 5, $y, $contentWidth - 10, $boxH)
        $font.Dispose(); $y += $boxH + 9
      }
      'circuit' {
        $box = [System.Drawing.RectangleF]::new($x + 10, $y + 2, $contentWidth - 20, 93)
        $pen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(107, 146, 170), 2)
        $pen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $graphics.DrawRectangle($pen, $box.X, $box.Y, $box.Width, $box.Height)
        [void](Draw-Wrapped $graphics $text ($box.X + 15) ($box.Y + 28) ($box.Width - 30) $smallFont $softBrush 0)
        $y += 108
      }
      'workspace' {
        $workspaceTitle = [regex]::Replace($text, '\s*Work lines\s*$', '')
        $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(211, 148, 153), 1.4), $x, $y + 1, $right, $y + 1)
        [void](Draw-Wrapped $graphics $workspaceTitle $x ($y + 6) $contentWidth $noteFont $softBrush 1)
        $baseY = $y + 37
        for ($i=0; $i -lt 3; $i++) { $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(214, 227, 236), 1), $x + 7, $baseY + 31 * $i, $right - 5, $baseY + 31 * $i) }
        $y += 132
      }
      default {
        $h = Draw-Wrapped $graphics $text $x $y $contentWidth $bodyFont $inkBrush 5
        $y += $h + 3
      }
    }
    if ($y -gt 1455) { Write-Warning "Content extends to y=$y on page $($Index + 1) in $HtmlPath"; break }
  }

  if ($noteMatch.Success) {
    $noteText = Get-Text $noteMatch.Groups[1].Value
    $graphics.DrawString($noteText, $noteFont, $coralBrush, [System.Drawing.RectangleF]::new(585, 1510, 590, 30), $script:Format)
  }
  $footer = if ($footerMatch.Success) { Get-Text $footerMatch.Groups[1].Value } else { 'Sample student fieldbook' }
  $graphics.DrawLine([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(140, 133, 157, 174), 1), 166, 1551, $right, 1551)
  $graphics.DrawString("SAMPLE FIELD NOTES  /  $footer", $footerFont, $softBrush, 166, 1560)
  $graphics.DrawString("PAGE $($Index + 1) OF $Total", $footerFont, $softBrush, 1038, 1560)

  $pngPath = "$OutputPrefix-page-$($Index + 1).png"
  $jpgPath = "$OutputPrefix-page-$($Index + 1).jpg"
  $bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
  $encParams = [System.Drawing.Imaging.EncoderParameters]::new(1)
  $encParams.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality, [long]90)
  $bitmap.Save($jpgPath, $encoder, $encParams)
  $bitmap.Dispose(); $graphics.Dispose(); $rulePen.Dispose(); $marginPen.Dispose(); $holeBrush.Dispose()
  $headerFont.Dispose(); $smallFont.Dispose(); $titleFont.Dispose(); $subtitleFont.Dispose(); $bodyFont.Dispose(); $bodyBoldFont.Dispose(); $noteFont.Dispose(); $footerFont.Dispose()
  $inkBrush.Dispose(); $softBrush.Dispose(); $coralBrush.Dispose(); $encParams.Dispose()
  Write-Output "Rendered $pngPath (last content y=$y)"
}

$html = Get-Content -LiteralPath $HtmlPath -Raw -Encoding UTF8
$sheets = [regex]::Matches($html, '(?is)<section class="sheet">(.*?)</section>')
if ($sheets.Count -eq 0) { throw "No notebook pages found in $HtmlPath" }
for ($i=0; $i -lt $sheets.Count; $i++) { Draw-NotebookPage $sheets[$i].Groups[1].Value $i $sheets.Count $OutputPrefix }
