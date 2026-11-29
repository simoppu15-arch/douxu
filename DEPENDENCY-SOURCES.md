# Portable distribution: dependency sources

The Douxu application and launcher sources are included under `app/`, with the project MIT license. Dependencies are not relicensed by Douxu. Their own license files and notices remain in `app/node_modules/` and `runtime/licenses/`.

- Node.js 24.16.0: unmodified official win-x64/node.exe. Full Node and bundled component license text is in `runtime/NODE-LICENSE.txt`. Source: https://github.com/nodejs/node/tree/v24.16.0 ; source archive: https://nodejs.org/dist/v24.16.0/node-v24.16.0.tar.gz . Runtime provenance and SHA256 are in `runtime/runtime.json`.
- sharp 0.35.5 and its unmodified Windows x64 native module: https://github.com/lovell/sharp/tree/v0.35.5 . Native package contents and versions: `app/node_modules/@img/sharp-win32-x64/`.
- Native libvips 8.18.7 and its dependencies: component versions are listed in `runtime/licenses/SHARP-NATIVE-VERSIONS.json`. Licenses are listed in `SHARP-WINDOWS-THIRD-PARTY.md`. Upstream corresponding source locations, version pins, patches and build recipes are maintained at https://github.com/libvips/build-win64-mxe/tree/v8.18.7 and https://github.com/lovell/sharp-libvips . libvips source: https://github.com/libvips/libvips/tree/v8.18.7 . The upstream build downloads each dependency's corresponding source using its pinned recipe.
- pdf-lib 1.17.1: https://github.com/Hopding/pdf-lib/tree/v1.17.1 . Additional npm package versions and integrity hashes are recorded in `app/package-lock.json`.

The LGPL libraries remain dynamically linked, unmodified DLLs in `app/node_modules/@img/sharp-win32-x64/lib/`. Users may replace/rebuild these libraries; no signature enforcement or anti-tamper restriction is added by Douxu. Reverse engineering needed to debug modifications to LGPL components is not restricted by this distribution. Preserve the applicable upstream notices and source-access obligations when redistributing modified packages.
