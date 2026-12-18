#!/bin/sh
# Prepara inoltro.zip da caricare su Scaleway Serverless Functions (vedi LEGGIMI.md):
# handler.js, inoltro.js, regole.js (copiata da ../js, col percorso dell'import sistemato) e package.json.
set -e
cd "$(dirname "$0")"
rm -rf dist inoltro.zip
mkdir dist
cp handler.js dist/
sed 's#"\.\./js/regole\.js"#"./regole.js"#' inoltro.js > dist/inoltro.js
cp ../js/regole.js dist/
printf '{\n  "name": "pontecorvo-classifiche",\n  "private": true,\n  "type": "module"\n}\n' > dist/package.json
(cd dist && zip -q -r ../inoltro.zip .)
rm -rf dist
echo "pronto: $(pwd)/inoltro.zip"
