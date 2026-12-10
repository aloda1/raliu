const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const output = path.join(__dirname, '_site');
fs.rmSync(output, {recursive:true, force:true});
for (const page of ['index.html','elo/index.html','history/index.html','turneu/index.html','preview.html']) {
  const destination = path.join(output,page);
  fs.mkdirSync(path.dirname(destination), {recursive:true});
  const html = fs.readFileSync(path.join(__dirname,page),'utf8');
  const built = html.replace(/((?:src|href)="\.\/)([\w.-]+\.(?:css|js))(?:\?[^"]*)?"/g,
    (_,prefix,file)=>{
      const bytes = fs.readFileSync(path.join(__dirname,file));
      const hash = crypto.createHash('sha256').update(bytes).digest('hex');
      fs.writeFileSync(path.join(output,file),bytes);
      return prefix+file+'?v='+hash+'"';
    });
  fs.writeFileSync(destination,built);
}
