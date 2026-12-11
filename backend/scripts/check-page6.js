const fs = require('fs');
const content = fs.readFileSync('C:/Users/user/.local/share/kilo/tool-output/tool_244bfd78e001K844Zm9lLchbY7', 'utf8');
const idx = content.indexOf('<section class="content-section" id="developers"');
if (idx >= 0) {
  console.log(content.substring(idx, idx + 5000));
} else {
  console.log('NOT FOUND');
}
