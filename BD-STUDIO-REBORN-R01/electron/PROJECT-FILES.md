# BD STUDIO projects and the INFERNO icon

Projects now save as `.bdstudio` (same JSON data). Open project still accepts earlier `.bdstudio.json` files. No system-wide association for `.json` is requested.

The installable web preview advertises `.bdstudio` and the INFERNO artwork in its manifest. In supported desktop Chrome, install BD STUDIO from the browser, then allow its file handler when opening a project. The installed app uses the INFERNO icon; Finder's document icon rendering for Chrome-installed apps is OS/browser-dependent. An ordinary browser tab/Save dialog does not assign a Finder icon by itself.

For a native release, `macos-documents.plist` binds the custom UTType to `inferno-project.icns`. On an authorized Mac with Apple Developer ID Application signing and a configured notarytool profile, set `BD_MAC_SIGN_IDENTITY` and `BD_MAC_NOTARY_PROFILE` and run `node scripts/package-macos.cjs`. The output ZIP is only created after signing, notarization, stapling and Gatekeeper assessment. Do not distribute the intermediate application. Installation and the document icon still need Finder verification on a Mac.
