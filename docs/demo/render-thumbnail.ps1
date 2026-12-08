# Renders the cover picture (web/src/pages/Thumbnail.tsx) to docs/demo/thumbnail.png.
# Start the website first: npm --prefix web run dev
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$out = Join-Path $PSScriptRoot "thumbnail.png"
& $chrome --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$env:TEMP\cucutech-thumb" --window-size=1920,1080 --virtual-time-budget=10000 --screenshot="$out" "http://localhost:5173/?lang=en#/thumb"
